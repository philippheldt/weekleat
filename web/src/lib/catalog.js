// Liest den Rezeptkatalog (rezepte.yaml) ein und prüft ihn.
import { load as loadYaml } from 'js-yaml'
import { parseIngredient } from './ingredients.js'
import { chooseImage } from './images.js'
import { seasonFromIngredients } from './seasonal.js'

export const CATEGORIES = ['nudeln', 'reis', 'kartoffeln', 'gebackenes', 'sonstiges']
export const CATEGORY_LABELS = {
  nudeln: 'Nudeln',
  reis: 'Reis',
  kartoffeln: 'Kartoffeln',
  gebackenes: 'Gebackenes',
  sonstiges: 'Sonstiges',
}
export const DIETS = ['vegan', 'vegetarisch', 'fisch', 'fleisch']
export const DIET_LABELS = { vegan: 'vegan', vegetarisch: 'vegetarisch', fisch: 'Fisch', fleisch: 'Fleisch' }

const CATEGORY_ALIASES = {
  nudel: 'nudeln', pasta: 'nudeln', nudeln: 'nudeln',
  reis: 'reis', rice: 'reis',
  kartoffel: 'kartoffeln', kartoffeln: 'kartoffeln',
  gebacken: 'gebackenes', gebackenes: 'gebackenes', ofen: 'gebackenes', backofen: 'gebackenes',
  sonstiges: 'sonstiges', anderes: 'sonstiges',
}
const DIET_ALIASES = {
  vegan: 'vegan', vegetarisch: 'vegetarisch', veggie: 'vegetarisch', veggi: 'vegetarisch',
  fisch: 'fisch', fleisch: 'fleisch',
}

const MEAT = ['hack', 'fleisch', 'hähnchen', 'huhn', 'pute', 'speck', 'schinken', 'salami', 'wurst', 'würstchen', 'bacon', 'rind', 'schwein', 'lamm', 'chorizo', 'döner', 'gulasch', 'steak', 'filet', 'kassler', 'leberkäse']
const FISH = ['fisch', 'lachs', 'thunfisch', 'garnele', 'shrimp', 'forelle', 'kabeljau', 'seelachs', 'scampi', 'sardelle']
const ANIMAL = ['ei', 'eier', 'käse', 'milch', 'sahne', 'butter', 'joghurt', 'quark', 'schmand', 'creme', 'crème', 'mozzarella', 'feta', 'parmesan', 'honig', 'paneer', 'frischkäse', 'mascarpone', 'ricotta', 'gouda', 'emmentaler']
const CAT_WORDS = {
  nudeln: ['nudel', 'pasta', 'spaghetti', 'penne', 'spätzle', 'tagliatelle', 'lasagne', 'maultasche', 'gnocchi', 'tortellini', 'fusilli', 'farfalle', 'makkaroni'],
  reis: ['reis', 'risotto', 'biryani', 'paella'],
  kartoffeln: ['kartoffel', 'pommes', 'rösti', 'gnocchi'],
  gebackenes: ['pizza', 'flammkuchen', 'auflauf', 'gratin', 'quiche', 'blech', 'ofen', 'lasagne', 'moussaka'],
}

export const MONTHS = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez']
export const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
export const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

/**
 * zubereitung → Liste der Schritte. Nummern ("1." / "1)") werden entfernt, die App zählt selbst;
 * Zeilen ohne Nummer gehören dann zum Schritt davor. Ganz ohne Nummern ist jede Zeile ein Schritt.
 */
function parseSteps(raw) {
  if (raw == null) return []
  const lines = (Array.isArray(raw) ? raw : String(raw).split('\n')).map((l) => String(l).trim()).filter(Boolean)
  const NUM = /^\d+[.)]\s+/
  const numbered = !Array.isArray(raw) && lines.some((l) => NUM.test(l))
  const steps = []
  for (const l of lines) {
    if (numbered && !NUM.test(l) && steps.length) steps[steps.length - 1] += ' ' + l
    else steps.push(l.replace(NUM, ''))
  }
  return steps
}

/** Saison-Stufen je Monat: 2 = Saison, 1 = seltener (von weiter weg), 0 = gibt es nicht */
export const SEASON_FULL = 2
export const SEASON_RARE = 1
export const SEASON_NONE = 0

/**
 * saison: Monate mit voller Saison
 * selten: Monate, in denen es das Rezept nur seltener gibt (optional)
 * ausserhalb: was für die übrigen Monate gilt – "selten" (Standard) oder "nie"
 * Ohne "saison" ist das Rezept ganzjährig (null).
 */
function parseSeason(raw) {
  const full = parseMonths(raw.saison)
  if (!full.length) return null
  const rare = parseMonths(raw.selten)
  const rest = String(raw.ausserhalb ?? raw['außerhalb'] ?? 'selten').toLowerCase().trim() === 'nie' ? SEASON_NONE : SEASON_RARE
  return Array.from({ length: 12 }, (_, i) =>
    full.includes(i + 1) ? SEASON_FULL : rare.includes(i + 1) ? SEASON_RARE : rest,
  )
}

/** "saison: [okt, nov]" oder "[10, 11]" → [10, 11]; leer = ganzjährig */
function parseMonths(v) {
  const out = new Set()
  for (const raw of toList(v)) {
    const t = raw.toLowerCase().replace('maerz', 'mär').replace('marz', 'mär')
    const n = Number(t)
    if (n >= 1 && n <= 12) out.add(n)
    else {
      const i = MONTHS.findIndex((m) => t.startsWith(m))
      if (i >= 0) out.add(i + 1)
    }
  }
  return out.size === 12 ? [] : [...out].sort((a, b) => a - b)
}

export function slugify(s) {
  return String(s)
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function words(text) {
  return String(text).toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean)
}
function containsAny(ws, list) {
  return ws.some((w) => list.some((k) => (k.length <= 2 ? w === k : w.includes(k))))
}

/** Quelle anzeigen: "HelloFresh", sonst die Domain des Links (z. B. "chefkoch.de"). */
function sourceName(quelle, link) {
  if (quelle) return String(quelle).trim()
  if (!link) return ''
  try {
    return new URL(String(link)).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function toList(v) {
  if (v == null) return []
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean)
  return String(v).split(',').map((x) => x.trim()).filter(Boolean)
}

/**
 * @param {string} text Inhalt von rezepte.yaml
 * @returns {{ recipes: object[], problems: string[] }}
 */
export function parseCatalog(text) {
  const problems = []
  let data
  try {
    data = loadYaml(text)
  } catch (e) {
    return { recipes: [], problems: [`rezepte.yaml ist kein gültiges YAML: ${e.message}`] }
  }
  const list = Array.isArray(data) ? data : data?.rezepte
  if (!Array.isArray(list)) {
    return { recipes: [], problems: ['rezepte.yaml muss eine Liste unter "rezepte:" enthalten.'] }
  }

  const recipes = []
  const ids = new Set()
  list.forEach((raw, i) => {
    const where = `Rezept ${i + 1}`
    if (!raw || typeof raw !== 'object') {
      problems.push(`${where}: ist leer oder kein Eintrag mit Feldern.`)
      return
    }
    const title = String(raw.titel ?? raw.title ?? '').trim()
    if (!title) {
      problems.push(`${where}: "titel" fehlt.`)
      return
    }
    let id = raw.id ? slugify(raw.id) : slugify(title)
    if (ids.has(id)) {
      problems.push(`"${title}": Die id "${id}" gibt es doppelt. Bitte eine eigene "id:" vergeben.`)
      let n = 2
      while (ids.has(`${id}-${n}`)) n++
      id = `${id}-${n}`
    }
    ids.add(id)

    const ingredients = (Array.isArray(raw.zutaten) ? raw.zutaten : toList(raw.zutaten)).map(parseIngredient)
    if (!ingredients.length) problems.push(`"${title}": hat keine Zutaten.`)
    const tags = toList(raw.tags)
    const ingWords = words(ingredients.map((x) => x.name).join(' '))
    const titleWords = words(title)

    let category = raw.kategorie != null ? CATEGORY_ALIASES[String(raw.kategorie).toLowerCase().trim()] : null
    if (raw.kategorie != null && !category) {
      problems.push(`"${title}": Kategorie "${raw.kategorie}" unbekannt (erlaubt: ${CATEGORIES.join(', ')}).`)
    }
    if (!category) {
      category =
        Object.keys(CAT_WORDS).find((c) => containsAny(titleWords, CAT_WORDS[c])) ||
        tags.map((t) => CATEGORY_ALIASES[t.toLowerCase()]).find(Boolean) ||
        'sonstiges'
    }

    const dietRaw = raw.ernaehrung ?? raw['ernährung']
    let diet = dietRaw != null ? DIET_ALIASES[String(dietRaw).toLowerCase().trim()] : null
    if (dietRaw != null && !diet) {
      problems.push(`"${title}": Ernährung "${dietRaw}" unbekannt (erlaubt: ${DIETS.join(', ')}).`)
    }
    if (!diet) diet = tags.map((t) => DIET_ALIASES[t.toLowerCase()]).find(Boolean)
    if (!diet) {
      const all = [...titleWords, ...ingWords]
      if (containsAny(all, MEAT)) diet = 'fleisch'
      else if (containsAny(all, FISH)) diet = 'fisch'
      else if (containsAny(all, ANIMAL)) diet = 'vegetarisch'
      else diet = 'vegan'
    }

    const portions = Number(raw.portionen ?? raw.portions ?? 4)
    recipes.push({
      id,
      title,
      portions: portions > 0 ? portions : 4,
      category,
      diet,
      tags: tags.filter((t) => !CATEGORY_ALIASES[t.toLowerCase()] && !DIET_ALIASES[t.toLowerCase()]),
      ingredients,
      link: raw.link ? String(raw.link).trim() : '',
      source: sourceName(raw.quelle ?? raw.source, raw.link),
      note: String(raw.notiz ?? '').trim(),
      steps: parseSteps(raw.zubereitung),
      image: chooseImage(title, raw.bild),
      days: toList(raw.nur_an ?? raw.tage).map((d) => d.toLowerCase().slice(0, 2)),
      // Saison aus der Datei; sonst aus saisonalen Zutaten abgeleitet (außerhalb nur seltener)
      season: parseSeason(raw) ?? seasonFromIngredients(ingredients),
      plannable: !['nein', 'no', 'false', '0'].includes(String(raw.planen ?? '').toLowerCase().trim()) && raw.planen !== false,
    })
  })
  return { recipes, problems }
}
