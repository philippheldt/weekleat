import { useState } from 'preact/hooks'
import { DAYS, DAY_KEYS } from '../lib/week.js'
import { formatAmount } from '../lib/ingredients.js'
import { displayName } from '../lib/canonical.js'
import { setDayRecipe, setSeason, toggleLock, vote } from '../actions.js'
import { MONTH_LETTERS, MONTH_NAMES } from '../lib/catalog.js'
import { Banner, Chevron, FoodImage, Icon, Sheet, Svg, toast } from './common.jsx'

const DAY_NAMES = { mo: 'Mo', di: 'Di', mi: 'Mi', do: 'Do', fr: 'Fr', sa: 'Sa', so: 'So' }

/** Öfter / Seltener als zwei kleine Pfeile neben dem Titel */
function VoteButtons({ app, recipe }) {
  const mine = app.votes.find((v) => v.id === `${app.week}:${recipe.id}`)?.value || 0
  const cast = (value) => {
    vote(recipe.id, value)
    toast(mine === value ? 'Stimme zurückgenommen' : value > 0 ? 'Kommt jetzt öfter' : 'Kommt jetzt seltener')
  }
  return (
    <div class="votes">
      <button class={`vote-btn up ${mine === 1 ? 'on' : ''}`} aria-label="Öfter einplanen" aria-pressed={mine === 1} onClick={() => cast(1)}>
        <Svg name="more" />
      </button>
      <button class={`vote-btn down ${mine === -1 ? 'on' : ''}`} aria-label="Seltener einplanen" aria-pressed={mine === -1} onClick={() => cast(-1)}>
        <Svg name="less" />
      </button>
    </div>
  )
}

/** Eine Zeile unter dem Titel: wo steht das Rezept, und an welchen Tagen geht es? */
function Meta({ recipe }) {
  const days = recipe.days.map((d) => DAY_NAMES[d] || d).join(', ')
  if (!recipe.source && !recipe.link && !days) return null
  return (
    <p class="detail-meta">
      {recipe.link ? (
        <a href={recipe.link} target="_blank" rel="noopener">
          {recipe.source || 'Originalrezept'} <Svg name="external" size={15} />
        </a>
      ) : (
        recipe.source && <span>{recipe.source}</span>
      )}
      {days && <span>nur {days}</span>}
    </p>
  )
}

const SEASON_LABEL = { 2: 'Saison', 1: 'seltener', 0: 'nicht' }

/**
 * Saison wie die Wochentage, aber mit drei Stufen. Antippen schaltet durch:
 * Saison (voll) → seltener (von weiter weg) → nicht (gibt es nicht) → Saison
 */
export function SeasonPicker({ recipe }) {
  const levels = recipe.season || Array(12).fill(2)
  const all = !recipe.season
  const now = new Date().getMonth() + 1
  const cycle = (i) => {
    const next = [...levels]
    next[i] = levels[i] === 2 ? 1 : levels[i] === 1 ? 0 : 2
    setSeason(recipe.id, next)
  }
  const nowLevel = levels[now - 1]
  return (
    <>
      <div class="caption" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Saison</span>
        <span>
          {all ? 'ganzjährig' : nowLevel === 2 ? 'gerade Saison' : nowLevel === 1 ? 'gerade seltener' : 'gerade nicht'}
        </span>
      </div>
      <div class="month-pick" role="group" aria-label="Saison">
        {MONTH_LETTERS.map((l, i) => (
          <button
            key={i}
            class={`day-toggle season-${levels[i]} ${i + 1 === now ? 'today' : ''}`}
            aria-label={`${MONTH_NAMES[i]}: ${SEASON_LABEL[levels[i]]}`}
            onClick={() => cycle(i)}
          >
            {l}
          </button>
        ))}
      </div>
      <div class="season-legend muted small">
        <span><i class="dot season-2" /> Saison</span>
        <span><i class="dot season-1" /> seltener</span>
        <span><i class="dot season-0" /> nicht</span>
        {!all && (
          <button class="link-inline" onClick={() => setSeason(recipe.id, null)}>
            Ganzjährig
          </button>
        )}
      </div>
    </>
  )
}

/** Rezeptansicht: Titel, Quelle, Zutaten, Zubereitung, Notiz. Die Saison steckt hinter "…" auf dem Bild. */
export function RecipeDetail({ app, recipe, bannerLeft, bannerRight, footer }) {
  const [more, setMore] = useState(false)
  const factor = app.settings.portions / recipe.portions
  return (
    <>
      <div class="banner-wrap">
        <Banner name={recipe.image} class="sheet-banner" />
        {bannerLeft && <div class="banner-btns left">{bannerLeft}</div>}
        <div class="banner-btns right">
          {bannerRight}
          <button class={`banner-btn ${more ? 'on' : ''}`} aria-label="Saison einstellen" aria-expanded={more} onClick={() => setMore(!more)}>
            <Svg name="dots" />
          </button>
        </div>
      </div>
      <div class="sheet-body">
        <div class="detail-head">
          <div>
            <h3 class="detail-title">{recipe.title}</h3>
            <Meta recipe={recipe} />
          </div>
          <VoteButtons app={app} recipe={recipe} />
        </div>
        {more && (
          <div class="more-panel">
            <SeasonPicker recipe={recipe} />
          </div>
        )}
        <div class="caption" style={{ marginTop: '22px' }}>
          Zutaten für {app.settings.portions} Portionen
        </div>
        <ul class="ing-list">
          {recipe.ingredients.map((ing, i) => {
            const amount = ing.amount != null ? ing.amount * factor : null
            return (
              <li key={i}>
                <span>{displayName(ing.name, amount, ing.unit)}</span>
                <span class="ing-amount">{formatAmount(amount, ing.unit)}</span>
              </li>
            )
          })}
        </ul>
        {recipe.steps.length > 0 && (
          <>
            <div class="caption" style={{ marginTop: '28px' }}>
              Zubereitung
            </div>
            <ol class="steps">
              {recipe.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </>
        )}
        {recipe.note && (
          <>
            <div class="caption" style={{ marginTop: '22px' }}>
              Notiz
            </div>
            <p class="note">{recipe.note}</p>
          </>
        )}
      </div>
      {footer}
    </>
  )
}

export function RecipePicker({ app, title, onPick, onClose }) {
  const [q, setQ] = useState('')
  const list = app.recipes
    .filter((r) => r.title.toLowerCase().includes(q.toLowerCase().trim()))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'))
  return (
    <Sheet title={title} onClose={onClose}>
      <div class="search">
        <Icon name="search-gray" />
        <input class="input" placeholder="Rezept suchen" value={q} onInput={(e) => setQ(e.currentTarget.value)} autoFocus />
      </div>
      <div class="list-gap" style={{ paddingTop: '8px' }}>
        {list.map((r) => (
          <button key={r.id} class="card" onClick={() => onPick(r.id)}>
            <FoodImage name={r.image} />
            <div class="card-body">
              <div class="card-title">{r.title}</div>
            </div>
            <div class="card-side">
              <Chevron />
            </div>
          </button>
        ))}
        {!list.length && <p class="muted" style={{ padding: '0 16px' }}>Nichts gefunden.</p>}
      </div>
    </Sheet>
  )
}

export function DaySheet({ app, day, onClose, startPicking = false }) {
  const [picking, setPicking] = useState(startPicking)
  const entry = app.plan[day]
  const recipe = app.byId.get(entry.recipeId)

  if (picking || !recipe) {
    return (
      <RecipePicker
        app={app}
        title={`Rezept für ${DAYS[day]}`}
        onClose={recipe && !startPicking ? () => setPicking(false) : onClose}
        onPick={(id) => {
          setDayRecipe(day, id)
          toast(`Fest eingeplant für ${DAYS[day]}`)
          // Per Wischgeste geöffnet: direkt zurück zum Wochenplan
          if (startPicking) onClose()
          else setPicking(false)
        }}
      />
    )
  }

  return (
    <Sheet onClose={onClose}>
      <RecipeDetail
        app={app}
        recipe={recipe}
        bannerLeft={
          <button
            class={`banner-btn ${entry.locked ? 'on' : ''}`}
            aria-pressed={entry.locked}
            aria-label={entry.locked ? 'Nicht mehr festhalten' : 'Festhalten'}
            onClick={() => {
              toggleLock(day)
              toast(entry.locked ? `${DAYS[day]} wird wieder neu geplant` : `${DAYS[day]} festgehalten`)
            }}
          >
            <Svg name="pin" />
          </button>
        }
        bannerRight={
          <button
            class={`banner-btn ${entry.locked ? 'disabled' : ''}`}
            aria-label="Anderes Rezept wählen"
            aria-disabled={entry.locked}
            onClick={() => (entry.locked ? toast('Gepinnt – erst den Pin lösen') : setPicking(true))}
          >
            <Svg name="pencil" />
          </button>
        }
      />
    </Sheet>
  )
}

/** Knopf unten in der Rezeptsammlung; erst beim Antippen erscheinen die Wochentage */
export function PlanBar({ app, recipe }) {
  const [open, setOpen] = useState(false)
  const planned = DAYS.map((_, i) => i).filter(
    (i) => app.plan[i].recipeId === recipe.id && (app.settings.days[i] || app.plan[i].locked),
  )
  const short = (i) => DAY_NAMES[DAY_KEYS[i]]
  if (!open) {
    return (
      <div class="plan-bar">
        <button class="btn primary block" onClick={() => setOpen(true)}>
          {planned.length ? `Eingeplant: ${planned.map(short).join(', ')}` : 'Einplanen'}
        </button>
      </div>
    )
  }
  return (
    <div class="plan-bar">
      <div class="day-pick" role="group" aria-label="Fest einplanen am">
        {DAYS.map((name, i) => {
          const here = app.plan[i].recipeId === recipe.id
          const pinned = app.plan[i].locked
          return (
            <button
              key={i}
              class={`btn ${here ? 'on' : ''} ${pinned ? 'pinned' : ''}`}
              aria-label={pinned ? `${name} (gepinnt)` : name}
              aria-disabled={pinned}
              onClick={() => {
                if (pinned) return toast(`${name} ist gepinnt – erst den Pin lösen`)
                setDayRecipe(i, here ? null : recipe.id)
                toast(here ? `${name} wieder frei` : `${recipe.title} am ${name} eingeplant`)
                setOpen(false)
              }}
            >
              {short(i)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
