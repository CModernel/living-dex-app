import type { PokemonEntry } from './data.js'

// Decoding half of living-dex-organizer's scripts/lib/availability.js (TODO 3.8d) and
// scripts/lib/availability-steps.js, ported because those files are CommonJS pipeline code
// outside any package. Keep the vocabulary and game list in sync with them.
//
// The dataset field is `availabilitySteps`, in our own steps vocabulary (e.g. `wild+dlc`,
// `event>evolve`; organizer docs/AVAILABILITY-CODES.md). The old letter-code field `availability`
// is no longer published or read: a dataset that only has it shows as "no availability data".

export type AvailabilityCategory = 'obtainable' | 'conditional' | 'unobtainable'

const CATEGORY_RANK: Record<AvailabilityCategory, number> = { obtainable: 0, conditional: 1, unobtainable: 2 }

// --- Steps format -----------------------------------------------------------------------
// cell = step (">" step)* [" *"]; step = how[":" via] ("+" need)*. Closed vocabularies:
export const STEP_HOWS = ['wild', 'gift', 'evolve', 'breed', 'raid', 'event', 'companion', 'transfer', 'none'] as const
export const STEP_NEEDS = ['dlc', 'trade', 'other_game', 'timed', 'dual_slot', 'friend_safari', 'event_item'] as const
const COMPANION_VIA = new Set(['pokewalker', 'dream_radar', 'dream_world'])
const UNOBTAINABLE_HOWS = new Set(['none', 'transfer', 'event', 'companion'])
const CONDITIONAL_NEEDS = new Set(['trade', 'other_game', 'dual_slot', 'friend_safari', 'event_item'])

export type AvailabilityStep = { how: string; via?: string; needs: string[] }
export type StepsAvailabilityCell = { steps: AvailabilityStep[]; category: AvailabilityCategory; footnote: boolean }

/**
 * Parses a steps cell; the category is the worst of its steps. Unlike the organizer's version it
 * never throws: a value outside the vocabulary makes the whole cell unobtainable, so a dataset newer
 * than this app can't crash rendering.
 */
export function parseStepsCell(cell: string | undefined): StepsAvailabilityCell {
  let raw = (cell ?? '').trim()
  const footnote = / \*$/.test(raw)
  if (footnote) raw = raw.slice(0, -2).trim()
  if (raw === '') return { steps: [{ how: 'none', needs: [] }], category: 'unobtainable', footnote }

  const steps: AvailabilityStep[] = []
  let category: AvailabilityCategory = 'obtainable'
  let known = true
  for (const part of raw.split('>')) {
    const [head, ...needs] = part.trim().split('+')
    const [how, via] = head.split(':')
    const step: AvailabilityStep = via === undefined ? { how, needs } : { how, via, needs }
    steps.push(step)
    const validHow = (STEP_HOWS as readonly string[]).includes(how) && (how === 'companion' ? COMPANION_VIA.has(via) : via === undefined)
    if (!validHow || needs.some((n) => !(STEP_NEEDS as readonly string[]).includes(n))) known = false
    const stepCategory: AvailabilityCategory = UNOBTAINABLE_HOWS.has(how)
      ? 'unobtainable'
      : needs.some((n) => CONDITIONAL_NEEDS.has(n))
        ? 'conditional'
        : 'obtainable'
    if (CATEGORY_RANK[stepCategory] > CATEGORY_RANK[category]) category = stepCategory
  }
  return { steps, category: known ? category : 'unobtainable', footnote }
}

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
  return Boolean(entry.availabilitySteps)
}

/** Category of an entry in one game; a missing key in the sparse map means unobtainable. */
export function getAvailabilityCategory(entry: PokemonEntry, gameId: string): AvailabilityCategory {
  return parseStepsCell(entry.availabilitySteps?.[gameId]).category
}

/** The given games (order kept) in which the entry is obtainable or conditional. */
export function availableGames(entry: PokemonEntry, gameIds: readonly string[]): string[] {
  return gameIds.filter((id) => getAvailabilityCategory(entry, id) !== 'unobtainable')
}

/** The ids of every game not in `excludedGameIds`, in release order. */
export function selectedGameIds(excludedGameIds: readonly string[]): string[] {
  const excluded = new Set(excludedGameIds)
  return GAMES.filter((g) => !excluded.has(g.id)).map((g) => g.id)
}
