import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Dialog from '../components/Dialog'

const realMatchMedia = window.matchMedia
beforeEach(() => {
  vi.useFakeTimers()
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia
})
afterEach(() => {
  vi.useRealTimers()
  window.matchMedia = realMatchMedia
})

function setup(sheet = true) {
  const onClose = vi.fn()
  render(
    <Dialog label="Sheet" onClose={onClose} sheet={sheet}>
      <p>Body</p>
    </Dialog>,
  )
  return { onClose, card: screen.getByRole('dialog'), body: screen.getByText('Body') }
}
/** Drags through the points; returns whether the browser was left to scroll on the last one. */
function drag(el: Element, points: { x?: number; y: number }[], ms = 1000) {
  const at = (p: { x?: number; y: number }) => [{ clientX: p.x ?? 0, clientY: p.y }]
  const event = (type: 'touchStart' | 'touchMove' | 'touchEnd', touches: object[], time: number) => {
    const e = new Event(type.toLowerCase(), { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'touches', { value: touches })
    Object.defineProperty(e, 'timeStamp', { value: time })
    return fireEvent(el, e)
  }
  event('touchStart', at({ y: 0 }), 0)
  const native = points.map((p) => event('touchMove', at(p), ms / 2)).at(-1)
  event('touchEnd', [], ms)
  act(() => void vi.advanceTimersByTime(500))
  return native
}

test('a long drag down closes the sheet', () => {
  const { onClose, body } = setup()
  expect(drag(body, [{ y: 5 }, { y: 150 }])).toBe(false)
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('a quick flick closes it after a short distance', () => {
  const { onClose, body } = setup()
  drag(body, [{ y: 5 }, { y: 50 }], 60)
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('a short slow drag springs back', () => {
  const { onClose, card, body } = setup()
  drag(body, [{ y: 5 }, { y: 60 }])
  expect(onClose).not.toHaveBeenCalled()
  expect(card.style.transform).toBe('')
})

/** Content taller than the card: only then is there something for the browser to scroll (3.100). */
function overflow(card: HTMLElement) {
  card.style.overflowY = 'auto'
  Object.defineProperty(card, 'scrollHeight', { value: 900 })
}

test('scrolling the content (up, sideways, or not at its top) is left to the browser', () => {
  const { onClose, card, body } = setup()
  overflow(card)
  expect(drag(body, [{ y: -5 }, { y: 200 }])).toBe(true)
  expect(drag(body, [{ x: 20, y: 5 }, { y: 200 }])).toBe(true)
  card.scrollTop = 40
  expect(drag(body, [{ y: 5 }, { y: 200 }])).toBe(true)
  expect(onClose).not.toHaveBeenCalled()
})

test('other dialogs do not react to a drag', () => {
  const { onClose, card, body } = setup(false)
  overflow(card)
  expect(drag(body, [{ y: 5 }, { y: 200 }])).toBe(true)
  expect(onClose).not.toHaveBeenCalled()
})
