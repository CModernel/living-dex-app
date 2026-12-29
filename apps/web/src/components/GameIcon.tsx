// Color handheld for the "obtained from" button of a Pokémon with no game tagged (3.97).
function GameIcon() {
  return (
    <svg viewBox="0 0 22 26" width="23" height="27" aria-hidden="true">
      <rect x="1" y="1" width="20" height="24" rx="3" fill="#6C3FC4" stroke="#3C2078" />
      <rect x="4" y="4" width="14" height="10" rx="1.5" fill="#B9E3C6" stroke="#3C2078" />
      <path d="M6 19h4M8 17v4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15" cy="18" r="1.6" fill="#fff" />
      <circle cx="17.5" cy="20.5" r="1.6" fill="#fff" />
    </svg>
  )
}

export default GameIcon
