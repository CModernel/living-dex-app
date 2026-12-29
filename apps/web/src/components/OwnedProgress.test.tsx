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
