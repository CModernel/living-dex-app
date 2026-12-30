import { clearDatasetCache, type PokemonDataset } from '@living-dex/business-logic'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { UserStateProvider } from '../state/UserStateContext'
import { seedState, testList } from '../test/seed'
import HomePage from './HomePage'

// 3.116: the "Owned" filter on Home. Mew is not in the tier below (Final Form): it can be owned, but only its plan shows it.
const names = ['Abra', 'Beedrill', 'Clefable', 'Dodrio', 'Mew']
const dataset = {
  count: names.length,
  sprite: { baseUrl: '', variants: {} },
  pokemon: Object.fromEntries(
    names.map((name, i) => {
      const slug = name.toLowerCase()
      return [
        slug,
        { slug, csvKeyword: slug, name, species: name, dex: `000${i + 1}`, sortIndex: i, generation: 1, types: ['normal'], region: null,
          evolutionStage: name === 'Mew' ? 'pre' : 'final', isAlternateForm: false, isGenderVariant: false, isRegionalForm: false,
          sprites: { id: String(i), hasFemale: false, hasShinyFemale: false } },
      ]
    }),
  ),
} as unknown as PokemonDataset

const list = (viewMode: 'table' | 'grid' = 'table') =>
  testList('a', 'Dex', {
    tier: 'final-form',
    layoutTier: 'living-form',
    settings: { viewMode },
    ownedIds: ['abra', 'beedrill', 'clefable', 'mew'],
    ownedGames: { abra: ['yellow'], beedrill: ['yellow', 'gold'], mew: ['yellow'] },
  })

let originalFetch: typeof fetch
beforeEach(() => {
  originalFetch = global.fetch
  clearDatasetCache()
  window.localStorage.clear()
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => dataset }) as Response)
})
afterEach(() => {
  global.fetch = originalFetch
  clearDatasetCache()
  window.localStorage.clear()
})

async function open(...lists: Parameters<typeof seedState>[0]) {
  seedState(lists, { activeListId: 'a' })
  render(
    <UserStateProvider>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </UserStateProvider>,
  )
  await screen.findByRole('checkbox', { name: 'Show only what I own' })
}
const tick = (name: string) => fireEvent.click(within(screen.getByText('Owned', { selector: 'summary' }).closest('details')!).getByRole('checkbox', { name }))
const rows = () => names.filter((name) => within(screen.getByRole('table')).queryByText(name))
const note = () => screen.queryByRole('status')?.textContent

test('the table shows only the ones obtained in the picked games; the progress does not move', async () => {
  await open(list())
  expect(rows()).toEqual(['Abra', 'Beedrill', 'Clefable', 'Dodrio'])
  expect(note()).toBeUndefined()

  tick('Show only what I own')
  expect(rows()).toEqual(['Abra', 'Beedrill', 'Clefable'])
  tick('Yellow')
  expect(rows()).toEqual(['Abra', 'Beedrill'])
  expect(note()).toContain('2 obtained in Yellow · 1 more outside this tier or hidden by your filters')
  tick('Gold')
  expect(rows()).toEqual(['Abra', 'Beedrill'])
  fireEvent.click(screen.getByRole('radio', { name: 'All of these games' }))
  expect(rows()).toEqual(['Beedrill'])
  expect(note()).toContain('1 obtained in Yellow and Gold')
  expect(screen.getByText('3 / 4 owned')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
  expect(rows()).toEqual(['Abra', 'Beedrill', 'Clefable', 'Dodrio'])
  expect(note()).toBeUndefined()
})

test('it adds up with the search and with the future slots', async () => {
  await open(list())
  tick('Yellow')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show future slots' }))
  expect(rows()).toEqual(['Abra', 'Beedrill', 'Mew'])
  expect(note()).toMatch(/^3 obtained in Yellow(?! ·)/)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bee' } })
  expect(rows()).toEqual(['Beedrill'])
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'clef' } }) // owned, not from Yellow
  expect(rows()).toEqual([])
  expect(screen.getByText(/Outside this tier or hidden by your filters:/)).toBeInTheDocument()
})

test('the boxes keep their places: the others are dimmed, also with a search', async () => {
  await open(list('grid'))
  const dimmed = () =>
    names.filter((name) => screen.getByRole('button', { name: new RegExp(`^Mark ${name} as owned`) }).parentElement!.classList.contains('opacity-25'))
  await screen.findByRole('region', { name: 'Box 1' })
  expect(dimmed()).toEqual([])
  tick('Yellow')
  expect(dimmed()).toEqual(['Clefable', 'Dodrio'])
  expect(note()).toMatch(/^3 obtained in Yellow(?! ·)/) // Mew has its slot in the plan's boxes
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'e' } })
  expect(dimmed()).toEqual(['Abra', 'Clefable', 'Dodrio'])
})

test('it belongs to the list it was set in, and nothing of it is saved', async () => {
  await open(list(), testList('bb', 'Other', { tier: 'final-form', layoutTier: 'final-form', ownedIds: ['dodrio'], ownedGames: { dodrio: ['red'] } }))
  tick('Yellow')
  fireEvent.click(screen.getByText('Other'))
  expect(rows()).toEqual(['Abra', 'Beedrill', 'Clefable', 'Dodrio'])
  expect(note()).toBeUndefined()
  tick('Red') // only the games of this list are offered
  expect(rows()).toEqual(['Dodrio'])
  expect(window.localStorage.getItem('living-dex:user-state')).not.toContain('ownedOnly')
})
