import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Dialog from '../components/Dialog'

function setup() {
  render(
    <Dialog label="Sheet" onClose={() => {}}>
      <p>Body</p>
      <div data-testid="list" style={{ overflowY: 'auto' }}>
        <p>Item</p>
      </div>
    </Dialog>,
  )
  const card = screen.getByRole('dialog')
  return { card, backdrop: card.parentElement!, body: screen.getByText('Body'), list: screen.getByTestId('list'), item: screen.getByText('Item') }
}
/** Whether the browser was left to scroll. */
function swipe(el: Element, fingers = 1) {
  const e = new Event('touchmove', { bubbles: true, cancelable: true })
  Object.defineProperty(e, 'touches', { value: Array.from({ length: fingers }, () => ({ clientX: 0, clientY: 9 })) })
  return fireEvent(el, e)
}
const overflow = (el: Element) => Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 900 })

test('a finger on the backdrop, or on a dialog that fits, never scrolls the page behind (3.100)', () => {
  const { backdrop, body } = setup()
  expect(swipe(backdrop)).toBe(false)
  expect(swipe(body)).toBe(false)
  expect(swipe(backdrop, 2)).toBe(true) // pinch zoom
})

test('an area that scrolls inside the dialog still does', () => {
  const { body, item, list } = setup()
  overflow(list)
  expect(swipe(item)).toBe(true)
  expect(swipe(body)).toBe(false)
})
