import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { realDataset, slugsOf } from '../test/realPokemon'
import PokemonSheet, { type SheetFamily } from './PokemonSheet'

const alcremie = slugsOf('alcremie')
const dataset = realDataset(['ivysaur', 'venusaur', 'bulbasaur', 'milcery', ...alcremie])
const { pokemon } = dataset
const show = (family?: SheetFamily, owned = false) =>
  render(
    <PokemonSheet
      dataset={dataset}
      entry={pokemon.venusaur}
      owned={owned}
      options={[]}
      emptyMessage="No games"
      family={family}
      onToggleOwned={() => {}}
      onToggleGame={() => {}}
      onClearGames={() => {}}
      onClose={() => {}}
    />,
  )

test('each relative says whether it is owned, and a tap marks that one (3.104)', () => {
  const onToggle = vi.fn()
  show({
    via: 'Ivysaur',
    members: [
      { entry: pokemon.bulbasaur, owned: false, covered: true },
      { entry: pokemon.ivysaur, owned: true, covered: false },
    ],
    onToggle,
  })
  const family = screen.getByRole('region', { name: 'Family' })
  const bulbasaur = within(family).getByRole('button', { name: 'Mark Bulbasaur as owned' })
  expect(bulbasaur).toHaveAttribute('aria-pressed', 'false') // amber, but not owned
  expect(within(family).getByRole('button', { name: 'Mark Ivysaur as owned' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(family).getByText('✓ Counts via Ivysaur')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Mark as owned' })).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(bulbasaur)
  expect(onToggle.mock.calls).toEqual([['bulbasaur']])
})

test('without relatives, or with the family off, there is no Family section', () => {
  show({ members: [], onToggle: () => {} })
  expect(screen.queryByRole('region', { name: 'Family' })).not.toBeInTheDocument()
  expect(screen.queryByText(/Counts via/)).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Obtained from' })).toBeInTheDocument()
})

test('the longest family fits: all of Alcremie, in a list that scrolls on its own', () => {
  expect(alcremie.length).toBeGreaterThan(60)
  show({ members: alcremie.map((slug) => ({ entry: pokemon[slug], owned: false, covered: false })), onToggle: () => {} })
  const buttons = within(screen.getByRole('region', { name: 'Family' })).getAllByRole('button')
  expect(new Set(buttons.map((b) => b.getAttribute('aria-label'))).size).toBe(alcremie.length)
  expect(buttons[0].parentElement).toHaveClass('overflow-y-auto')
})
