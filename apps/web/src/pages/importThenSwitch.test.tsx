import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearDatasetCache, DEFAULT_LIST_FILTER, DEFAULT_USER_STATE, serializeExport, type PokemonDataset, type PokemonList } from '@living-dex/business-logic'
import { UserStateProvider } from '../state/UserStateContext'
import ListsPage from './ListsPage'
import SettingsPage from './SettingsPage'

const originalFetch = global.fetch
const dataset = {
  count: 4,
  sprite: { baseUrl: '', variants: {} },
  pokemon: Object.fromEntries(
    ['a', 'b', 'c', 'd'].map((slug, i) => [
      slug,
      { slug, csvKeyword: slug, name: slug, species: slug, dex: `000${i + 1}`, sortIndex: i, generation: 1,
        evolutionStage: 'final', isAlternateForm: false, isGenderVariant: false, isRegionalForm: false },
    ]),
  ),
} as unknown as PokemonDataset

beforeEach(() => {
  clearDatasetCache()
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => dataset }) as Response)
  window.localStorage.clear()
})
afterEach(() => {
  global.fetch = originalFetch
  clearDatasetCache()
  window.localStorage.clear()
})

const imported: PokemonList = {
  id: 'from-file',
  name: 'Backup',
  createdAt: '2026-01-01T00:00:00.000Z',
  dataVersion: 'v1',
  variant: 'normal',
  filter: DEFAULT_LIST_FILTER,
  ownedIds: ['a', 'b', 'c'],
}

// Integration across two pages sharing one provider: Settings import feeds the Lists page.
test('an imported collection shows up in Lists with its owned count and can be made active', async () => {
  render(
    <UserStateProvider>
      <SettingsPage />
      <MemoryRouter>
        <ListsPage />
      </MemoryRouter>
    </UserStateProvider>,
  )

  const file = new File([serializeExport({ ...DEFAULT_USER_STATE, lists: { 'from-file': imported } })], 'b.json')
  fireEvent.change(screen.getByLabelText(/import file/i), { target: { files: [file] } })

  expect(await screen.findByText('Backup')).toBeInTheDocument()
  expect(await screen.findByText('3 / 4')).toBeInTheDocument()

  fireEvent.click(screen.getByText('Backup'))
  await waitFor(() => {
    const stored = JSON.parse(window.localStorage.getItem('living-dex:user-state') ?? '{}')
    expect(stored.lists[stored.activeListId].name).toBe('Backup')
  })
})
