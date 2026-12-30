import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearDatasetCache, type PokemonDataset } from '@living-dex/business-logic'
import { UserStateProvider } from '../state/UserStateContext'
import { seedState, testList } from '../test/seed'
import ListsPage from './ListsPage'

let originalFetch: typeof fetch

// Two plain entries (no gender variants): every Living tier is the same set, so the wizard has no
// step 2 for Living Form and creates the list straight away.
const dataset = {
  count: 2,
  sprite: { baseUrl: '', variants: {} },
  pokemon: Object.fromEntries(
    ['bulbasaur', 'venusaur'].map((slug, i) => [
      slug,
      { slug, csvKeyword: slug, name: slug, species: slug, dex: `000${i + 1}`, sortIndex: i, generation: 1,
        evolutionStage: i ? 'final' : 'pre', isAlternateForm: false, isGenderVariant: false, isRegionalForm: false, sprites: { id: String(i), hasFemale: false, hasShinyFemale: false } },
    ]),
  ),
} as unknown as PokemonDataset

beforeEach(() => {
  originalFetch = global.fetch
  clearDatasetCache()
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => dataset }) as Response)
  window.localStorage.clear()
})

afterEach(() => {
  global.fetch = originalFetch
  clearDatasetCache()
  window.localStorage.clear()
})

function renderListsPage(at = '/lists') {
  return render(
    <UserStateProvider>
      <MemoryRouter initialEntries={[at]}>
        <ListsPage />
      </MemoryRouter>
    </UserStateProvider>,
  )
}

// Lists are seeded (3.19: creating one goes through the start wizard, covered by its own test below).
// The last seeded list is the active one, as if it had just been created.
function seedLists(...names: string[]) {
  const lists = names.map((name, i) => testList(`id-${i}`, name, { createdAt: `2026-01-0${i + 1}T00:00:00.000Z` }))
  seedState(lists, { activeListId: lists.at(-1)?.id ?? null })
}

// The name is also in the big card of its goal.
const listButton = (name: string) => screen.getByRole('button', { name })

test('shows an empty-state prompt when there are no lists yet', () => {
  renderListsPage()

  expect(screen.getByText(/don't have any lists yet/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /create new list/i })).toBeInTheDocument()
})

test('the create dialog is closed until the "+" button is clicked', () => {
  renderListsPage()

  expect(screen.queryByRole('dialog', { name: 'Create new list' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /create new list/i }))
  expect(screen.getByRole('dialog', { name: 'Create new list' })).toBeInTheDocument()
})

test('"+" opens the tier picker; tapping a tier creates the list, marks it active and closes the dialog', async () => {
  renderListsPage()

  fireEvent.click(screen.getByRole('button', { name: /create new list/i }))
  // The goals behind the dialog has a button with the same name.
  const tile = await within(screen.getByRole('dialog')).findByRole('button', { name: '#1 Final Form' })
  await waitFor(() => expect(tile).toBeEnabled())
  fireEvent.click(tile)

  await waitFor(() => expect(listButton('My Living Dex')).toBeInTheDocument())
  expect(listButton('My Living Dex')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('clicking a different list switches which one is marked active', async () => {
  seedLists('First', 'Second')
  renderListsPage()
  await waitFor(() => expect(listButton('Second')).toBeInTheDocument())

  // Second is active right after creation; First is not.
  await waitFor(() => expect(listButton('Second')).toHaveAttribute('aria-pressed', 'true'))
  expect(listButton('First')).toHaveAttribute('aria-pressed', 'false')

  fireEvent.click(listButton('First'))

  await waitFor(() => expect(listButton('First')).toHaveAttribute('aria-pressed', 'true'))
  expect(listButton('Second')).toHaveAttribute('aria-pressed', 'false')
})

test('deleting a list removes it after confirming in the dialog', async () => {
  seedLists('Shinies')
  renderListsPage()
  await waitFor(() => expect(listButton('Shinies')).toBeInTheDocument())

  fireEvent.click(await screen.findByRole('button', { name: /actions for shinies/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /delete shinies/i }))

  const dialog = screen.getByRole('dialog', { name: /delete "shinies"\?/i })
  expect(dialog).toHaveTextContent("can't be undone")
  fireEvent.click(screen.getByRole('button', { name: 'Delete list' }))
  await waitFor(() => expect(screen.queryByText('Shinies')).not.toBeInTheDocument())
  expect(screen.getByText(/don't have any lists yet/i)).toBeInTheDocument()
})

test('cancelling the delete dialog keeps the list', async () => {
  seedLists('Shinies')
  renderListsPage()
  await waitFor(() => expect(listButton('Shinies')).toBeInTheDocument())

  fireEvent.click(await screen.findByRole('button', { name: /actions for shinies/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /delete shinies/i }))

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(listButton('Shinies')).toBeInTheDocument()
})

test('clicking delete does not also switch the active list via the row handler', async () => {
  seedLists('First', 'Second')
  renderListsPage()
  await waitFor(() => expect(listButton('Second')).toHaveAttribute('aria-pressed', 'true'))

  // Clicking First's delete button (declined) must not switch active to First via bubbling.
  fireEvent.click(await screen.findByRole('button', { name: /actions for first/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /delete first/i }))
  expect(listButton('Second')).toHaveAttribute('aria-pressed', 'true')
  expect(listButton('First')).toHaveAttribute('aria-pressed', 'false')
})

test('edit dialog renames the list and sets an icon', async () => {
  seedLists('Dex')
  renderListsPage()
  await screen.findByRole('button', { name: 'Dex' })

  fireEvent.click(await screen.findByRole('button', { name: /actions for dex/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /edit dex/i }))
  fireEvent.change(screen.getByLabelText(/^list name$/i), { target: { value: 'Base Dex' } })
  fireEvent.click(screen.getByRole('button', { name: 'Icon ⭐' }))
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

  expect(await screen.findByRole('button', { name: 'Base Dex' })).toBeInTheDocument()
  expect(screen.getByText('⭐')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('clone asks for a name (prefilled "(copy)") and creates the copy', async () => {
  seedLists('Dex')
  renderListsPage()
  await screen.findByRole('button', { name: 'Dex' })

  fireEvent.click(await screen.findByRole('button', { name: /actions for dex/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /clone dex/i }))
  const input = screen.getByLabelText(/name for the copy/i)
  expect(input).toHaveValue('Dex (copy)')
  fireEvent.change(input, { target: { value: 'Dex backup' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create copy' }))
  expect(await screen.findByRole('button', { name: 'Dex backup' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('cancelling the clone dialog creates nothing', async () => {
  seedLists('Dex')
  renderListsPage()
  await screen.findByRole('button', { name: 'Dex' })
  fireEvent.click(await screen.findByRole('button', { name: /actions for dex/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /clone dex/i }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByText('Dex (copy)')).not.toBeInTheDocument()
})

test('cancelling the edit dialog keeps the list unchanged', async () => {
  seedLists('Dex')
  renderListsPage()
  await screen.findByRole('button', { name: 'Dex' })

  fireEvent.click(await screen.findByRole('button', { name: /actions for dex/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /edit dex/i }))
  fireEvent.change(screen.getByLabelText(/^list name$/i), { target: { value: 'Changed' } })
  fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(listButton('Dex')).toBeInTheDocument()
  expect(screen.queryByText('Changed')).not.toBeInTheDocument()
})

test('the Plan choices in the edit dialog are the tier itself and bigger tiers that contain it, never smaller (3.19b)', async () => {
  seedState([testList('x', 'Dex', { tier: 'living-lite', layoutTier: 'living-lite' })])
  renderListsPage()
  fireEvent.click(await screen.findByRole('button', { name: /actions for dex/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /edit dex/i }))
  const select = screen.getByLabelText(/^plan/i)
  await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(1))
  expect(Array.from(select.querySelectorAll('option')).map((o) => o.textContent)).toEqual(['#3 Living Lite'])
})

test('a list whose goal is its own tier has one bar, counting only what the tier asks for (3.111, 3.113)', async () => {
  // Bulbasaur is owned but Final Form doesn't ask for it.
  seedState([testList('a', 'Finals', { tier: 'final-form', ownedIds: ['bulbasaur', 'venusaur'] }), testList('bb', 'All', { tier: 'living-lite' })])
  renderListsPage()
  const row = (await screen.findByRole('button', { name: 'Finals' })).closest('li')!
  await waitFor(() => expect(row).toHaveTextContent('#1 Final Form1 / 1'))
  expect(screen.getByRole('progressbar', { name: 'Finals progress' })).toHaveAttribute('aria-valuenow', '100')
  expect(within(row).getAllByRole('progressbar')).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'All' }).closest('li')).toHaveTextContent('#3 Living Lite0 / 2')
  expect(screen.getByRole('progressbar', { name: 'All progress' })).toHaveAttribute('aria-valuenow', '0')
})

test('a list planned for more says tier → goal, with the progress of each (3.113)', async () => {
  seedState([testList('a', 'Dex', { tier: 'final-form', layoutTier: 'living-lite', ownedIds: ['venusaur'] })])
  renderListsPage()
  const row = (await screen.findByRole('button', { name: 'Dex' })).closest('li')!
  await waitFor(() => expect(row).toHaveTextContent(/#1 Final Form→growing to.*#3 Living LiteNow1 \/ 1Goal1 \/ 2/))
  expect(screen.getByRole('progressbar', { name: 'Dex progress' })).toHaveAttribute('aria-valuenow', '100')
  expect(screen.getByRole('progressbar', { name: 'Dex goal progress' })).toHaveAttribute('aria-valuenow', '50')
})

test("picking a list puts its final goal in big, and so does changing its plan (3.113)", async () => {
  seedState([testList('a', 'Finals', { tier: 'final-form', layoutTier: 'final-form' }), testList('bb', 'All', { tier: 'final-form', layoutTier: 'living-lite' })])
  renderListsPage()
  await waitFor(() => expect(screen.getByRole('article')).toHaveAccessibleName('#1 Final Form'))
  expect(screen.getByRole('button', { name: 'Finals' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'All' }))
  expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('article')).toHaveAccessibleName('#3 Living Lite')
  // Comparing changes nothing in the list.
  fireEvent.click(screen.getByRole('button', { name: '#5 Living Form Full' }))
  expect(screen.getByRole('article')).toHaveAccessibleName('#5 Living Form Full')
  expect(screen.getByRole('button', { name: 'All' }).closest('li')).toHaveTextContent('#3 Living Lite')

  fireEvent.click(screen.getByRole('button', { name: /actions for all/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /edit all/i }))
  fireEvent.change(screen.getByLabelText(/^plan/i), { target: { value: 'living-form' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('article')).toHaveAccessibleName('#4 Living Form')
})

test("a link to #goals scrolls there, and the dialog's own link closes it (3.111)", async () => {
  const scrolled = vi.fn()
  Element.prototype.scrollIntoView = scrolled
  try {
    seedLists('Dex')
    renderListsPage()
    await screen.findByRole('button', { name: 'Dex' })
    expect(scrolled).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /create new list/i }))
    fireEvent.click(screen.getByRole('link', { name: "What's the difference?" }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(scrolled).toHaveBeenCalledTimes(1)
    expect(scrolled.mock.contexts[0]).toBe(document.getElementById('goals'))
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})

test('says so when the data cannot be loaded (3.111)', async () => {
  global.fetch = vi.fn(async () => ({ ok: false, status: 500 }) as Response)
  renderListsPage()
  expect(await screen.findByText(/failed to load dataset/i)).toBeInTheDocument()
})
