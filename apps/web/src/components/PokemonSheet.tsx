import type { PokemonDataset, PokemonEntry } from '@living-dex/business-logic'
import { createPortal } from 'react-dom'
import { useSpriteSource } from '../hooks/useSpriteSource'
import Dialog from './Dialog'
import GameChips, { type GameChipOption } from './GameChips'

// 3.93: opened by holding a Pokémon (see useLongPress): big sprite, Dex number and name, owned, and the games it came
// from. A shortcut, not the only way: the owned tap and the game button stay on the row/tile. In a portal so it covers
// the table's hover preview, which is one too.
function PokemonSheet({
  dataset,
  entry,
  owned,
  options,
  emptyMessage,
  onToggleOwned,
  onToggleGame,
  onClose,
}: {
  dataset: PokemonDataset
  entry: PokemonEntry
  owned: boolean
  options: GameChipOption[]
  emptyMessage: string
  onToggleOwned: () => void
  onToggleGame: (gameId: string) => void
  onClose: () => void
}) {
  const { src, onError } = useSpriteSource(dataset, entry)
  const picked = options.filter((option) => option.checked).map((option) => option.name)
  return createPortal(
    <Dialog label={entry.name} onClose={onClose} sheet className="w-[24rem]">
      <div className="relative flex flex-col gap-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -top-2 -right-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-border/40 hover:text-foreground"
        >
          <span aria-hidden="true">✕</span>
        </button>
        <div className="flex flex-col items-center gap-2 text-center">
          {src && <img src={src} onError={onError} alt="" className="h-44 w-44 object-contain" />}
          <h3 className="px-8 text-lg font-semibold">
            <span className="font-normal text-muted">#{entry.dex}</span> {entry.name}
          </h3>
        </div>
        <button type="button" aria-pressed={owned} onClick={onToggleOwned} className={`btn h-11 w-full ${owned ? 'btn-primary' : ''}`}>
          {owned ? '✓ Owned' : 'Mark as owned'}
        </button>
        <section aria-label="Obtained from">
          <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Obtained from</h4>
          {options.length === 0 ? (
            <p className="mt-1 text-sm text-muted">{emptyMessage}</p>
          ) : (
            <>
              <p aria-live="polite" className="mt-1 mb-2 text-sm">
                {picked.length > 0 ? picked.join(', ') : <span className="text-muted">No game picked yet</span>}
              </p>
              <GameChips options={options} onToggle={onToggleGame} />
            </>
          )}
        </section>
      </div>
    </Dialog>,
    document.body,
  )
}

export default PokemonSheet
