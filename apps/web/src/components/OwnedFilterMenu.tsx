import { EMPTY_OWNED_FILTER, GAMES, type OwnedFilter } from '@living-dex/business-logic'
import GameTable from './GameTable'
import ToolbarMenu from './ToolbarMenu'

const GAME_NAMES: Record<string, string> = Object.fromEntries(GAMES.map((game) => [game.id, game.name]))
const MATCHES = [
  { match: 'any', label: 'Any of these games' },
  { match: 'all', label: 'All of these games' },
] as const
const OPTION_CLASS = 'flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-border/30'

/**
 * 3.116: "Show only what I own", also by the games it was obtained in. Apart from Filters, whose games say where a
 * Pokémon can be caught. `tagged` are the games used in this list; the picked ones stay, or losing the last Pokémon of a
 * game would leave a filter nobody can untick.
 */
function OwnedFilterMenu({
  filter,
  tagged,
  onChange,
  open,
  onOpenChange,
}: {
  filter: OwnedFilter
  tagged: readonly string[]
  onChange: (filter: OwnedFilter) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const active = filter.ownedOnly || filter.games.length > 0
  const options = GAMES.filter(({ id }) => tagged.includes(id) || filter.games.includes(id)).map((game) => ({
    ...game,
    checked: filter.games.includes(game.id),
  }))
  const toggleGame = (id: string) =>
    onChange({ ...filter, games: filter.games.includes(id) ? filter.games.filter((g) => g !== id) : [...filter.games, id] })

  return (
    <ToolbarMenu label="Owned" active={active} open={open} onOpenChange={onOpenChange}>
      <label className={OPTION_CLASS}>
        <input type="checkbox" checked={active} onChange={() => onChange(active ? EMPTY_OWNED_FILTER : { ...filter, ownedOnly: true })} className="cursor-pointer" />
        Show only what I own
      </label>
      <fieldset aria-label="Obtained in" className="mt-1 border-t border-border px-1.5 pt-2 sm:w-96">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Obtained in</p>
        {options.length === 0 ? (
          <p className="py-1 text-sm text-muted">Tag the games your Pokémon came from to filter by them.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <GameTable options={options} onToggle={toggleGame} />
          </div>
        )}
        {filter.games.length > 1 && (
          <div role="radiogroup" aria-label="With several games" className="border-t border-border pt-1">
            {MATCHES.map(({ match, label }) => (
              <label key={match} className={OPTION_CLASS}>
                <input type="radio" name="owned-filter-match" checked={filter.match === match} onChange={() => onChange({ ...filter, match })} className="cursor-pointer" />
                {label}
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </ToolbarMenu>
  )
}

const MAX_NAMES = 3

/** What the filter shows, in words: "12 obtained in Red or Yellow". Always on screen while it is on, since the menu closes. */
export function OwnedFilterNote({ filter, shown, hidden, onClear }: { filter: OwnedFilter; shown: number; hidden: number; onClear: () => void }) {
  const { games, match } = filter
  const all = match === 'all'
  const names = GAMES.filter(({ id }) => games.includes(id)).map(({ id }) => GAME_NAMES[id])
  // Many names would fill a phone: this line stays on screen while the list scrolls.
  const where =
    names.length > MAX_NAMES
      ? `${all ? 'all' : 'any of'} ${names.length} games`
      : new Intl.ListFormat('en', { type: all ? 'conjunction' : 'disjunction' }).format(names)
  return (
    <p role="status" className="flex items-center justify-between gap-2 px-1 text-sm">
      <span className="min-w-0">
        <span className="font-semibold">{shown}</span> {names.length > 0 ? `obtained in ${where}` : 'owned'}
        {hidden > 0 && <span className="text-muted"> · {hidden} more outside this tier or hidden by your filters</span>}
      </span>
      <button type="button" onClick={onClear} className="btn btn-sm shrink-0">
        Show all
      </button>
    </p>
  )
}

export default OwnedFilterMenu
