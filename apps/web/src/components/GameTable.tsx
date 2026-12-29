import { badgeTextColor, gameStyle, groupByGeneration } from '../lib/gameColors'

export type GameOption = {
  id: string
  name: string
  // Extra context after the name, e.g. "conditional" or "not in selection".
  note?: string
  eventOnly?: boolean
  checked: boolean
}

// The games a Pokémon can be tagged with, one row per generation and by name (3.99): used by the table's picker and the
// Pokémon's sheet. Each pill keeps a real (visually hidden) checkbox, so keyboard and screen readers get a checklist.
// Games that only had the Pokémon in a distribution event go last, in their own row with a dashed edge (3.96).
function GameTable({ options, onToggle }: { options: GameOption[]; onToggle: (id: string) => void }) {
  const events = options.filter((option) => option.eventOnly)
  const rows = groupByGeneration(options.filter((option) => !option.eventOnly))
  if (events.length > 0) rows.push({ label: 'Event only', items: events })
  const pill = (option: GameOption) => {
    const { color } = gameStyle(option.id)
    const fullName = `${option.name}${option.note ? ` (${option.note})` : ''}`
    return (
      <label key={option.id} title={fullName} className="cursor-pointer">
        <input type="checkbox" checked={option.checked} onChange={() => onToggle(option.id)} aria-label={fullName} className="peer sr-only" />
        {/* The tick takes the dot's place and the weight never changes, so ticking a game moves nothing. */}
        <span
          aria-hidden="true"
          className={`relative inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition select-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand pointer-coarse:h-9 ${
            option.checked ? 'hover:brightness-95' : 'bg-background hover:border-foreground/40'
          } ${option.eventOnly ? 'border-dashed border-foreground' : option.checked ? 'border-transparent' : 'border-border'}`}
          style={option.checked ? { backgroundColor: color, color: badgeTextColor(color) } : undefined}
        >
          <span className="flex w-3 justify-center">
            {option.checked ? (
              <span className="font-extrabold">✓</span>
            ) : (
              <span className="h-3 w-3 rounded-full ring-1 ring-foreground/20" style={{ backgroundColor: color }} />
            )}
          </span>
          {option.name}
          {option.note && !option.eventOnly && <span className="absolute -top-0.5 right-1 h-2 w-2 rounded-full border border-background bg-foreground" />}
        </span>
      </label>
    )
  }
  return (
    <div className="flex flex-col divide-y divide-border">
      {rows.map(({ label, items }) => (
        <div key={label} role="group" aria-label={label} className="flex items-center gap-2 py-1.5">
          <p className="w-13 shrink-0 text-xs font-semibold text-muted">{label}</p>
          <div className="flex flex-wrap gap-1.5">{items.map(pill)}</div>
        </div>
      ))}
    </div>
  )
}

export default GameTable
