import { EMPTY_OWNED_FILTER, type OwnedFilter } from '@living-dex/business-logic'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import OwnedFilterMenu, { OwnedFilterNote } from './OwnedFilterMenu'

const onChange = vi.fn()
function Menu({ initial = EMPTY_OWNED_FILTER, tagged = ['yellow', 'gold'] }: { initial?: OwnedFilter; tagged?: string[] }) {
  const [filter, setFilter] = useState(initial)
  return <OwnedFilterMenu open filter={filter} tagged={tagged} onChange={(next) => (onChange(next), setFilter(next))} />
}
const box = (name: string) => screen.getByRole('checkbox', { name })
const ownedOnly = () => box('Show only what I own')

test('offers the games tagged in the list, and picking one means owned', () => {
  render(<Menu />)
  expect(screen.getAllByRole('checkbox')).toHaveLength(3)
  expect(ownedOnly()).not.toBeChecked()
  fireEvent.click(box('Yellow'))
  expect(onChange).toHaveBeenLastCalledWith({ ownedOnly: false, games: ['yellow'], match: 'any' })
  expect(ownedOnly()).toBeChecked()
  fireEvent.click(box('Yellow'))
  expect(ownedOnly()).not.toBeChecked()
})

test('unticking "only what I own" also takes the games away', () => {
  render(<Menu initial={{ ownedOnly: true, games: ['yellow', 'gold'], match: 'all' }} />)
  fireEvent.click(ownedOnly())
  expect(onChange).toHaveBeenLastCalledWith(EMPTY_OWNED_FILTER)
  expect(box('Gold')).not.toBeChecked()
})

test('any or all is asked only with several games; any is the start', () => {
  render(<Menu />)
  fireEvent.click(box('Yellow'))
  expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  fireEvent.click(box('Gold'))
  expect(screen.getByRole('radio', { name: 'Any of these games' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'All of these games' }))
  expect(onChange).toHaveBeenLastCalledWith({ ownedOnly: false, games: ['yellow', 'gold'], match: 'all' })
})

test('a picked game can be unticked even when no Pokémon has it any more', () => {
  render(<Menu initial={{ ...EMPTY_OWNED_FILTER, games: ['red'] }} tagged={[]} />)
  fireEvent.click(box('Red'))
  expect(onChange).toHaveBeenLastCalledWith(EMPTY_OWNED_FILTER)
  expect(screen.getByText(/Tag the games your Pokémon came from/)).toBeInTheDocument()
})

test('the note says in words what is shown', () => {
  const onClear = vi.fn()
  const note = (filter: Partial<OwnedFilter>, hidden = 0) => (
    <OwnedFilterNote filter={{ ...EMPTY_OWNED_FILTER, ...filter }} shown={12} hidden={hidden} onClear={onClear} />
  )
  const { rerender } = render(note({ ownedOnly: true }))
  const text = () => screen.getByRole('status').querySelector('span')!.textContent
  expect(text()).toBe('12 owned')
  rerender(note({ games: ['yellow'] }, 3))
  expect(text()).toBe('12 obtained in Yellow · 3 more outside this tier or hidden by your filters')
  rerender(note({ games: ['yellow', 'red'] }))
  expect(text()).toBe('12 obtained in Red or Yellow')
  rerender(note({ games: ['yellow', 'red'], match: 'all' }))
  expect(text()).toBe('12 obtained in Red and Yellow')
  rerender(note({ games: ['yellow', 'red', 'gold', 'x'] }))
  expect(text()).toBe('12 obtained in any of 4 games')
  rerender(note({ games: ['yellow', 'red', 'gold', 'x'], match: 'all' }))
  expect(text()).toBe('12 obtained in all 4 games')
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
  expect(onClear).toHaveBeenCalledOnce()
})
