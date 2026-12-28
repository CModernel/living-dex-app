import { useEffect, useRef } from 'react'

export const LONG_PRESS_MS = 500
const MOVE_TOLERANCE_PX = 10

/** The device has a touchscreen, whatever it is being used with: a mouse plugged into a tablet still matches. */
const hasTouchscreen = () => window.matchMedia('(any-pointer: coarse)').matches

/**
 * 3.93: calls `onLongPress` with the slug of the `[data-press-slug]` element held for half a second, by finger, pen or
 * mouse, on devices with a touchscreen. One set of listeners serves every row and tile. The click that follows the
 * release is swallowed (it would mark the Pokémon, or close what just opened), and so is the browser's own long-press
 * menu; the matching CSS (no image callout, selection or drag) is in index.css.
 * 3.95: with `data-press-menu` too (grid tiles), a right click does the same on any device, instead of the browser menu.
 */
export function useLongPress(onLongPress: (slug: string) => void) {
  const callback = useRef(onLongPress)
  useEffect(() => {
    callback.current = onLongPress
  }, [onLongPress])

  useEffect(() => {
    let press: { id: number; x: number; y: number; timer: number } | null = null
    let fired = false // until the next pointerdown, so exactly the release of this press is swallowed
    const cancel = () => {
      if (press) window.clearTimeout(press.timer)
      press = null
    }
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }

    window.addEventListener(
      'pointerdown',
      (e) => {
        cancel()
        fired = false
        const slug = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-press-slug]')?.dataset.pressSlug : undefined
        // A second finger (not primary) is a pinch; Ctrl + click is a right click on a Mac.
        if (!slug || !e.isPrimary || e.button !== 0 || e.ctrlKey || !hasTouchscreen()) return
        const timer = window.setTimeout(() => {
          press = null
          fired = true
          callback.current(slug)
        }, LONG_PRESS_MS)
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, timer }
      },
      options,
    )
    window.addEventListener(
      'pointermove',
      (e) => {
        if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_TOLERANCE_PX) cancel()
      },
      options,
    )
    for (const type of ['pointerup', 'pointercancel', 'scroll', 'blur'] as const) window.addEventListener(type, cancel, options)
    window.addEventListener(
      'click',
      (e) => {
        // detail 0 = keyboard or script, never the release of a press.
        if (!fired || e.detail === 0) return
        fired = false
        e.preventDefault()
        e.stopPropagation()
      },
      options,
    )
    window.addEventListener(
      'contextmenu',
      (e) => {
        if (press || fired) return e.preventDefault()
        const slug = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-press-menu]')?.dataset.pressSlug : undefined
        if (!slug) return
        e.preventDefault()
        callback.current(slug)
      },
      options,
    )
    return () => {
      cancel()
      controller.abort()
    }
  }, [])
}
