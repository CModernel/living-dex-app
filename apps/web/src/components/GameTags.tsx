import GameBadge from './GameBadge'
import GameIcon from './GameIcon'

const BADGE = 'h-6.5 min-w-6.5 px-0.5 text-[11px] ring-2 ring-background shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] @min-[6.5rem]:h-7 @min-[6.5rem]:min-w-7'

// What the table's "obtained from" button shows (3.97): the handheld with no game tagged, else the games themselves.
// The nearest container (the Owned cell) decides how many fit, one or two; the rest are a "+N" beside them (3.98).
function GameTags({ games }: { games: readonly string[] }) {
  if (games.length === 0) return <GameIcon />
  const more = (count: number, className: string) =>
    count > 0 && <span className={`text-xs font-semibold text-foreground ${className}`}>+{count}</span>
  return (
    <span className="flex items-center">
      <GameBadge gameId={games[0]} className={`flex ${BADGE}`} />
      {games.length > 1 && <GameBadge gameId={games[1]} className={`-ml-0.5 hidden @min-[6.5rem]:flex ${BADGE}`} />}
      {more(games.length - 1, 'ml-1 @min-[6.5rem]:hidden')}
      {more(games.length - 2, 'ml-1.5 hidden @min-[6.5rem]:inline')}
    </span>
  )
}

export default GameTags
