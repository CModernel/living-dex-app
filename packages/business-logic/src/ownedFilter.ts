import { GAMES } from './availability.js'
import { getOwnedGames } from './owned.js'
import type { PokemonList } from './types.js'

/**
 * Home's "Owned" filter (3.116). It works like the search: it only narrows what is shown, never the progress, and it is
 * not saved. `games` are the ones a Pokémon was obtained from (`ownedGames`), not the ones it is available in.
 */
export type OwnedFilter = {
  /** Show only what is owned. Picking a game says the same, since a tagged Pokémon is always owned. */
  ownedOnly: boolean
  games: readonly string[]
  /** With several games: obtained in at least one of them, or in every one. */
  match: 'any' | 'all'
}

export const EMPTY_OWNED_FILTER: OwnedFilter = { ownedOnly: false, games: [], match: 'any' }

/** The slugs the filter lets through, or null when it filters nothing. */
export function ownedFilterMatches(list: PokemonList | undefined, { ownedOnly, games, match }: OwnedFilter): Set<string> | null {
  if (!ownedOnly && games.length === 0) return null
  const owned = list?.ownedIds ?? []
  if (games.length === 0) return new Set(owned)
  return new Set(
    owned.filter((slug) => {
      const from = getOwnedGames(list, slug)
      return match === 'all' ? games.every((id) => from.includes(id)) : games.some((id) => from.includes(id))
    }),
  )
}

/** The games tagged on at least one Pokémon of the list, in release order: the only ones worth offering in the filter. */
export function taggedGames(list: PokemonList | undefined): string[] {
  const tagged = new Set(Object.values(list?.ownedGames ?? {}).flat())
  return GAMES.filter((game) => tagged.has(game.id)).map((game) => game.id)
}
