import type { PokemonEntry } from './data.js'

// Per-game availability (TODO 3.8d). The published dataset carries only the category per game
// (`games`, e.g. `{ red: 'obtainable', gold: 'conditional' }`); how each Pokémon is obtained stays
// in the private living-dex-organizer. Keep GAMES in sync with its scripts/lib/availability.js.

// `event` (3.96): it only came from a distribution event in that game. Shown apart, never counted as available.
export type AvailabilityCategory = 'obtainable' | 'conditional' | 'event' | 'unobtainable'

export type Game = { id: string; name: string }

// Release order, same as the organizer's GAME_COLUMNS; then Pokémon GO (3.46), which is not a core-series game and
// comes from a separate source (PvPoke via the organizer's go-released.json), so it sits last.
export const GAMES: readonly Game[] = [
  { id: 'red', name: 'Red' },
  { id: 'green', name: 'Green' },
  { id: 'blue', name: 'Blue (Japanese)' },
  { id: 'yellow', name: 'Yellow' },
  { id: 'gold', name: 'Gold' },
  { id: 'silver', name: 'Silver' },
  { id: 'crystal', name: 'Crystal' },
  { id: 'ruby', name: 'Ruby' },
  { id: 'sapphire', name: 'Sapphire' },
  { id: 'firered', name: 'FireRed' },
  { id: 'leafgreen', name: 'LeafGreen' },
  { id: 'emerald', name: 'Emerald' },
  { id: 'colosseum', name: 'Colosseum' },
  { id: 'xd', name: 'XD' },
  { id: 'diamond', name: 'Diamond' },
  { id: 'pearl', name: 'Pearl' },
  { id: 'platinum', name: 'Platinum' },
  { id: 'heartgold', name: 'HeartGold' },
  { id: 'soulsilver', name: 'SoulSilver' },
  { id: 'black', name: 'Black' },
  { id: 'white', name: 'White' },
  { id: 'black-2', name: 'Black 2' },
  { id: 'white-2', name: 'White 2' },
  { id: 'x', name: 'X' },
  { id: 'y', name: 'Y' },
  { id: 'omega-ruby', name: 'Omega Ruby' },
  { id: 'alpha-sapphire', name: 'Alpha Sapphire' },
  { id: 'sun', name: 'Sun' },
  { id: 'moon', name: 'Moon' },
  { id: 'ultra-sun', name: 'Ultra Sun' },
  { id: 'ultra-moon', name: 'Ultra Moon' },
  { id: 'lets-go-pikachu', name: "Let's Go, Pikachu!" },
  { id: 'lets-go-eevee', name: "Let's Go, Eevee!" },
  { id: 'sword', name: 'Sword' },
  { id: 'shield', name: 'Shield' },
  { id: 'brilliant-diamond', name: 'Brilliant Diamond' },
  { id: 'shining-pearl', name: 'Shining Pearl' },
  { id: 'legends-arceus', name: 'Legends: Arceus' },
  { id: 'scarlet', name: 'Scarlet' },
  { id: 'violet', name: 'Violet' },
  { id: 'legends-za', name: 'Legends: Z-A' },
  { id: 'go', name: 'Pokémon GO' },
]

/** Whether the dataset has availability data for this entry. */
export function hasAvailabilityData(entry: PokemonEntry): boolean {
  return Boolean(entry.games)
}

/** Category of an entry in one game; a missing game or an unknown value means unobtainable. */
export function getAvailabilityCategory(entry: PokemonEntry, gameId: string): AvailabilityCategory {
  const category = entry.games?.[gameId]
  return category === 'obtainable' || category === 'conditional' || category === 'event' ? category : 'unobtainable'
}

/** The given games (order kept) in which the entry is obtainable or conditional. */
export function availableGames(entry: PokemonEntry, gameIds: readonly string[]): string[] {
  return gameIds.filter((id) => {
    const category = getAvailabilityCategory(entry, id)
    return category === 'obtainable' || category === 'conditional'
  })
}

/** The given games (order kept) where the entry only ever came from a distribution event. */
export function eventGames(entry: PokemonEntry, gameIds: readonly string[]): string[] {
  return gameIds.filter((id) => getAvailabilityCategory(entry, id) === 'event')
}

/** The ids of every game not in `excludedGameIds`, in release order. */
export function selectedGameIds(excludedGameIds: readonly string[]): string[] {
  const excluded = new Set(excludedGameIds)
  return GAMES.filter((g) => !excluded.has(g.id)).map((g) => g.id)
}
