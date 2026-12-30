import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_OWNED_FILTER, ownedFilterMatches, taggedGames, type OwnedFilter } from './ownedFilter.js'
import { toggleOwnedEntry, toggleOwnedGame } from './owned.js'
import { DEFAULT_LIST_FILTER, type PokemonList } from './types.js'

const list: PokemonList = {
  id: 'a', name: 'Dex', createdAt: '2026-01-01T00:00:00.000Z', dataVersion: 'v1', variant: 'normal', filter: DEFAULT_LIST_FILTER,
  ownedIds: ['pikachu', 'mew', 'eevee', 'snorlax'],
  ownedGames: { eevee: ['gold'], pikachu: ['yellow', 'gold'], mew: ['yellow'] },
}
const shown = (filter: Partial<OwnedFilter>, of: PokemonList | undefined = list) => {
  const matches = ownedFilterMatches(of, { ...EMPTY_OWNED_FILTER, ...filter })
  return matches && [...matches].sort()
}

test('with nothing picked it does not filter', () => {
  assert.equal(shown({}), null)
  assert.equal(shown({ match: 'all' }), null)
})

test('owned only: every owned Pokémon, tagged or not', () => {
  assert.deepEqual(shown({ ownedOnly: true }), ['eevee', 'mew', 'pikachu', 'snorlax'])
})

test('one game: the ones obtained in it, with "owned only" on or off', () => {
  assert.deepEqual(shown({ games: ['yellow'] }), ['mew', 'pikachu'])
  assert.deepEqual(shown({ games: ['yellow'], ownedOnly: true }), ['mew', 'pikachu'])
  assert.deepEqual(shown({ games: ['yellow'], match: 'all' }), ['mew', 'pikachu'])
  assert.deepEqual(shown({ games: ['red'] }), [])
})

test('several games: any of them, or all of them', () => {
  assert.deepEqual(shown({ games: ['yellow', 'gold'] }), ['eevee', 'mew', 'pikachu'])
  assert.deepEqual(shown({ games: ['yellow', 'gold'], match: 'all' }), ['pikachu'])
  assert.deepEqual(shown({ games: ['yellow', 'red'], match: 'all' }), [])
})

test('it follows the ticks: a new tag comes in, an unowned Pokémon goes out', () => {
  assert.deepEqual(shown({ games: ['yellow'] }, toggleOwnedGame(list, 'ditto', 'yellow')), ['ditto', 'mew', 'pikachu'])
  assert.deepEqual(shown({ games: ['yellow'] }, toggleOwnedEntry(list, 'mew')), ['pikachu'])
})

test('no list, or one saved before games could be tagged', () => {
  assert.deepEqual([...ownedFilterMatches(undefined, { ...EMPTY_OWNED_FILTER, ownedOnly: true })!], [])
  const old = { ...list, ownedGames: undefined }
  assert.deepEqual(shown({ games: ['yellow'] }, old), [])
  assert.deepEqual(shown({ ownedOnly: true }, old), ['eevee', 'mew', 'pikachu', 'snorlax'])
  assert.deepEqual(taggedGames(old), [])
  assert.deepEqual(taggedGames(undefined), [])
})

test('taggedGames: each once, in release order', () => {
  assert.deepEqual(taggedGames(list), ['yellow', 'gold'])
})
