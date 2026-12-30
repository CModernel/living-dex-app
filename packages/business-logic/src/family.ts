import type { PokemonDataset, PokemonEntry } from './data.js'

// 3.104: a Pokémon you own also stands for the ones you can get from it by evolving it or through an egg (with a Ditto).
// The rules live in the dataset (`line`, `lines`, `evolvesTo`); here they are only read against one list's tier.
// Nothing is ever stored: it is all worked out from the owned slugs.

export type FamilyIndex = {
  /** Entries of the tier each slug gives for free (it is kept: an egg does the rest). */
  gives: ReadonlyMap<string, readonly string[]>
  /** Entries of the tier a slug without eggs can become: only one of them. */
  becomes: ReadonlyMap<string, readonly string[]>
  /** Entries outside the tier worth showing next to it. Forms and genders that add nothing over their base are left out. */
  rows: ReadonlySet<string>
  tier: ReadonlySet<string>
  entries: ReadonlyMap<string, PokemonEntry>
}

/** Datasets published before 3.104 (or cached by the service worker) have no families. */
export function hasFamilyData(dataset: PokemonDataset): boolean {
  return dataset.lines !== undefined
}

/** What every entry can stand for in a tier. Costs a pass over the dataset: memoise it per tier. */
export function familyIndex(dataset: PokemonDataset, inTier: ReadonlySet<string>): FamilyIndex {
  const sorted = Object.values(dataset.pokemon).sort((a, b) => a.sortIndex - b.sortIndex)
  const entries = new Map(sorted.map((e) => [e.slug, e]))
  const speciesKey = (e: PokemonEntry) => `${e.dex} ${e.region ?? ''}`
  const lineMembers = new Map<string, string[]>()
  const species = new Map<string, PokemonEntry[]>()
  for (const e of sorted) {
    if (e.line) lineMembers.set(e.line, [...(lineMembers.get(e.line) ?? []), e.slug])
    species.set(speciesKey(e), [...(species.get(speciesKey(e)) ?? []), e])
  }

  const normalForm = (e: PokemonEntry) => {
    const forms = species.get(speciesKey(e))!
    return forms.find((f) => !f.isGenderVariant && !f.isAlternateForm) ?? forms.find((f) => !f.isGenderVariant) ?? forms[0]
  }

  // A list that wants one of a species takes any form of it (Unown B for Unown), but only when the one it keeps is the
  // normal form: Final Form's only Floette is the Eternal Flower, which no other Floette can become. With several in the
  // list there is no telling which one another form would be (Basculin).
  const standIn = (slug: string): string | undefined => {
    if (inTier.has(slug)) return slug
    const entry = entries.get(slug)
    if (!entry) return undefined
    const kept = species.get(speciesKey(entry))!.filter((e) => inTier.has(e.slug))
    return kept.length === 1 && kept[0] === normalForm(entry) ? kept[0].slug : undefined
  }
  const targets = (slugs: readonly string[]) => [...new Set(slugs.map(standIn).filter((s) => s !== undefined))]

  const gives = new Map<string, string[]>()
  const becomes = new Map<string, string[]>()
  for (const e of sorted) {
    const line = e.line ? [...lineMembers.get(e.line)!, ...(dataset.lines?.[e.line]?.gives ?? [])] : []
    // Without eggs there is one specimen: it either stands for its own species or evolves, never both.
    const single = e.evolvesTo !== undefined && line.length <= 1
    gives.set(e.slug, single ? [] : targets([e.slug, ...line]))
    // In the tier it already counts as itself, and evolving it would lose that.
    if (e.evolvesTo && !inTier.has(e.slug)) becomes.set(e.slug, targets(single ? [e.slug, ...e.evolvesTo] : e.evolvesTo))
  }

  const reach = (slug: string) => [...(inTier.has(slug) ? [slug] : []), ...gives.get(slug)!, ...(becomes.get(slug) ?? [])]
  const rows = new Set<string>()
  for (const e of sorted) {
    if (inTier.has(e.slug)) continue
    const own = reach(e.slug)
    if (own.length === 0) continue
    const base = normalForm(e)
    const extra = base === e || own.some((t) => !reach(base.slug).includes(t))
    if (extra) rows.add(e.slug)
  }
  return { gives, becomes, rows, tier: inTier, entries }
}

/** For every entry of the tier that is not owned but can be got from an owned one: the closest owned one. */
export function familyCoverage(index: FamilyIndex, ownedIds: ReadonlySet<string>): Map<string, string> {
  const covered = new Map<string, string>()
  const owned = [...ownedIds]
    .map((slug) => index.entries.get(slug))
    .filter((e) => e !== undefined)
    .sort((a, b) => a.sortIndex - b.sortIndex)
  const distance = (target: string, from: PokemonEntry) => {
    const t = index.entries.get(target)!
    return t.dex === from.dex ? 0 : 1 + Math.abs(t.sortIndex - from.sortIndex)
  }
  for (const entry of owned) {
    for (const target of index.gives.get(entry.slug) ?? []) {
      if (ownedIds.has(target)) continue
      const current = covered.get(target)
      if (!current || distance(target, entry) < distance(target, index.entries.get(current)!)) covered.set(target, entry.slug)
    }
  }
  // Last, so a specimen without eggs is only spent on something nothing else gives.
  for (const entry of owned) {
    const target = index.becomes.get(entry.slug)?.find((t) => !ownedIds.has(t) && !covered.has(t))
    if (target) covered.set(target, entry.slug)
  }
  return covered
}

/** The relatives to offer in a Pokémon's sheet: whatever it gives and whatever gives it, in Dex order. */
export function familyMembers(index: FamilyIndex, slug: string, ownedIds: ReadonlySet<string>): PokemonEntry[] {
  const reach = (s: string) => [...(index.gives.get(s) ?? []), ...(index.becomes.get(s) ?? [])]
  const mine = new Set([slug, ...reach(slug)])
  return [...index.entries.values()].filter((e) => {
    if (e.slug === slug) return false
    if (mine.has(e.slug)) return true
    const shown = index.tier.has(e.slug) || index.rows.has(e.slug) || ownedIds.has(e.slug)
    return shown && reach(e.slug).some((t) => mine.has(t))
  })
}

/** Whether an owned slug outside the tier is standing for something in it. */
export function countsForFamily(index: FamilyIndex, coverage: ReadonlyMap<string, string>, slug: string): boolean {
  if ((index.gives.get(slug) ?? []).some((target) => coverage.has(target))) return true
  return (index.becomes.get(slug) ?? []).some((target) => coverage.get(target) === slug)
}

/** Owned forms outside the tier that have no row of their own (e.g. a female) but do belong to a family in it. */
export function ownedFamilyForms(index: FamilyIndex, ownedIds: Iterable<string>): string[] {
  return [...ownedIds].filter(
    (slug) => !index.tier.has(slug) && !index.rows.has(slug) && !!(index.gives.get(slug)?.length || index.becomes.get(slug)?.length),
  )
}
