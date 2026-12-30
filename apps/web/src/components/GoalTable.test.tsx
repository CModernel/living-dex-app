import { TIERS } from '@cmodernel/living-dex-tiers'
import { TIER_IDS, tierSlugSets, type PokemonDataset, type PokemonEntry, type TierId } from '@living-dex/business-logic'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { SpritesContext } from '../hooks/useSpriteSource'
import { TIER_EXAMPLES, TIER_EXTRAS, TIER_LABELS, TIER_SUMMARY } from '../lib/tiers'
import GoalTable from './GoalTable'

// The example Pokémon with the flags they have in the real dataset; e2e `family-real` checks the same with that one.
const flags: Record<string, Partial<PokemonEntry>> = {
  charmander: { evolutionStage: 'pre' },
  charmeleon: { evolutionStage: 'mid' },
  charizard: {},
  'gastrodon-west': {},
  'gastrodon-east': { isAlternateForm: true },
  'pyroar-male': {},
  'pyroar-female': { isGenderVariant: true },
}
const entries = Object.entries(flags).map(([slug, extra], i) => ({
  slug, csvKeyword: slug, name: slug, species: slug, dex: `000${i}`, sortIndex: i, generation: 1, evolutionStage: 'final', isAlternateForm: false,
  isGenderVariant: false, isRegionalForm: false, sprites: { id: String(i), hasFemale: false, hasShinyFemale: false }, ...extra,
})) as unknown as PokemonEntry[]
const dataset = {
  count: entries.length,
  sprite: { baseUrl: 'https://x.test/', variants: { front_default: '' } },
  pokemon: Object.fromEntries(entries.map((e) => [e.slug, e])),
} as unknown as PokemonDataset
const sets = tierSlugSets(entries, Object.fromEntries(TIER_IDS.map((id) => [id, TIERS[id].predicate])) as never)

const goal = (tier: TierId) => screen.getByRole('button', { name: TIER_LABELS[tier] })
const ticks = (tier: TierId) => within(goal(tier).closest('tr')!).getAllByRole('cell').slice(0, 3).map((c) => c.textContent!.includes('Yes'))

test('the ✓ of every goal match its real rules, and so do its examples', () => {
  render(<GoalTable dataset={dataset} sets={sets} initialTier="final-form" />)
  for (const tier of TIER_IDS) {
    if (goal(tier).getAttribute('aria-expanded') === 'false') fireEvent.click(goal(tier))
    expect(screen.getByText(new RegExp(TIER_SUMMARY[tier]))).toBeInTheDocument()
    const asks = (slug: string) => sets[tier].has(slug)
    expect(ticks(tier), tier).toEqual([asks('charmander'), asks('gastrodon-east'), asks('pyroar-female')])
    for (const { pokemon } of TIER_EXAMPLES) {
      for (const { slug, name } of pokemon) {
        expect(screen.getByRole('img', { name: asks(slug) ? name : `${name} (not needed)` }), `${tier} ${slug}`).toBeInTheDocument()
      }
    }
    expect(goal(tier).closest('tr')).toHaveTextContent(String(sets[tier].size))
  }
  expect(TIER_EXTRAS['final-form']).toEqual([])
})

test('one goal is open at a time, and another tap closes it', () => {
  render(<GoalTable dataset={dataset} sets={sets} initialTier="living-form" />)
  expect(goal('living-form')).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(goal('living-lite').closest('tr')!.lastElementChild!) // the total: the whole row answers
  expect(goal('living-lite')).toHaveAttribute('aria-expanded', 'true')
  expect(goal('living-form')).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(goal('living-lite'))
  expect(goal('living-lite')).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})

test('with images off the examples are names, the ones not needed crossed out', () => {
  render(
    <SpritesContext.Provider value={false}>
      <GoalTable dataset={dataset} sets={sets} initialTier="final-form" />
    </SpritesContext.Provider>,
  )
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByTitle('Charizard')).not.toHaveClass('line-through')
  expect(screen.getByTitle('Charmander (not needed)')).toHaveClass('line-through')
})

test('before the data arrives the ✓ are there and the totals wait', () => {
  render(<GoalTable dataset={null} sets={null} initialTier="living-form-full" />)
  expect(ticks('living-form-full')).toEqual([true, true, true])
  expect(goal('living-form-full').closest('tr')).toHaveTextContent('…')
  expect(screen.queryByRole('group')).not.toBeInTheDocument()
})
