import { badgeTextColor, gameCode, gameStyle } from '../lib/gameColors'

// Read-only colored circle with the game's letters, as in the picker. `className` sets its size.
function GameBadge({ gameId, className }: { gameId: string; className: string }) {
  const { color } = gameStyle(gameId)
  return (
    <span
      aria-hidden="true"
      className={`items-center justify-center rounded-full leading-none font-bold ${className}`}
      style={{ backgroundColor: color, color: badgeTextColor(color) }}
    >
      {gameCode(gameId)}
    </span>
  )
}

export default GameBadge
