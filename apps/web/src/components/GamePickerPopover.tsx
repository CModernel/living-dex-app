import type { PokemonDataset, PokemonEntry } from '@living-dex/business-logic'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSpriteSource } from '../hooks/useSpriteSource'
import { useTouchScrollLock } from '../hooks/useTouchScrollLock'
import { computePopoverPosition } from '../lib/popoverPosition'
import GameTable, { type GameOption } from './GameTable'

/**
 * "Obtained from" picker (3.7b): a small non-modal popover anchored to the button that opened it.
 * Click/tap based (no hover), so it works on touch screens. Portaled to <body> because the table
 * wrapper clips overflow, and positioned `fixed` next to the anchor, moving to stay on screen. It is as
 * tall as its games need and scrolls only when the screen itself is shorter (3.99). Closes on Escape, a tap outside, a window resize or a page scroll (scrolling its own list
 * doesn't count).
 */
function GamePickerPopover({
  anchor,
  dataset,
  entry,
  options,
  emptyMessage,
  onToggle,
  onClear,
  onClose,
}: {
  anchor: HTMLElement
  dataset: PokemonDataset
  entry: PokemonEntry
  options: GameOption[]
  emptyMessage: string
  onToggle: (gameId: string) => void
  onClear: () => void
  onClose: () => void
}) {
  const { src, onError } = useSpriteSource(dataset, entry)
  const picked = options.filter((option) => option.checked).map((option) => option.name)
  const popoverRef = useRef<HTMLDivElement>(null)
  useTouchScrollLock(popoverRef)
  const [position, setPosition] = useState<{ top: number; left: number; maxHeight: number } | null>(null)
  const focusedForAnchor = useRef<HTMLElement | null>(null)

  // Measured before paint (rendered hidden on the first pass), so it never flashes in the wrong spot.
  useLayoutEffect(() => {
    const el = popoverRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setPosition(
      computePopoverPosition(
        anchor.getBoundingClientRect(),
        { width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    )
  }, [anchor])

  // Focus moves into the picker once per opening, after it's positioned — while it's still hidden
  // for measuring, its inputs can't take focus.
  useEffect(() => {
    if (!position || focusedForAnchor.current === anchor) return
    focusedForAnchor.current = anchor
    popoverRef.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
  }, [anchor, position])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const isInside = (target: EventTarget | null) =>
      target instanceof Node && (popoverRef.current?.contains(target) || anchor.contains(target))

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape') return
        onClose()
        anchor.focus({ preventScroll: true })
      },
      { signal },
    )
    // Taps on the anchor itself are left to its own click handler (which toggles the picker).
    document.addEventListener('pointerdown', (e) => !isInside(e.target) && onClose(), { signal, capture: true })
    window.addEventListener('resize', onClose, { signal })
    window.addEventListener(
      'scroll',
      (e) => !(e.target instanceof Node && popoverRef.current?.contains(e.target)) && onClose(),
      { signal, capture: true },
    )
    return () => controller.abort()
  }, [anchor, onClose])

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Obtained from — ${entry.name}`}
      // Wide enough for almost every generation to fit in one line.
      className="fixed z-50 flex w-[36rem] max-w-[calc(100vw-1rem)] flex-col rounded-xl border border-border bg-surface p-3 text-sm shadow-xl"
      style={position ?? { top: 0, left: 0, visibility: 'hidden' }}
    >
      <div className="flex shrink-0 items-center gap-2.5 pb-2">
        {src && <img src={src} onError={onError} alt="" className="h-10 w-10 shrink-0 object-contain" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{entry.name}</p>
          {options.length > 0 && (
            <p aria-live="polite" className="truncate text-xs text-muted">
              {picked.length > 0 ? picked.join(', ') : 'No game picked yet'}
            </p>
          )}
        </div>
        {picked.length > 0 && (
          <button type="button" onClick={onClear} className="cursor-pointer rounded px-2 py-1 text-xs font-semibold text-brand hover:underline">
            Clear
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose()
            anchor.focus({ preventScroll: true })
          }}
          aria-label="Close"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-border text-foreground hover:brightness-95 dark:hover:brightness-125"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      {options.length === 0 ? (
        <p className="py-1 text-muted">{emptyMessage}</p>
      ) : (
        <div className="min-h-0 overflow-y-auto overscroll-contain border-t border-border px-1">
          <GameTable options={options} onToggle={onToggle} />
        </div>
      )}
    </div>,
    document.body,
  )
}

export default GamePickerPopover
