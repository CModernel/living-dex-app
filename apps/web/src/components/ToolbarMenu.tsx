import { useEffect, useRef, type ReactNode } from 'react'

/**
 * The Columns, Owned and Filters buttons with the panel they open. `open` / `onOpenChange` are optional so the parent can keep
 * them mutually exclusive (3.53). 3.106: a tap outside or Escape closes the panel. Scrolling the page does not, so the
 * list can be looked at while the options change. The tap that closes it never marks the Pokémon under it.
 * `active`: something in the panel is narrowing the list.
 */
function ToolbarMenu({
  label,
  active = false,
  open,
  onOpenChange,
  children,
}: {
  label: string
  active?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  const change = useRef(onOpenChange)
  useEffect(() => {
    change.current = onOpenChange
  }, [onOpenChange])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    let startedOutside = false
    document.addEventListener('pointerdown', (e) => (startedOutside = e.isPrimary && !ref.current?.contains(e.target as Node)), options)
    // A finger that scrolls ends in `pointercancel`, not here.
    document.addEventListener(
      'pointerup',
      (e) => {
        if (!startedOutside) return
        if (e.target instanceof Element && e.target.closest('[data-press-slug]')) swallowNextClick()
        change.current?.(false)
      },
      options,
    )
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape') return
        if (ref.current?.contains(document.activeElement)) ref.current.querySelector('summary')?.focus()
        change.current?.(false)
      },
      options,
    )
    return () => controller.abort()
  }, [open])

  return (
    <details ref={ref} className="sm:relative" open={open} onToggle={onOpenChange && ((e) => onOpenChange(e.currentTarget.open))}>
      <summary className={`btn list-none [&::-webkit-details-marker]:hidden ${active ? 'border-brand bg-brand/15' : ''}`}>{label}</summary>
      {/* On a phone it spans the toolbar (its nearest `relative` parent) and moves with the page. Fixed, it opened away from
          the button once the page was scrolled, and its end could stay below the screen. */}
      <div className="menu-panel max-sm:absolute max-sm:inset-x-0 max-sm:max-h-none">{children}</div>
    </details>
  )
}

// Outlives the menu, which is already closed when the click of that same tap arrives.
function swallowNextClick() {
  const controller = new AbortController()
  const options = { capture: true, signal: controller.signal }
  window.addEventListener('pointerdown', () => controller.abort(), options)
  window.addEventListener(
    'click',
    (e) => {
      if (e.detail === 0) return // keyboard or script, not this tap
      controller.abort()
      e.preventDefault()
      e.stopPropagation()
    },
    options,
  )
}

export default ToolbarMenu
