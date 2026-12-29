import GameBadge from './GameBadge'
import GameIcon from './GameIcon'

const BADGE = 'h-7 min-w-7 px-0.5 text-[11px] ring-2 ring-background shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)]'

// What the table's "obtained from" button shows (3.97): the handheld with no game tagged, else the games themselves.
// The nearest container (the Owned cell) decides how many fit: two and "+N", or one with the total on its corner.
function GameTags({ games }: { games: readonly string[] }) {
  if (games.length === 0) return <GameIcon />
  return (
    <span className="relative flex items-center">
      <GameBadge gameId={games[0]} className={`flex ${BADGE}`} />
      {games.length > 1 && (
        <>
          <GameBadge gameId={games[1]} className={`-ml-0.5 hidden @min-[6.5rem]:flex ${BADGE}`} />
          <span
            data-testid="game-total"
            className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] leading-none font-bold text-background ring-2 ring-background @min-[6.5rem]:hidden"
          >
            {games.length}
          </span>
        </>
      )}
      {games.length > 2 && (
        <span data-testid="game-more" className="ml-1.5 hidden text-xs font-semibold text-muted @min-[6.5rem]:inline">
          +{games.length - 2}
        </span>
      )}
    </span>
  )
}

export default GameTags
