import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import {
  GAMES,
  availableGames,
  getAvailabilityCategory,
  hasAvailabilityData,
  parseStepsCell,
  selectedGameIds,
} from './availability.js'
import type { PokemonEntry } from './data.js'

test('GAMES lists the 41 organizer games plus Pokémon GO last, with unique ids', () => {
  assert.equal(GAMES.length, 42)
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 42)
  assert.deepEqual(GAMES[GAMES.length - 1], { id: 'go', name: 'Pokémon GO' })
})

test('availableGames keeps obtainable/conditional games among the given ones', () => {
  const entry = { availabilitySteps: { red: 'gift', blue: 'evolve+trade', gold: 'event', sword: 'transfer' } } as unknown as PokemonEntry
  assert.deepEqual(availableGames(entry, ['red', 'blue', 'gold', 'sword', 'scarlet']), ['red', 'blue'])
  assert.equal(getAvailabilityCategory(entry, 'scarlet'), 'unobtainable')
  assert.deepEqual(availableGames({} as PokemonEntry, ['red']), [])
})

test('selectedGameIds is every game minus the excluded ones, in release order', () => {
  assert.equal(selectedGameIds([]).length, 42)
  const ids = selectedGameIds(['red', 'legends-za'])
  assert.equal(ids.length, 40)
  assert.equal(ids[0], 'green')
  assert.equal(ids.includes('legends-za'), false)
})

// --- Steps format ---

test('steps cells parse into ordered steps and take the worst category', () => {
  assert.deepEqual(parseStepsCell('wild'), { steps: [{ how: 'wild', needs: [] }], category: 'obtainable', footnote: false })
  assert.equal(parseStepsCell('wild+dlc').category, 'obtainable')
  assert.equal(parseStepsCell('wild+timed').category, 'obtainable')
  assert.equal(parseStepsCell('evolve+trade').category, 'conditional')
  assert.equal(parseStepsCell('raid+dlc+other_game').category, 'conditional')
  assert.equal(parseStepsCell('event>evolve').category, 'unobtainable')
  assert.deepEqual(parseStepsCell('companion:dream_world>evolve+trade').steps, [
    { how: 'companion', via: 'dream_world', needs: [] },
    { how: 'evolve', needs: ['trade'] },
  ])
  assert.deepEqual(parseStepsCell('wild+event_item *'), {
    steps: [{ how: 'wild', needs: ['event_item'] }],
    category: 'conditional',
    footnote: true,
  })
})

test('steps cells that are empty, missing, none or unknown are unobtainable without throwing', () => {
  assert.equal(parseStepsCell(undefined).category, 'unobtainable')
  assert.equal(parseStepsCell('').category, 'unobtainable')
  assert.equal(parseStepsCell('none').category, 'unobtainable')
  assert.equal(parseStepsCell('catch').category, 'unobtainable')
  assert.equal(parseStepsCell('wild+paid').category, 'unobtainable')
  assert.equal(parseStepsCell('companion').category, 'unobtainable')
  assert.equal(parseStepsCell('wild:pokewalker').category, 'unobtainable')
})

test('the retired legacy letter-code field is ignored', () => {
  const legacyOnly = { availability: { red: 'C' } } as unknown as PokemonEntry
  assert.equal(hasAvailabilityData(legacyOnly), false)
  assert.equal(getAvailabilityCategory(legacyOnly, 'red'), 'unobtainable')
  const steps = { availabilitySteps: { red: 'event', gold: 'evolve+trade' } } as unknown as PokemonEntry
  assert.deepEqual(availableGames(steps, ['red', 'gold', 'sword']), ['gold'])
})

test('hasAvailabilityData is true only when the entry has availabilitySteps', () => {
  assert.equal(hasAvailabilityData({ availabilitySteps: {} } as unknown as PokemonEntry), true)
  assert.equal(hasAvailabilityData({} as PokemonEntry), false)
})
