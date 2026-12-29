import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import {
  GAMES,
  availableGames,
  eventGames,
  getAvailabilityCategory,
  hasAvailabilityData,
  selectedGameIds,
} from './availability.js'
import type { PokemonEntry } from './data.js'

test('GAMES lists the 41 organizer games plus Pokémon GO last, with unique ids', () => {
  assert.equal(GAMES.length, 42)
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 42)
  assert.deepEqual(GAMES[GAMES.length - 1], { id: 'go', name: 'Pokémon GO' })
})

test('availableGames keeps obtainable/conditional games among the given ones', () => {
  const entry = { games: { red: 'obtainable', blue: 'conditional', gold: 'someday' } } as unknown as PokemonEntry
  assert.deepEqual(availableGames(entry, ['red', 'blue', 'gold', 'sword', 'scarlet']), ['red', 'blue'])
  assert.equal(getAvailabilityCategory(entry, 'scarlet'), 'unobtainable')
  assert.deepEqual(availableGames({} as PokemonEntry, ['red']), [])
})

test('event games are listed apart and never count as available (3.96)', () => {
  const entry = { games: { red: 'obtainable', sword: 'event', sun: 'event' } } as unknown as PokemonEntry
  assert.deepEqual(availableGames(entry, ['red', 'sun', 'sword']), ['red'])
  assert.deepEqual(eventGames(entry, ['red', 'sun', 'sword', 'gold']), ['sun', 'sword'])
  assert.deepEqual(eventGames(entry, ['red']), [])
  assert.deepEqual(eventGames({} as PokemonEntry, ['red']), [])
})

test('selectedGameIds is every game minus the excluded ones, in release order', () => {
  assert.equal(selectedGameIds([]).length, 42)
  const ids = selectedGameIds(['red', 'legends-za'])
  assert.equal(ids.length, 40)
  assert.equal(ids[0], 'green')
  assert.equal(ids.includes('legends-za'), false)
})

test('hasAvailabilityData is true only when the entry has games; older formats count as no data', () => {
  assert.equal(hasAvailabilityData({ games: {} } as unknown as PokemonEntry), true)
  assert.equal(hasAvailabilityData({} as PokemonEntry), false)
  assert.equal(hasAvailabilityData({ availabilitySteps: { red: 'wild' } } as unknown as PokemonEntry), false)
})
