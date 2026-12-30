import type { PokemonDataset } from '@living-dex/business-logic'
// Written by `npm run data` (before dev, build and test), from the organizer: exactly what the app downloads.
import json from '../../public/data/v2/living-form-full-data.json?raw'

const real = JSON.parse(json) as PokemonDataset

/** The real dataset cut down to some Pokémon, families included (3.104), so a test shows what the app would. */
export function realDataset(slugs: readonly string[]): PokemonDataset {
  const pokemon = Object.fromEntries(slugs.map((slug) => [slug, structuredClone(real.pokemon[slug])]))
  return { ...real, count: slugs.length, pokemon }
}
export const slugsOf = (prefix: string) => Object.keys(real.pokemon).filter((slug) => slug === prefix || slug.startsWith(`${prefix}-`))
