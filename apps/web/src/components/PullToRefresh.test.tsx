import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import PullToRefresh from './PullToRefresh'

const setStandalone = (value: boolean | undefined) =>
  Object.defineProperty(navigator, 'standalone', { value, configurable: true })
const setScroll = (y: number) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
const at = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }] })

function drag(target: Element, dx: number, dy: number) {
  fireEvent.touchStart(target, at(100, 100))
  fireEvent.touchMove(target, at(100 + dx / 2, 100 + dy / 2))
  fireEvent.touchMove(target, at(100 + dx, 100 + dy))
}

function setup() {
  const onRefresh = vi.fn()
  render(
    <>
      <PullToRefresh onRefresh={onRefresh} />
      <p>Page</p>
      <div role="dialog">Panel</div>
    </>,
  )
  return onRefresh
}

beforeEach(() => {
  setStandalone(true)
  setScroll(0)
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'standalone')
  setScroll(0)
})

test('iOS home screen app: pulling far enough from the top and releasing refreshes', () => {
  const onRefresh = setup()
  drag(screen.getByText('Page'), 0, 150)
  expect(screen.getByRole('status')).toHaveTextContent('Release to refresh')
  expect(onRefresh).not.toHaveBeenCalled()
  fireEvent.touchEnd(screen.getByText('Page'))
  expect(onRefresh).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status')).toHaveTextContent('Refreshing…')
})

test('a short pull does nothing and hides the indicator', () => {
  const onRefresh = setup()
  drag(screen.getByText('Page'), 0, 60)
  expect(screen.getByRole('status')).toHaveTextContent('Pull to refresh')
  fireEvent.touchEnd(screen.getByText('Page'))
  expect(onRefresh).not.toHaveBeenCalled()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('ignored when the page is scrolled, the drag is sideways, or it starts in a dialog', () => {
  const onRefresh = setup()
  drag(screen.getByText('Page'), 200, 150)
  fireEvent.touchEnd(screen.getByText('Page'))
  drag(screen.getByText('Panel'), 0, 150)
  fireEvent.touchEnd(screen.getByText('Panel'))
  setScroll(40)
  drag(screen.getByText('Page'), 0, 150)
  fireEvent.touchEnd(screen.getByText('Page'))
  expect(onRefresh).not.toHaveBeenCalled()
})

test('off everywhere else: the browser already has its own pull to refresh', () => {
  setStandalone(undefined)
  const onRefresh = setup()
  drag(screen.getByText('Page'), 0, 150)
  fireEvent.touchEnd(screen.getByText('Page'))
  expect(onRefresh).not.toHaveBeenCalled()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
