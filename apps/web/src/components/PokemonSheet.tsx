import type { PokemonDataset, PokemonEntry } from '@living-dex/business-logic'
import { createPortal } from 'react-dom'
import { useSpriteSource } from '../hooks/useSpriteSource'
import Dialog from './Dialog'
import GameTable, { type GameOption } from './GameTable'

export type SheetFamily = {
  /** Name of the owned relative this one can be got from, when it is not owned. */
  via?: string
  members: { entry: PokemonEntry; owned: boolean; covered: boolean }[]
  onToggle: (slug: string) => void
}

function FamilyMember({ dataset, entry, owned, covered, onToggle }: SheetFamily['members'][number] & { dataset: PokemonDataset; onToggle: (slug: string) => void }) {
  const { src, onError } = useSpriteSource(dataset, entry)
  const look = owned ? 'border-brand bg-brand/15' : covered ? 'border-amber-500 bg-amber-400/15' : 'border-border hover:border-foreground/30'
  return (
    <button
      type="button"
      aria-pressed={owned}
      aria-label={`Mark ${entry.name} as owned`}
      title={entry.name}
      onClick={() => onToggle(entry.slug)}
      className={`relative flex min-w-0 cursor-pointer flex-col items-center rounded-lg border p-1 text-center text-[11px] leading-tight transition active:translate-y-px ${look}`}
    >
      {src && <img src={src} onError={onError} alt="" loading="lazy" className="h-12 w-12 object-contain" />}
      <span className="line-clamp-2 w-full break-words">{entry.name}</span>
      {(owned || covered) && (
        <span aria-hidden="true" className={`absolute top-0.5 right-1 text-xs leading-none ${owned ? 'text-brand' : 'text-amber-600 dark:text-amber-400'}`}>
          ✓
        </span>
      )}
    </button>
  )
}

// 3.93: opened by holding a Pokémon, or with a right click in the grid (see useLongPress): big sprite, Dex number and
// name, owned, and the games it came from. In the grid it is the only place to pick them (3.95); a table row's game
// button opens it too on a phone or tablet (3.101). In a portal so it covers the table's hover preview, which is one too.
function PokemonSheet({
  dataset,
  entry,
  owned,
  options,
  emptyMessage,
  family,
  onToggleOwned,
  onToggleGame,
  onClearGames,
  onClose,
}: {
  dataset: PokemonDataset
  entry: PokemonEntry
  owned: boolean
  options: GameOption[]
  emptyMessage: string
  /** Only with "Count evolution family" on (3.104): in the grid this is the only place to own a relative without a slot. */
  family?: SheetFamily
  onToggleOwned: () => void
  onToggleGame: (gameId: string) => void
  onClearGames: () => void
  onClose: () => void
}) {
  const { src, onError } = useSpriteSource(dataset, entry)
  const picked = options.filter((option) => option.checked).map((option) => option.name)
  return createPortal(
    <Dialog label={entry.name} onClose={onClose} sheet className="w-[28rem] md:max-h-[calc(100dvh-2rem)] md:w-[52rem]">
      <div className="flex flex-col gap-4">
        {/* Stays in the corner while a long list of games scrolls. No height of its own (the negative margin undoes the gap). */}
        <div className="sticky top-0 z-10 -mb-4 h-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute -top-2 -right-2 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-border text-2xl leading-none text-foreground hover:brightness-95 dark:hover:brightness-125"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <span aria-hidden="true" className="mx-auto -mt-2 hidden h-1.5 w-12 rounded-full bg-muted/40 pointer-coarse:block" />
        {/* On a wide screen the games go beside the picture, so they fit without scrolling (3.99). On a short one (a phone
            on its side) they don't: the picture is smaller and stays in view with its button while they scroll. */}
        <div className="flex flex-col gap-4 md:flex-row md:gap-6">
          <div className="flex flex-col gap-4 md:w-48 md:shrink-0 md:justify-center md:short:sticky md:short:top-0 md:short:self-start">
            <div className="flex flex-col items-center gap-2 text-center">
              {src && <img src={src} onError={onError} alt="" className="h-44 w-44 object-contain max-sm:h-56 max-sm:w-56 md:short:h-32 md:short:w-32" />}
              <h3 className="px-8 text-lg font-semibold md:px-0">
                <span className="font-normal text-muted">#{entry.dex}</span> {entry.name}
              </h3>
            </div>
            <button type="button" aria-pressed={owned} onClick={onToggleOwned} className={`btn h-11 w-full ${owned ? 'btn-primary' : ''}`}>
              {owned ? '✓ Owned' : 'Mark as owned'}
            </button>
          </div>
          <div className="flex min-w-0 flex-col gap-4 md:flex-1">
          {family && (family.members.length > 0 || family.via) && (
            <section aria-label="Family">
              {/* The note comes and goes with a tap on a relative: here, with a fixed height, nothing moves under the finger. */}
              <div className="mb-2 flex h-7 items-center justify-between gap-2 md:pr-14">
                <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Family</h4>
                {family.via && (
                  <p title={family.via} className="min-w-0 truncate rounded-lg border border-amber-500 bg-amber-400/15 px-2 py-0.5 text-sm">
                    ✓ Counts via {family.via}
                  </p>
                )}
              </div>
              {/* A long one (Alcremie has 63) scrolls on its own, so the games stay close. */}
              <div className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1.5 overflow-y-auto overscroll-contain md:pr-10">
                {family.members.map((member) => (
                  <FamilyMember key={member.entry.slug} dataset={dataset} {...member} onToggle={family.onToggle} />
                ))}
              </div>
            </section>
          )}
          <section aria-label="Obtained from">
            <div className="flex items-center gap-2 md:pr-10">
              <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Obtained from</h4>
              {picked.length > 0 && (
                <button type="button" onClick={onClearGames} className="cursor-pointer rounded px-2 text-xs font-semibold text-brand hover:underline">
                  Clear
                </button>
              )}
            </div>
            {options.length === 0 ? (
              <p className="mt-1 text-sm text-muted">{emptyMessage}</p>
            ) : (
              <>
                <p aria-live="polite" className="mt-1 mb-2 text-sm">
                  {picked.length > 0 ? picked.join(', ') : <span className="text-muted">No game picked yet</span>}
                </p>
                <GameTable options={options} onToggle={onToggleGame} />
              </>
            )}
          </section>
          </div>
        </div>
      </div>
    </Dialog>,
    document.body,
  )
}

export default PokemonSheet
