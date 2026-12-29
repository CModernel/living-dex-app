import { useEffect, type RefObject } from 'react'

/**
 * 3.100: while this layer (a dialog and its backdrop, a popover) is open, a finger on it never scrolls the page behind.
 * Besides the page moving, a page still gliding makes the next touch belong to the browser, so the sheet ignored a drag
 * to close (useDragToDismiss). Areas that scroll inside the layer keep working. Not `overflow: hidden` on the page: iOS
 * doesn't always honour it, and on a desktop it makes the page jump when the scrollbar goes.
 */
export function useTouchScrollLock(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const layer = ref.current
    if (!layer) return
    const scrollsInside = (target: EventTarget | null) => {
      for (let el = target instanceof Element ? target : null; el && layer.contains(el); el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true
      }
      return false
    }
    const onTouchMove = (e: TouchEvent) => {
      // Two fingers are a pinch zoom.
      if (e.touches.length === 1 && e.cancelable && !scrollsInside(e.target)) e.preventDefault()
    }
    layer.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => layer.removeEventListener('touchmove', onTouchMove)
  }, [ref])
}
