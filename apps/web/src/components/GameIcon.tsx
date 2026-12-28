// Color handheld for the "obtained from" button: purple when no game is tagged, brand blue when
// some are, so it reads as a pressable control rather than a plain icon.
function GameIcon({ active }: { active: boolean }) {
  const body = active ? '#208aef' : '#6C3FC4'
  const edge = active ? '#0C447C' : '#3C2078'
  return (
    <svg viewBox="0 0 22 26" width="18" height="21" aria-hidden="true">
      <rect x="1" y="1" width="20" height="24" rx="3" fill={body} stroke={edge} />
      <rect x="4" y="4" width="14" height="10" rx="1.5" fill="#B9E3C6" stroke={edge} />
      <path d="M6 19h4M8 17v4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15" cy="18" r="1.6" fill="#fff" />
      <circle cx="17.5" cy="20.5" r="1.6" fill="#fff" />
    </svg>
  )
}

export default GameIcon
