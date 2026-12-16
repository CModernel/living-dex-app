import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import {
  GAMES,
  availableGames,
  getAvailabilityCategory,
  hasAvailabilityData,
  parseStepsCell,
  selectedGameIds,
  tokenizeAvailabilityCell,
} from './availability.js'
import type { PokemonEntry } from './data.js'

test('single codes map to their legend category', () => {
  assert.deepEqual(tokenizeAvailabilityCell('C'), { tokens: ['C'], category: 'obtainable', footnote: false })
  assert.equal(tokenizeAvailabilityCell('ET').category, 'conditional')
  assert.equal(tokenizeAvailabilityCell('T').category, 'unobtainable')
})

test('codes are case-sensitive: Ev, EV and E differ', () => {
  assert.equal(tokenizeAvailabilityCell('Ev').category, 'unobtainable')
  assert.equal(tokenizeAvailabilityCell('EV').category, 'conditional')
  assert.equal(tokenizeAvailabilityCell('E').category, 'obtainable')
})

test('compound cells prefer 2-char codes and take the worst category', () => {
  assert.deepEqual(tokenizeAvailabilityCell('RD').tokens, ['R', 'D'])
  assert.deepEqual(tokenizeAvailabilityCell('EvET'), { tokens: ['Ev', 'ET'], category: 'unobtainable', footnote: false })
  assert.deepEqual(tokenizeAvailabilityCell('CCDA'), { tokens: ['CC', 'DA'], category: 'conditional', footnote: false })
})

test('a trailing " *" is a footnote flag, not a code', () => {
  assert.deepEqual(tokenizeAvailabilityCell('EV *'), { tokens: ['EV'], category: 'conditional', footnote: true })
})

test('empty, dash, missing and unknown cells are unobtainable without throwing', () => {
  assert.equal(tokenizeAvailabilityCell('').category, 'unobtainable')
  assert.equal(tokenizeAvailabilityCell('—').category, 'unobtainable')
  assert.equal(tokenizeAvailabilityCell(undefined).category, 'unobtainable')
  assert.equal(tokenizeAvailabilityCell('CX').category, 'unobtainable')
})

test('GAMES lists the 41 organizer games plus Pokémon GO last, with unique ids', () => {
  assert.equal(GAMES.length, 42)
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 42)
  assert.deepEqual(GAMES[GAMES.length - 1], { id: 'go', name: 'Pokémon GO' })
})

test('availableGames keeps obtainable/conditional games among the given ones', () => {
  const entry = { availability: { red: 'R', blue: 'ET', gold: 'Ev', sword: 'T' } } as unknown as PokemonEntry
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

test('availabilitySteps wins over legacy codes; legacy is the fallback', () => {
  const both = { availability: { red: 'C' }, availabilitySteps: { red: 'event', gold: 'evolve+trade' } } as unknown as PokemonEntry
  assert.equal(getAvailabilityCategory(both, 'red'), 'unobtainable')
  assert.equal(getAvailabilityCategory(both, 'gold'), 'conditional')
  const legacyOnly = { availability: { red: 'C' } } as unknown as PokemonEntry
  assert.equal(getAvailabilityCategory(legacyOnly, 'red'), 'obtainable')
  assert.deepEqual(availableGames(both, ['red', 'gold', 'sword']), ['gold'])
})

test('hasAvailabilityData is true for either format and false for neither', () => {
  assert.equal(hasAvailabilityData({ availabilitySteps: {} } as unknown as PokemonEntry), true)
  assert.equal(hasAvailabilityData({ availability: {} } as unknown as PokemonEntry), true)
  assert.equal(hasAvailabilityData({} as PokemonEntry), false)
})
