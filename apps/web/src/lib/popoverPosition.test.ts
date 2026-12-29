import { expect, test } from 'vitest'
import { computePopoverPosition } from './popoverPosition'

const viewport = { width: 1000, height: 800 }
const popover = { width: 200, height: 300 }

test('opens below the trigger, right-aligned to it, when there is room', () => {
  const anchor = { top: 100, bottom: 120, left: 700, right: 730 }
  expect(computePopoverPosition(anchor, popover, viewport)).toEqual({ top: 124, left: 530, maxHeight: 668 })
})

test('flips above the trigger near the bottom of the viewport', () => {
  const anchor = { top: 700, bottom: 720, left: 700, right: 730 }
  expect(computePopoverPosition(anchor, popover, viewport)).toEqual({ top: 396, left: 530, maxHeight: 688 })
})

test('clamps to the left margin on a narrow screen', () => {
  const anchor = { top: 100, bottom: 120, left: 40, right: 70 }
  expect(computePopoverPosition(anchor, popover, { width: 390, height: 844 }).left).toBe(8)
})

test('clamps to the right edge when the trigger is past it', () => {
  const anchor = { top: 100, bottom: 120, left: 1100, right: 1130 }
  expect(computePopoverPosition(anchor, popover, viewport).left).toBe(792)
})

// 3.99: too tall for the space above or below, it goes beside the trigger and only the window's height limits it.
test('when it fits neither below nor above, it goes to the left of the trigger, moved up to stay on screen', () => {
  const anchor = { top: 400, bottom: 420, left: 700, right: 730 }
  const result = computePopoverPosition(anchor, { width: 200, height: 600 }, viewport)
  expect(result).toEqual({ top: 192, left: 496, maxHeight: 784 })
})

test('with no room on the left it goes to the right', () => {
  const anchor = { top: 400, bottom: 420, left: 100, right: 130 }
  expect(computePopoverPosition(anchor, { width: 200, height: 600 }, viewport).left).toBe(134)
})

test('on a screen too narrow for either side it covers the trigger instead of shrinking', () => {
  const anchor = { top: 400, bottom: 420, left: 340, right: 370 }
  const result = computePopoverPosition(anchor, { width: 374, height: 700 }, { width: 390, height: 844 })
  expect(result).toEqual({ top: 136, left: 8, maxHeight: 828 })
})

test('taller than the window, it takes the whole height and scrolls', () => {
  const anchor = { top: 178, bottom: 198, left: 900, right: 930 }
  const result = computePopoverPosition(anchor, { width: 240, height: 2000 }, { width: 1400, height: 339 })
  expect(result).toEqual({ top: 8, left: 656, maxHeight: 323 })
})
