import { badgeTextColor, gameCode, gameStyle, groupByGeneration } from '../lib/gameColors'

export type GameChipOption = { id: string; name: string; checked: boolean }

// The Filters menu's games as colored letter badges (3.38: "B" on blue, "Ye" on yellow; the full name is the tooltip and
// the accessible name) grouped by generation. Each badge keeps a real (visually hidden) checkbox so
// keyboard and screen-reader behavior is a normal checklist; the chip itself shows the state.
function GameChips({ options, onToggle }: { options: GameChipOption[]; onToggle: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {groupByGeneration(options).map(({ label, items }) => (
        <div key={label}>
          <p className="mb-1 px-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase">{label}</p>
          <div className="flex flex-wrap gap-1.5">
            {items.map((option) => (
              <label key={option.id} title={option.name} className="cursor-pointer rounded-full pointer-coarse:p-0.5">
                <input type="checkbox" checked={option.checked} onChange={() => onToggle(option.id)} aria-label={option.name} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-xs font-bold shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] transition peer-checked:ring-2 peer-checked:ring-brand peer-checked:ring-offset-1 peer-checked:ring-offset-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand hover:brightness-95"
                  style={{
                    backgroundColor: gameStyle(option.id).color,
                    color: badgeTextColor(gameStyle(option.id).color),
                    opacity: option.checked ? 1 : 0.4,
                  }}
                >
                  {gameCode(option.id)}
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export default GameChips
