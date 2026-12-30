import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import OwnedProgress from './OwnedProgress'

test('shows counts, percent and an accessible progressbar', () => {
  render(<OwnedProgress progress={{ owned: 5, total: 20, percent: 25 }} />)
  expect(screen.getByText('5 / 20 owned')).toBeInTheDocument()
  expect(screen.getByText('25%')).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: /owned progress/i })).toHaveAttribute('aria-valuenow', '25')
})

test('with the family counted it shows it apart: the main numbers stay the real ones (3.104)', () => {
  render(<OwnedProgress progress={{ owned: 5, total: 20, percent: 25, covered: 3, percentWithFamily: 40 }} />)
  expect(screen.getByText(/^5 \/ 20 owned/)).toHaveTextContent('5 / 20 owned · +3 via family')
  expect(screen.getByText(/^25%/)).toHaveTextContent('25% · 40% with family')
  const bar = screen.getByRole('progressbar', { name: /owned progress/i })
  expect(bar).toHaveAttribute('aria-valuenow', '25')
  expect(bar).toHaveAttribute('aria-valuetext', '25% owned, 40% with family')
  expect([...bar.children].map((el) => (el as HTMLElement).style.width)).toEqual(['25%', '15%'])
})

test('new numbers make a new row, so Safari paints all of it and not only the old width', () => {
  const { rerender } = render(<OwnedProgress progress={{ owned: 0, total: 604, percent: 0, covered: 1, percentWithFamily: 0 }} />)
  const before = screen.getByText(/^0 \/ 604 owned/)
  const bar = screen.getByRole('progressbar')
  rerender(<OwnedProgress progress={{ owned: 1, total: 1284, percent: 0, covered: 2, percentWithFamily: 0 }} />)
  expect(before).not.toBeInTheDocument()
  expect(screen.getByText(/^1 \/ 1284 owned/)).toHaveTextContent('1 / 1284 owned · +2 via family')
  expect(screen.getByRole('progressbar')).toBe(bar)
})
