import type { PokemonEntry } from './data.js'

export type OwnedProgress = {
  owned: number
  total: number
  percent: number
  /** 3.104, only when the family counts: entries got from another owned Pokémon, and the percentage including them. */
  covered?: number
  percentWithFamily?: number
}

/** Owned count over a collection's visible entries (TODO 3.8 #21). Percent is a whole number, 0 when empty. */
export function ownedProgress(
  entries: readonly PokemonEntry[],
  ownedIds: ReadonlySet<string>,
  coverage?: ReadonlyMap<string, string>,
): OwnedProgress {
  const total = entries.length
  const owned = entries.filter((e) => ownedIds.has(e.slug)).length
  const percentOf = (n: number) => (total === 0 ? 0 : Math.floor((n / total) * 100))
  const progress = { owned, total, percent: percentOf(owned) }
  if (!coverage) return progress
  const covered = entries.filter((e) => !ownedIds.has(e.slug) && coverage.has(e.slug)).length
  return { ...progress, covered, percentWithFamily: percentOf(owned + covered) }
}
