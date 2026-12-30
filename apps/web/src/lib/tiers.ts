import { TIERS } from '@cmodernel/living-dex-tiers'
import {
  resolveListTiers,
  TIER_IDS,
  tierSlugSets,
  type PokemonDataset,
  type PokemonList,
  type TierId,
  type TierSlugSets,
} from '@living-dex/business-logic'
import { useMemo } from 'react'

// Smallest / easiest tier first: the order of every menu, of the trophy medals and of the numbers in TIER_LABELS.
export const TROPHY_TIER_ORDER: TierId[] = ['final-form', 'final-form-full', 'living-lite', 'living-form', 'living-form-full']

// The plain names. Only for text the user keeps, like the suggested name of a list, which a number would make wrong
// once its tier changes. On screen a tier is always its TIER_LABELS.
export const TIER_NAMES: Record<TierId, string> = {
  'living-form-full': 'Living Form Full',
  'living-form': 'Living Form',
  'living-lite': 'Living Lite',
  'final-form-full': 'Final Form Full',
  'final-form': 'Final Form',
}

// 3.112: "#1 Final Form" … "#5 Living Form Full", numbered by size, so it is clear which one is meant wherever it shows.
export const TIER_LABELS = Object.fromEntries(
  TROPHY_TIER_ORDER.map((id, i) => [id, `#${i + 1} ${TIER_NAMES[id]}`]),
) as Record<TierId, string>

// One line per goal for people who don't know the community tier names (3.19), worded alike so they compare at a
// glance (3.111). Counts are always computed from the dataset, never written here.
export const TIER_SUMMARY: Record<TierId, string> = {
  'final-form': 'Final evolutions, one of each.',
  'final-form-full': 'Final evolutions, with their forms.',
  'living-lite': 'Every evolution, one of each.',
  'living-form': 'Every evolution, with their forms.',
  'living-form-full': 'Every evolution and form, male and female.',
}

// 3.111: what a goal asks for on top of the final evolutions and regional forms, which are in all of them. Mirrors the
// predicates in @cmodernel/living-dex-tiers (checked against them in GoalTable.test.tsx).
export type TierExtra = 'earlier' | 'forms' | 'gender'
export const TIER_EXTRAS: Record<TierId, readonly TierExtra[]> = {
  'final-form': [],
  'final-form-full': ['forms'],
  'living-lite': ['earlier'],
  'living-form': ['earlier', 'forms'],
  'living-form-full': ['earlier', 'forms', 'gender'],
}

// The same few Pokémon for every goal, so what changes from one to the next is what it asks for. Only their names are
// written here: whether a goal asks for each one comes from the real tier sets.
export const TIER_EXAMPLES: { title: string; pokemon: { slug: string; name: string }[] }[] = [
  {
    title: 'Evolutions',
    pokemon: [
      { slug: 'charmander', name: 'Charmander' },
      { slug: 'charmeleon', name: 'Charmeleon' },
      { slug: 'charizard', name: 'Charizard' },
    ],
  },
  {
    title: 'Forms',
    pokemon: [
      { slug: 'gastrodon-west', name: 'Gastrodon (West)' },
      { slug: 'gastrodon-east', name: 'Gastrodon (East)' },
    ],
  },
  {
    title: 'Male & female',
    pokemon: [
      { slug: 'pyroar-male', name: 'Pyroar ♂' },
      { slug: 'pyroar-female', name: 'Pyroar ♀' },
    ],
  },
]

// 3.19b tier picker: neutral tiles, a lightly tinted icon each, badges on three tiers only (user's choice).
export const TIER_ICON: Record<TierId, { glyph: string; tint: string }> = {
  'final-form': { glyph: '🏁', tint: 'bg-sky-500/10' },
  'final-form-full': { glyph: '🎨', tint: 'bg-pink-500/10' },
  'living-lite': { glyph: '📖', tint: 'bg-orange-500/10' },
  'living-form': { glyph: '📚', tint: 'bg-violet-500/10' },
  'living-form-full': { glyph: '👑', tint: 'bg-emerald-500/10' },
}

export const TIER_BADGE: Partial<Record<TierId, { label: string; className: string }>> = {
  'final-form': { label: 'Quickest goal', className: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200' },
  'living-lite': { label: 'Classic', className: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200' },
  'living-form-full': { label: 'Everything', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200' },
}

export const WHY_PLAN =
  'Box and Slot tell you where each Pokémon goes in your storage boxes. If you later grow into a bigger goal without a plan, every Box/Slot shifts and you have to re-sort your boxes. Planning now reserves the slots, so nothing ever has to move.'

const TIER_PREDICATES = Object.fromEntries(TIER_IDS.map((id) => [id, TIERS[id].predicate])) as Record<
  TierId,
  (typeof TIERS)[TierId]['predicate']
>

export function useTierSets(dataset: PokemonDataset | null): TierSlugSets | null {
  return useMemo(() => (dataset ? tierSlugSets(Object.values(dataset.pokemon), TIER_PREDICATES) : null), [dataset])
}

/** How far a list is towards its goal: only what the goal asks for counts. Zeros until the dataset loads. */
export function listProgress(list: PokemonList, sets: TierSlugSets | null) {
  const { tier } = resolveListTiers(list)
  const inTier = sets?.[tier]
  const total = inTier?.size ?? 0
  const owned = inTier ? list.ownedIds.filter((slug) => inTier.has(slug)).length : 0
  return { tier, owned, total, percent: total > 0 ? Math.round((owned / total) * 100) : 0 }
}
