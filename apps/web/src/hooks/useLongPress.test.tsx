import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LONG_PRESS_MS, useLongPress } from './useLongPress'

const realMatchMedia = window.matchMedia
const setTouchscreen = (value: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: value && query === '(any-pointer: coarse)' })) as typeof window.matchMedia
}
const down = (el: Element, init = {}) =>
  fireEvent.pointerDown(el, { pointerId: 1, isPrimary: true, button: 0, clientX: 50, clientY: 50, ...init })
const wait = (ms = LONG_PRESS_MS) => act(() => void vi.advanceTimersByTime(ms))

function setup() {
  const onLongPress = vi.fn()
  const onClick = vi.fn()
  function Page() {
    useLongPress(onLongPress)
    return (
      <div onClick={onClick}>
        <button data-press-slug="arceus">Arceus</button>
        <p>Elsewhere</p>
      </div>
    )
  }
  render(<Page />)
  return { onLongPress, onClick, tile: screen.getByText('Arceus') }
}

beforeEach(() => {
  vi.useFakeTimers()
  setTouchscreen(true)
})
afterEach(() => {
  vi.useRealTimers()
  window.matchMedia = realMatchMedia
})

test.each(['touch', 'pen', 'mouse'])('touchscreen device: holding with a %s fires, and the release does not click', (pointerType) => {
  const { onLongPress, onClick, tile } = setup()
  down(tile, { pointerType })
  wait(LONG_PRESS_MS - 1)
  expect(onLongPress).not.toHaveBeenCalled()
  wait(1)
  expect(onLongPress).toHaveBeenCalledExactlyOnceWith('arceus')
  fireEvent.pointerUp(tile, { pointerId: 1 })
  fireEvent.click(tile, { detail: 1 })
  expect(onClick).not.toHaveBeenCalled()
  // The next tap is a normal one.
  down(tile, { pointerType })
  fireEvent.pointerUp(tile, { pointerId: 1 })
  fireEvent.click(tile, { detail: 1 })
  expect(onClick).toHaveBeenCalledTimes(1)
})

test('no touchscreen: holding does nothing and the click goes through', () => {
  setTouchscreen(false)
  const { onLongPress, onClick, tile } = setup()
  down(tile, { pointerType: 'mouse' })
  wait()
  fireEvent.pointerUp(tile, { pointerId: 1 })
  fireEvent.click(tile, { detail: 1 })
  expect(onLongPress).not.toHaveBeenCalled()
  expect(onClick).toHaveBeenCalledTimes(1)
})

test('a short tap, a drag, a scroll, a right click or a press elsewhere never fires', () => {
  const { onLongPress, tile } = setup()
  down(tile)
  fireEvent.pointerUp(tile, { pointerId: 1 })
  wait()
  down(tile)
  fireEvent.pointerMove(tile, { pointerId: 1, clientX: 50, clientY: 70 })
  wait()
  down(tile)
  fireEvent.pointerCancel(tile, { pointerId: 1 })
  wait()
  down(tile, { button: 2 })
  wait()
  down(screen.getByText('Elsewhere'))
  wait()
  expect(onLongPress).not.toHaveBeenCalled()
})

test('a trembling finger still counts, and the browser menu is blocked only during a press', () => {
  const { onLongPress, tile } = setup()
  expect(fireEvent.contextMenu(tile)).toBe(true)
  down(tile)
  fireEvent.pointerMove(tile, { pointerId: 1, clientX: 54, clientY: 53 })
  expect(fireEvent.contextMenu(tile)).toBe(false)
  wait()
  expect(onLongPress).toHaveBeenCalledTimes(1)
})

test.each([true, false])('right click opens it on grid tiles only (3.95), touchscreen: %s', (touchscreen) => {
  setTouchscreen(touchscreen)
  const { onLongPress, onClick, tile } = setup()
  down(tile, { button: 2, pointerType: 'mouse' })
  expect(fireEvent.contextMenu(tile)).toBe(true) // a table row keeps the browser menu
  expect(onLongPress).not.toHaveBeenCalled()
  tile.setAttribute('data-press-menu', '')
  down(tile, { button: 2, pointerType: 'mouse' })
  expect(fireEvent.contextMenu(tile)).toBe(false)
  expect(onLongPress).toHaveBeenCalledExactlyOnceWith('arceus')
  expect(onClick).not.toHaveBeenCalled()
})

test('grid tile: the menu event Android sends during a hold does not open it twice', () => {
  const { onLongPress, tile } = setup()
  tile.setAttribute('data-press-menu', '')
  down(tile, { pointerType: 'touch' })
  fireEvent.contextMenu(tile)
  wait()
  fireEvent.contextMenu(tile)
  expect(onLongPress).toHaveBeenCalledTimes(1)
})
