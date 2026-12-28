import { useEffect, useRef, type RefObject } from 'react'

const DISMISS_PX = 110
const FLICK_PX_PER_MS = 0.5 // a quick flick closes it after a short distance
const FLICK_MIN_PX = 30
const EXIT_MS = 180

/**
 * 3.95: drag a sheet down with a finger to close it. Only when its content is at the top; otherwise the same gesture
 * scrolls the content. The element is moved directly (no re-render per frame) and springs back if released early.
 */
export function useDragToDismiss(ref: RefObject<HTMLElement | null>, enabled: boolean, onDismiss: () => void) {
  const callback = useRef(onDismiss)
  useEffect(() => {
    callback.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    let start: { x: number; y: number; time: number } | null = null
    let dragged: number | null = null // null until the gesture is known to be a downward drag
    let exitTimer: number | undefined
    const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const settle = (transform: string) => {
      el.style.transition = reducedMotion() ? '' : `transform ${EXIT_MS}ms ease-out`
      el.style.transform = transform
    }
    const cancel = () => {
      start = null
      if (dragged !== null) settle('')
      dragged = null
    }
    const controller = new AbortController()
    const { signal } = controller

    el.addEventListener(
      'touchstart',
      (e) => {
        if (exitTimer !== undefined) return
        cancel()
        if (e.touches.length !== 1 || el.scrollTop > 0) return
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: e.timeStamp }
      },
      { passive: true, signal },
    )
    el.addEventListener(
      'touchmove',
      (e) => {
        if (!start) return
        if (e.touches.length !== 1) return cancel()
        const dx = e.touches[0].clientX - start.x
        const dy = e.touches[0].clientY - start.y
        if (dragged === null) {
          if (dx === 0 && dy === 0) return
          if (dy <= Math.abs(dx) || !e.cancelable) {
            start = null // sideways, or scrolling the content
            return
          }
          el.style.transition = ''
        }
        e.preventDefault() // the browser would scroll or bounce the page
        dragged = Math.max(0, dy)
        el.style.transform = `translateY(${dragged}px)`
      },
      { passive: false, signal },
    )
    el.addEventListener(
      'touchend',
      (e) => {
        if (!start || dragged === null) return cancel()
        const speed = dragged / Math.max(1, e.timeStamp - start.time)
        if (dragged < DISMISS_PX && !(dragged >= FLICK_MIN_PX && speed >= FLICK_PX_PER_MS)) return cancel()
        start = null
        dragged = null
        if (reducedMotion()) return callback.current()
        settle('translateY(100vh)')
        exitTimer = window.setTimeout(() => callback.current(), EXIT_MS)
      },
      { signal },
    )
    el.addEventListener('touchcancel', cancel, { signal })
    return () => {
      controller.abort()
      window.clearTimeout(exitTimer)
    }
  }, [ref, enabled])
}
