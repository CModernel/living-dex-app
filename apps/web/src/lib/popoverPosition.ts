// Where to place a `position: fixed` popover next to its trigger (3.7b game picker): below the trigger when it fits,
// else above it, else beside it with the whole height of the window (3.99), so its content scrolls only when the window
// itself is too short. It covers the trigger only on a screen too narrow to go beside it. Horizontally it's clamped
// inside the viewport with a small margin.

export const POPOVER_MARGIN_PX = 8
const GAP_PX = 4

type Rect = { top: number; bottom: number; left: number; right: number }
type Size = { width: number; height: number }

export function computePopoverPosition(
  anchor: Rect,
  popover: Size,
  viewport: Size,
): { top: number; left: number; maxHeight: number } {
  const spaceBelow = Math.max(0, viewport.height - anchor.bottom - GAP_PX - POPOVER_MARGIN_PX)
  const spaceAbove = Math.max(0, anchor.top - GAP_PX - POPOVER_MARGIN_PX)
  // Right-aligned to the trigger (it sits at the table's right edge), then clamped.
  const maxLeft = viewport.width - POPOVER_MARGIN_PX - popover.width
  const left = Math.max(POPOVER_MARGIN_PX, Math.min(anchor.right - popover.width, maxLeft))

  if (popover.height <= spaceBelow) return { top: anchor.bottom + GAP_PX, left, maxHeight: spaceBelow }
  if (popover.height <= spaceAbove) return { top: anchor.top - GAP_PX - popover.height, left, maxHeight: spaceAbove }

  const maxHeight = Math.max(0, viewport.height - 2 * POPOVER_MARGIN_PX)
  const height = Math.min(popover.height, maxHeight)
  const top = Math.max(POPOVER_MARGIN_PX, Math.min(anchor.top, viewport.height - POPOVER_MARGIN_PX - height))
  const leftSide = anchor.left - GAP_PX - popover.width
  const rightSide = anchor.right + GAP_PX
  const beside = leftSide >= POPOVER_MARGIN_PX ? leftSide : rightSide <= maxLeft ? rightSide : left
  return { top, left: beside, maxHeight }
}
