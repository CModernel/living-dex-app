import { clearDatasetCache, parseImport, serializeExport, type ListSettings, type PokemonDataset, type PokemonList } from '@living-dex/business-logic'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { realDataset, slugsOf } from '../test/realPokemon'
import { seedState, STORAGE_KEY, testList } from '../test/seed'
import { UserStateProvider } from '../state/UserStateContext'
import DashboardPage from './DashboardPage'
import HomePage from './HomePage'

// 3.104 "Count evolution family" on screen, with real Pokémon (the rules themselves are tested in business-logic and
// in the organizer). Final Form unless a test says otherwise.
const PLANTS = ['bulbasaur', 'ivysaur', 'venusaur', 'venusaur-f']
const SAMPLE = [...PLANTS, 'charmander', 'charmeleon', 'charizard', 'pichu', 'pikachu', 'raichu', 'raichu-alola']

const originalFetch = global.fetch
beforeEach(() => {
  clearDatasetCache()
  window.localStorage.clear()
})
afterEach(() => {
  global.fetch = originalFetch
  clearDatasetCache()
  window.localStorage.clear()
})

const page = (children: React.ReactNode) =>
  render(
    <UserStateProvider>
      <MemoryRouter>{children}</MemoryRouter>
    </UserStateProvider>,
  )
const serve = (data: PokemonDataset) => void (global.fetch = vi.fn(async () => ({ ok: true, json: async () => data }) as Response))
const familyList = (id: string, name: string, extra: Partial<PokemonList> = {}) =>
  testList(id, name, { tier: 'final-form', layoutTier: 'final-form', ...extra, settings: { countFamily: true, ...extra.settings } })
async function open(extra: Partial<PokemonList> = {}, slugs: readonly string[] = SAMPLE) {
  seedState([familyList('seed', 'My Living Dex', extra)])
  serve(realDataset(slugs))
  page(<HomePage />)
  await screen.findByRole('checkbox', { name: 'Count evolution family' })
}
const grid: ListSettings = { viewMode: 'grid' }
const stored = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)
const progressText = () => screen.getByText(/^\d+ \/ \d+ owned/).textContent
const tick = (name: string) => screen.queryByRole('checkbox', { name: `Mark ${name} as owned` })
const rowOf = (name: string) => tick(name)!.closest('tr')!
const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^Mark ${name.replace(/[()]/g, '\\$&')} as owned`) })
const familyBox = () => screen.getByRole('checkbox', { name: 'Count evolution family' })
const setFilter = (name: RegExp) => {
  if (!screen.queryByRole('checkbox', { name })) fireEvent.click(screen.getByText('Filters'))
  fireEvent.click(screen.getByRole('checkbox', { name }))
}

// --- Table --------------------------------------------------------------------------------------------------------------

test('only what can really be got is marked: Pichu gives Raichu, never the Alolan one', async () => {
  await open({ ownedIds: ['pichu'] })
  expect(within(rowOf('Raichu (Original)')).getByText('via Pichu')).toBeInTheDocument()
  expect(within(rowOf('Raichu (Alolan)')).queryByText(/^via /)).not.toBeInTheDocument()
  expect(progressText()).toBe('0 / 4 owned · +1 via family')
})

test('a cap Pikachu, and the Eternal Flower, stay out of the family', async () => {
  await open({ ownedIds: ['pikachu-alola-cap', 'floette-red'] }, [...SAMPLE, 'pikachu-alola-cap', ...slugsOf('flabebe'), ...slugsOf('floette'), ...slugsOf('florges')])
  expect(screen.getByRole('checkbox', { name: /Mark Floette \(.*Eternal.*\) as owned/ }).closest('tr')).not.toHaveTextContent('via')
  expect(rowOf('Raichu (Original)')).not.toHaveTextContent('via')
  // Florges is the only one Floette gives.
  expect(progressText()).toMatch(/· \+1 via family$/)
})

test('one Cosmog counts for one of its evolutions, two specimens for two', async () => {
  await open({ ownedIds: ['cosmog'] }, slugsOf('cosmog').concat('cosmoem', 'solgaleo', 'lunala'))
  expect(screen.getAllByText('via Cosmog')).toHaveLength(1)
  fireEvent.click(tick('Cosmoem')!)
  await waitFor(() => expect(progressText()).toBe('0 / 2 owned · +2 via family'))
})

test('filters hide relatives but never change what they give', async () => {
  await open({ ownedIds: ['ivysaur', 'venusaur-f'] })
  expect(within(rowOf('Venusaur')).getByText(/^via Venusaur/)).toBeInTheDocument()
  expect(tick('Venusaur ♀')).toBeChecked()
  setFilter(/hide gender variants/i)
  await waitFor(() => expect(tick('Venusaur ♀')).toBeNull())
  expect(within(rowOf('Venusaur')).getByText(/^via Venusaur/)).toBeInTheDocument()
  setFilter(/final stage only/i)
  await waitFor(() => expect(tick('Ivysaur')).toBeNull())
  expect(within(rowOf('Venusaur')).getByText(/^via Venusaur/)).toBeInTheDocument()
  expect(progressText()).toBe('0 / 4 owned · +1 via family')
})

test('a covered Pokémon hidden by a filter leaves the progress too', async () => {
  const data = realDataset(SAMPLE)
  for (const [slug, entry] of Object.entries(data.pokemon)) entry.games = slug === 'venusaur' ? {} : { red: 'obtainable' }
  seedState([familyList('seed', 'My Living Dex', { ownedIds: ['ivysaur'] })])
  serve(data)
  page(<HomePage />)
  await screen.findByText('via Ivysaur')
  setFilter(/inaccessible|not obtainable|unobtainable/i)
  await waitFor(() => expect(tick('Venusaur')).toBeNull())
  expect(progressText()).toBe('0 / 3 owned · +0 via family')
})

test('search finds the relatives and leaves the progress alone', async () => {
  await open({ ownedIds: ['ivysaur'] })
  const before = progressText()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ivysaur' } })
  await waitFor(() => expect(tick('Venusaur')).toBeNull())
  expect(tick('Ivysaur')).toBeChecked()
  expect(progressText()).toBe(before)
})

test('sorting keeps every tick with its own Pokémon', async () => {
  await open({ ownedIds: ['ivysaur', 'charizard'] })
  const header = screen.getByRole('columnheader', { name: /^⠿Name/ })
  for (const order of ['ascending', 'descending']) {
    fireEvent.pointerDown(header, { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerUp(document, { clientX: 10, clientY: 10 })
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', order))
  }
  expect(within(rowOf('Venusaur')).getByText('via Ivysaur')).toBeInTheDocument()
  expect(tick('Venusaur')).not.toBeChecked()
  expect(tick('Charizard')).toBeChecked()
  expect(screen.getAllByText(/^via /)).toHaveLength(1)
})

test('it counts before the boxes are planned', async () => {
  await open({ ownedIds: ['ivysaur'], layoutTier: undefined })
  expect(screen.getByRole('region', { name: 'Plan your boxes' })).toBeInTheDocument()
  expect(within(rowOf('Venusaur')).getByText('via Ivysaur')).toBeInTheDocument()
})

test('with future slots shown too, each Pokémon has one row and its planned box', async () => {
  await open({ ownedIds: ['ivysaur'], layoutTier: 'living-form', settings: { showFutureSlots: true } })
  expect(screen.getAllByRole('checkbox', { name: 'Mark Ivysaur as owned' })).toHaveLength(1)
  expect(within(rowOf('Venusaur')).getByText('via Ivysaur')).toBeInTheDocument()
  expect(screen.queryByTitle('Not in your boxes')).not.toBeInTheDocument()
  const names = () => screen.getAllByRole('checkbox', { name: /^Mark / }).map((c) => c.getAttribute('aria-label'))
  const withFamily = names()
  fireEvent.click(familyBox())
  await waitFor(() => expect(screen.queryByText('via Ivysaur')).not.toBeInTheDocument())
  expect(names()).toEqual(withFamily) // all of them were already future rows
})

test('unticking the relative takes back what it gave', async () => {
  await open({ ownedIds: ['ivysaur'] })
  fireEvent.click(tick('Ivysaur')!)
  await waitFor(() => expect(screen.queryByText('via Ivysaur')).not.toBeInTheDocument())
  expect(progressText()).toBe('0 / 4 owned · +0 via family')
  await waitFor(() => expect(stored().lists.seed.ownedIds).toEqual([]))
})

// --- Grid and sheet -------------------------------------------------------------------------------------------------------

test('grid: the amber slot is counted by its box, search only dims it, and a filter makes it inert', async () => {
  await open({ ownedIds: ['ivysaur'], settings: grid })
  const box = screen.getByRole('region', { name: 'Box 1' })
  expect(tile('Venusaur')).toHaveAccessibleName('Mark Venusaur as owned (via Ivysaur)')
  expect(tile('Venusaur')).toHaveAttribute('aria-pressed', 'false')
  expect(within(box).getByRole('heading')).toHaveTextContent('0/4 +1')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'raichu' } })
  await waitFor(() => expect(tile('Venusaur').parentElement).toHaveClass('opacity-25'))
  expect(within(box).getByRole('heading')).toHaveTextContent('0/4 +1')
})

test('grid: a reserved slot never turns amber, even when its Pokémon could be got', async () => {
  await open({ ownedIds: ['ivysaur'], layoutTier: 'living-form', settings: grid })
  expect(tile('Bulbasaur')).toHaveAccessibleName('Mark Bulbasaur as owned (outside your tier)')
  expect(tile('Venusaur')).toHaveAccessibleName('Mark Venusaur as owned (via Ivysaur)')
  expect(within(screen.getByRole('region', { name: 'Box 1' })).getByRole('heading')).toHaveTextContent('0/4 +1')
})

test('grid: a tap on the amber slot owns it for real, and another tap leaves it amber again', async () => {
  await open({ ownedIds: ['ivysaur'], settings: grid })
  fireEvent.click(tile('Venusaur'))
  await waitFor(() => expect(tile('Venusaur')).toHaveAttribute('aria-pressed', 'true'))
  expect(tile('Venusaur')).toHaveAccessibleName('Mark Venusaur as owned')
  await waitFor(() => expect(stored().lists.seed.ownedIds).toEqual(['ivysaur', 'venusaur']))
  fireEvent.click(tile('Venusaur'))
  await waitFor(() => expect(tile('Venusaur')).toHaveAccessibleName('Mark Venusaur as owned (via Ivysaur)'))
})

test('the sheet lists the family only while it counts', async () => {
  await open({ ownedIds: ['pichu'], settings: grid })
  fireEvent.contextMenu(tile('Raichu (Original)'))
  const family = within(screen.getByRole('dialog', { name: 'Raichu (Original)' })).getByRole('region', { name: 'Family' })
  // The Alolan one gives Raichu (its eggs are Pichu), so it is a relative; Raichu doesn't give it.
  expect(within(family).getAllByRole('button').map((b) => b.title)).toEqual(['Pikachu', 'Raichu (Alolan)', 'Pichu'])
  expect(within(family).getByRole('button', { name: 'Mark Pichu as owned' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.keyDown(document, { key: 'Escape' })
  fireEvent.click(familyBox())
  await waitFor(() => expect(tile('Raichu (Original)')).toHaveAccessibleName('Mark Raichu (Original) as owned'))
  fireEvent.contextMenu(tile('Raichu (Original)'))
  expect(within(screen.getByRole('dialog', { name: 'Raichu (Original)' })).queryByRole('region', { name: 'Family' })).not.toBeInTheDocument()
})

test('in the sheet, a relative that only counts is not shown as owned', async () => {
  await open({ ownedIds: ['eevee'], settings: grid }, ['eevee', 'vaporeon', 'umbreon'])
  fireEvent.contextMenu(tile('Umbreon'))
  const family = within(screen.getByRole('region', { name: 'Family' }))
  expect(family.getByRole('button', { name: 'Mark Eevee as owned' })).toHaveAttribute('aria-pressed', 'true')
  expect(family.getByRole('button', { name: 'Mark Vaporeon as owned' })).toHaveAttribute('aria-pressed', 'false')
})

// --- Progress, trophies, dashboard ------------------------------------------------------------------------------------------

test('100% through the family is not a complete tier, and earns nothing', async () => {
  await open({ ownedIds: ['ivysaur', 'charmander'] }, ['bulbasaur', 'ivysaur', 'venusaur', 'charmander', 'charizard'])
  expect(progressText()).toBe('0 / 2 owned · +2 via family')
  expect(screen.getByRole('progressbar', { name: 'Owned progress' })).toHaveAttribute('aria-valuetext', '0% owned, 100% with family')
  expect(screen.queryByText(/complete!/)).not.toBeInTheDocument()
  const medals = () => within(screen.getByRole('region', { name: 'Trophies' })).getAllByRole('img').map((m) => m.getAttribute('aria-label'))
  const before = medals()
  expect(before.filter((m) => /#1 Final Form .*\(earned\)/.test(m!))).toEqual([])
  fireEvent.click(familyBox())
  await waitFor(() => expect(progressText()).toBe('0 / 2 owned'))
  expect(medals()).toEqual(before)
})

test('the dashboard counts what is owned, with or without the family', async () => {
  serve(realDataset(SAMPLE))
  const texts = []
  for (const countFamily of [true, false]) {
    seedState([familyList('seed', 'My Living Dex', { ownedIds: ['ivysaur', 'charizard'], settings: { countFamily } })])
    const { container } = page(<DashboardPage />)
    await screen.findByText(/#1 Final Form · 1 \/ 4/)
    texts.push(container.textContent)
    cleanup()
  }
  expect(texts[0]).toBe(texts[1])
  expect(texts[0]).not.toMatch(/family/i)
})

// --- The setting belongs to the list -----------------------------------------------------------------------------------------

test('each list has its own checkbox', async () => {
  seedState([familyList('one', 'One', { ownedIds: ['ivysaur'] }), testList('two!', 'Two', { tier: 'final-form', layoutTier: 'final-form', ownedIds: ['ivysaur'] })])
  serve(realDataset(SAMPLE))
  page(<HomePage />)
  await screen.findByText('via Ivysaur')
  const lists = screen.getByRole('complementary', { name: 'Lists' })
  fireEvent.click(within(lists).getByText('Two'))
  await waitFor(() => expect(familyBox()).not.toBeChecked())
  expect(screen.queryByText('via Ivysaur')).not.toBeInTheDocument()
  fireEvent.click(within(lists).getByText('One'))
  await waitFor(() => expect(familyBox()).toBeChecked())
  expect(screen.getByText('via Ivysaur')).toBeInTheDocument()
})

test('another tier works out its own family', async () => {
  await open({ ownedIds: ['ivysaur'], layoutTier: 'living-form-full' })
  fireEvent.change(screen.getByLabelText(/^tier/i), { target: { value: 'living-form' } })
  await waitFor(() => expect(within(rowOf('Bulbasaur')).getByText('via Ivysaur')).toBeInTheDocument())
  expect(within(rowOf('Venusaur')).getByText('via Ivysaur')).toBeInTheDocument()
  expect(progressText()).toBe('1 / 10 owned · +2 via family')
})

test('exported and imported, a list shows the same', async () => {
  await open({ ownedIds: ['ivysaur'] })
  const before = progressText()
  const file = parseImport(serializeExport(stored()))
  if (!file.ok) throw new Error(file.error)
  expect(file.lists[0].ownedIds).toEqual(['ivysaur']) // nothing it stands for is saved
  cleanup()
  seedState(file.lists)
  page(<HomePage />)
  expect(await screen.findByText('via Ivysaur')).toBeInTheDocument()
  expect(progressText()).toBe(before)
})

test('data cached before the families leaves the list as it always was', async () => {
  const { lines: _, ...old } = realDataset(SAMPLE)
  for (const entry of Object.values(old.pokemon)) {
    delete entry.line
    delete entry.evolvesTo
  }
  seedState([familyList('seed', 'My Living Dex', { ownedIds: ['ivysaur'] })])
  serve(old as PokemonDataset)
  page(<HomePage />)
  await waitFor(() => expect(tick('Venusaur')).toBeInTheDocument())
  expect(screen.queryByRole('checkbox', { name: 'Count evolution family' })).not.toBeInTheDocument()
  expect(tick('Ivysaur')).toBeNull()
  expect(progressText()).toBe('0 / 4 owned')
  expect(stored().lists.seed.settings.countFamily).toBe(true) // it comes back with newer data
})
