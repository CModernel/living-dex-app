import LogoMark from './LogoMark'

// The mark plus a two-tone wordmark.
function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-semibold tracking-tight">
          Living <span className="text-brand">Dex</span>
        </span>
        <span aria-hidden="true" className="mt-1 text-[10px] tracking-[0.16em] text-muted">
          COLLECTION ORGANIZER
        </span>
      </span>
    </span>
  )
}

export default Logo
