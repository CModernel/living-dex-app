import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import OptionCheckbox from './OptionCheckbox'

function setup() {
  const onChange = vi.fn()
  render(<OptionCheckbox label="Show future slots" hint="Also lists what your plan adds." checked={false} onChange={onChange} />)
  const hint = screen.getByText('Also lists what your plan adds.')
  return { onChange, hint, box: screen.getByRole('checkbox', { name: 'Show future slots' }), about: screen.getByRole('button', { name: 'About "Show future slots"' }) }
}

test('the "?" opens and closes the hint without touching the option (3.110)', () => {
  const { onChange, hint, box, about } = setup()
  expect(hint).not.toBeVisible()
  expect(box).toHaveAccessibleDescription('Also lists what your plan adds.')
  fireEvent.click(about)
  expect(hint).toBeVisible()
  expect(about).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(about)
  expect(hint).not.toBeVisible()
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.click(box)
  expect(onChange).toHaveBeenCalledTimes(1)
  expect(hint).not.toBeVisible()
})

test('a tap elsewhere or Escape closes the hint', () => {
  const { hint, about } = setup()
  fireEvent.click(about)
  fireEvent.pointerDown(hint)
  expect(hint).toBeVisible()
  fireEvent.pointerDown(document.body)
  expect(hint).not.toBeVisible()
  fireEvent.click(about)
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(hint).not.toBeVisible()
})
