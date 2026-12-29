import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import GameTable from './GameTable'

const options = [
  { id: 'gold', name: 'Gold', checked: false },
  { id: 'red', name: 'Red', note: 'conditional', checked: true },
  { id: 'go', name: 'Pokémon GO', checked: false },
]

test('one row per generation in order, with full names and the real checkbox state (3.99)', () => {
  render(<GameTable options={options} onToggle={() => {}} />)
  expect(screen.getAllByRole('group').map((row) => row.getAttribute('aria-label'))).toEqual(['Gen 1', 'Gen 2', 'Mobile'])
  const gen1 = within(screen.getByRole('group', { name: 'Gen 1' }))
  expect(gen1.getByText('Red')).toBeInTheDocument()
  expect(gen1.getByRole('checkbox', { name: 'Red (conditional)' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Gold' })).not.toBeChecked()
})

test('clicking a name toggles that game', () => {
  const onToggle = vi.fn()
  render(<GameTable options={options} onToggle={onToggle} />)
  fireEvent.click(screen.getByText('Gold'))
  expect(onToggle).toHaveBeenCalledWith('gold')
})

test('event-only games go last in their own row and can be ticked (3.96)', () => {
  const onToggle = vi.fn()
  const event = { id: 'yellow', name: 'Yellow', note: 'event only', eventOnly: true, checked: false }
  render(<GameTable options={[event, ...options]} onToggle={onToggle} />)
  const row = screen.getAllByRole('group').at(-1)!
  expect(row).toHaveAccessibleName('Event only')
  fireEvent.click(within(row).getByRole('checkbox', { name: 'Yellow (event only)' }))
  expect(onToggle).toHaveBeenCalledWith('yellow')
})
