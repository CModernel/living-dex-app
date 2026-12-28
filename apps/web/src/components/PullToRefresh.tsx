import { useEffect, useRef, useState } from 'react'

const READY_PX = 64 // indicator travel that arms the refresh
const MAX_PX = 88
const RESISTANCE = 0.5 // the indicator moves half as far as the finger

// Places where a downward drag means something else (scrolling a panel, dragging a column).
const IGNORE = '[role="dialog"], .menu-panel, th, input, select, textarea'

/** Only iOS defines `navigator.standalone`; it is true when the app was opened from the home screen. */
const isIosHomeScreenApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true

// 3.89: iOS has no pull to refresh in a home screen app, so this one stands in for it. Everywhere else (Android, any
// browser tab) the browser has its own, and this renders nothing. Listeners are passive: scrolling is never blocked.
function PullToRefresh({ onRefresh = () => window.location.reload() }: { onRefresh?: () => void }) {
  const [enabled] = useState(isIosHomeScreenApp)
  const [distance, setDistance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const onRefreshRef = useRef(onRefresh)
  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    if (!enabled) return
    let start: { x: number; y: number } | null = null
    let pulled = 0
    const move = (px: number) => {
      pulled = px
      setDistance(px)
    }
    const cancel = () => {
      start = null
      move(0)
    }
    const controller = new AbortController()
    const options = { passive: true, signal: controller.signal }

    window.addEventListener(
      'touchstart',
      (e) => {
        const target = e.target instanceof Element ? e.target : null
        if (e.touches.length !== 1 || window.scrollY > 0 || target?.closest(IGNORE)) return cancel()
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      },
      options,
    )
    window.addEventListener(
      'touchmove',
      (e) => {
        if (!start) return
        const dx = e.touches[0].clientX - start.x
        const dy = e.touches[0].clientY - start.y
        if (e.touches.length !== 1 || window.scrollY > 0 || (pulled === 0 && Math.abs(dx) > Math.abs(dy))) return cancel()
        move(Math.min(MAX_PX, Math.max(0, dy * RESISTANCE)))
      },
      options,
    )
    window.addEventListener(
      'touchend',
      () => {
        if (!start) return
        const ready = pulled >= READY_PX
        start = null
        if (!ready) return move(0)
        setRefreshing(true)
        onRefreshRef.current()
      },
      options,
    )
    window.addEventListener('touchcancel', cancel, options)
    return () => controller.abort()
  }, [enabled])

  if (!enabled || (distance === 0 && !refreshing)) return null
  const label = refreshing ? 'Refreshing…' : distance >= READY_PX ? 'Release to refresh' : 'Pull to refresh'
  return (
    <div
      role="status"
      className="pointer-events-none fixed top-0 left-1/2 z-50 flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-foreground shadow-lg"
      style={{ transform: `translate(-50%, ${(refreshing ? READY_PX : distance) - 44}px)`, opacity: refreshing ? 1 : Math.min(1, distance / 40) }}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-brand ${refreshing ? 'motion-safe:animate-spin' : ''}`}
        style={refreshing ? undefined : { transform: `rotate(${(distance / READY_PX) * 270}deg)` }}
      >
        <path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" />
      </svg>
      {label}
    </div>
  )
}

export default PullToRefresh
