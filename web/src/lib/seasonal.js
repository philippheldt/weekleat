// Saisonkalender für Gemüse und Obst (Freiland Deutschland, inkl. Lagerware)
import { canonicalName } from './canonical.js'

// Monate a..b (über den Jahreswechsel möglich), als Liste 1–12
function months(a, b) {
  const out = []
  for (let m = a; ; m = (m % 12) + 1) {
    out.push(m)
    if (m === b) break
  }
  return out
}

// Wann gibt es was aus der Region?
const AVAILABLE = {
  Paprika: months(7, 10),
  Zucchini: months(6, 9),
  Gurke: months(6, 9),
  'Grüne Bohnen': months(7, 9),
  Blumenkohl: months(6, 11),
  Kürbis: months(9, 1),
  Spargel: months(4, 6),
  Pfifferlinge: months(7, 10),
  Pfirsiche: months(6, 9),
}

// Zutat (einheitlicher Name oder Schreibweise) → Saisongruppe
const SEASONAL = [
  [['Paprika', 'Paprika, rot', 'Paprika, gelb', 'Paprika, grün', 'Spitzpaprika'], 'Paprika'],
  [['Zucchini'], 'Zucchini'],
  [['kleine Salatgurken', 'Gurke', 'Salatgurke'], 'Gurke'],
  [['Grüne Bohnen'], 'Grüne Bohnen'],
  [['Blumenkohl'], 'Blumenkohl'],
  [['Hokkaido-Kürbis', 'Butternut-Kürbis'], 'Kürbis'],
  [['weißer Spargel', 'Spargel'], 'Spargel'],
  [['Pfifferlinge'], 'Pfifferlinge'],
  [['Pfirsiche'], 'Pfirsiche'],
]

const BY_NAME = new Map()
for (const [names, group] of SEASONAL) for (const n of names) BY_NAME.set(n.toLowerCase(), group)

function lookup(name) {
  return BY_NAME.get(String(name).toLowerCase().trim()) || BY_NAME.get(canonicalName(name).toLowerCase())
}

/**
 * Saison aus den Zutaten ableiten: In Monaten, in denen eine saisonale Zutat
 * keine Saison hat, kommt das Rezept nur "seltener" (1), sonst normal (2).
 * null, wenn keine saisonale Zutat drin ist.
 */
export function seasonFromIngredients(ingredients) {
  const groups = [...new Set(ingredients.map((i) => lookup(i.name)).filter(Boolean))]
  if (!groups.length) return null
  return Array.from({ length: 12 }, (_, i) => (groups.every((g) => AVAILABLE[g].includes(i + 1)) ? 2 : 1))
}
