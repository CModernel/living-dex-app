import { BOX_SIZE, GAMES, type PokemonDataset, type PokemonEntry } from '@living-dex/business-logic'
import { memo, useMemo } from 'react'
import { useSpriteSource } from '../hooks/useSpriteSource'
import { badgeTextColor, gameCode, gameStyle } from '../lib/gameColors'
import GameIcon from './GameIcon'

// 3.18 grid view: HOME-style boxes, 6 columns × 5 rows, numbered by the list's box plan so each card matches a real
// box 1:1. Every box keeps its 30 positions: slots of a bigger planned tier are dashed with a darkened black-and-white
// sprite until owned (3.54/3.55), slots hidden by filters are dimmed and inert. Tap = owned, also for a Pokémon outside
// the tier (3.88: it never counts in the tier's progress). An owned tile has a strip at the bottom with the games it
// came from, which opens the "obtained from" picker (3.87).
// `data-press-slug`: holding the tile opens its sheet on touch devices (3.93).

type SlotState = 'active' | 'filtered' | 'future'

const GAME_NAMES: Record<string, string> = Object.fromEntries(GAMES.map((game) => [game.id, game.name]))
const MAX_BADGES = 2

function GameStrip({
  entry,
  games,
  open,
  onOpen,
}: {
  entry: PokemonEntry
  games: readonly string[]
  open: boolean
  onOpen: (slug: string, anchor: HTMLElement) => void
}) {
  return (
    <button
      type="button"
      aria-label={`Obtained from games for ${entry.name}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      title={
        games.length > 0
          ? `Obtained from: ${games.map((id) => GAME_NAMES[id] ?? id).join(', ')}`
          : 'Pick the game(s) it was obtained from'
      }
      onClick={(e) => onOpen(entry.slug, e.currentTarget)}
      className="absolute inset-x-0 bottom-0 flex h-5 cursor-pointer items-center justify-center gap-px rounded-b-lg hover:bg-brand/15 focus-visible:outline-2 focus-visible:outline-brand pointer-coarse:h-6"
    >
      {games.length === 0 ? (
        <span className="flex text-muted [&_svg]:h-3.5 [&_svg]:w-3.5">
          <GameIcon active={false} />
        </span>
      ) : (
        <>
          {games.slice(0, MAX_BADGES).map((id) => (
            <span
              key={id}
              aria-hidden="true"
              className="flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] leading-none font-bold"
              style={{ backgroundColor: gameStyle(id).color, color: badgeTextColor(gameStyle(id).color) }}
            >
              {gameCode(id)}
            </span>
          ))}
          {games.length > MAX_BADGES && (
            <span aria-hidden="true" className="text-[9px] leading-none font-semibold">
              +{games.length - MAX_BADGES}
            </span>
          )}
        </>
      )}
    </button>
  )
}

const NO_GAMES: readonly string[] = []

const Tile = memo(function Tile({
  dataset,
  entry,
  state,
  owned,
  games = NO_GAMES,
  gamesOpen,
  dim,
  onToggle,
  onOpenGames,
}: {
  dataset: PokemonDataset
  entry: PokemonEntry
  state: SlotState
  owned: boolean
  games?: readonly string[]
  gamesOpen: boolean
  dim: boolean
  onToggle: (slug: string) => void
  onOpenGames: (slug: string, anchor: HTMLElement) => void
}) {
  const { src, onError } = useSpriteSource(dataset, entry)
  // 3.84: with sprites off the tile shows the name instead (no image request).
  const sprite = src ? (
    <img src={src} onError={onError} alt="" loading="lazy" className="min-h-0 w-full flex-1 object-contain" />
  ) : (
    <span className="flex min-h-0 w-full flex-1 items-center justify-center break-words px-0.5 text-center text-[9px] leading-tight text-muted">
      {entry.name}
    </span>
  )

  if (state === 'filtered') {
    return (
      <div
        role="img"
        aria-label={`${entry.name} (hidden by filters)`}
        title={`${entry.name}: hidden by your filters`}
        className="aspect-square rounded-lg border border-border/60 p-0.5 opacity-25 [&_img]:grayscale"
      >
        {sprite}
      </div>
    )
  }
  const future = state === 'future'
  const look = owned
    ? `border-brand bg-brand/15 ${future ? 'border-dashed' : ''}`
    : future
      ? 'border-dashed border-border opacity-60 hover:opacity-100 [&_img]:brightness-[.3] [&_img]:grayscale'
      : 'border-border bg-background hover:border-foreground/30'
  return (
    <div data-press-slug={entry.slug} className={`relative aspect-square ${dim ? 'opacity-25' : ''}`}>
      <button
        type="button"
        onClick={() => onToggle(entry.slug)}
        aria-label={`Mark ${entry.name} as owned${future ? ' (outside your tier)' : ''}`}
        aria-pressed={owned}
        title={`${entry.name} · #${entry.dex}${owned ? ' · owned' : ''}${future ? ' · outside your tier, not counted in it' : ''}`}
        className={`flex h-full w-full cursor-pointer flex-col items-center justify-center rounded-lg border p-0.5 transition active:translate-y-px ${
          owned ? 'pb-5 pointer-coarse:pb-6' : 'pb-2.5'
        } ${look}`}
      >
        {sprite}
        {!owned && (
          <span className="absolute bottom-0.5 left-0 right-0 text-center text-[9px] leading-none text-muted">{entry.dex}</span>
        )}
        {owned && (
          <span aria-hidden="true" className="absolute top-0.5 right-0.5 text-[10px] leading-none text-brand">
            ✓
          </span>
        )}
      </button>
      {owned && <GameStrip entry={entry} games={games} open={gamesOpen} onOpen={onOpenGames} />}
    </div>
  )
})

function BoxGrid({
  dataset,
  boxes,
  inTier,
  visible,
  ownedIds,
  matches,
  onToggle,
  ownedGames,
  pickerSlug,
  onOpenGames,
}: {
  dataset: PokemonDataset
  boxes: string[][]
  inTier: ReadonlySet<string>
  visible: ReadonlySet<string>
  ownedIds: ReadonlySet<string>
  // 3.32 search: when set, tappable tiles that do not match are dimmed (the box keeps its real layout).
  matches: ReadonlySet<string> | null
  onToggle: (slug: string) => void
  /** Game tags per slug (3.7b). */
  ownedGames: Record<string, string[]> | undefined
  /** Entry whose game picker is open. */
  pickerSlug: string | null
  onOpenGames: (slug: string, anchor: HTMLElement) => void
}) {
  // Dataset keys are not guaranteed to be slugs, so look entries up by slug.
  const bySlug = useMemo(() => new Map(Object.values(dataset.pokemon).map((e) => [e.slug, e])), [dataset])
  return (
    <div className="grid gap-4 sm:grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]">
      {boxes.map((slugs, b) => {
        const tierSlugs = slugs.filter((slug) => inTier.has(slug))
        const owned = tierSlugs.filter((slug) => ownedIds.has(slug)).length
        return (
          <section key={b} aria-label={`Box ${b + 1}`} className="rounded-xl border border-border bg-surface p-2">
            <h3 className="mb-1.5 flex items-baseline justify-between px-1 text-sm font-semibold">
              Box {b + 1}
              <span className="text-xs font-normal text-muted">
                {owned}/{tierSlugs.length}
              </span>
            </h3>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: BOX_SIZE }, (_, i) => {
                const slug = slugs[i]
                const entry = slug ? bySlug.get(slug) : undefined
                if (!entry) return <div key={i} aria-hidden="true" className="aspect-square rounded-lg" />
                const state: SlotState = !inTier.has(slug) ? 'future' : visible.has(slug) ? 'active' : 'filtered'
                return (
                  <Tile
                    key={slug}
                    dataset={dataset}
                    entry={entry}
                    state={state}
                    owned={ownedIds.has(slug)}
                    dim={!!matches && !matches.has(slug)}
                    games={ownedGames?.[slug]}
                    gamesOpen={pickerSlug === slug}
                    onToggle={onToggle}
                    onOpenGames={onOpenGames}
                  />
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default BoxGrid
