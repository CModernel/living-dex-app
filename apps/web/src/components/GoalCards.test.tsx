import { TIERS } from '@cmodernel/living-dex-tiers'
import { TIER_IDS, tierSlugSets, type PokemonDataset, type PokemonEntry, type TierId } from '@living-dex/business-logic'
import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { SpritesContext } from '../hooks/useSpriteSource'
import { TIER_EXAMPLES, TIER_LABELS, TIER_SUMMARY, TROPHY_TIER_ORDER } from '../lib/tiers'
import { testList } from '../test/seed'
import GoalCards from './GoalCards'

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

const list = (tier: TierId, layoutTier?: TierId, ownedIds: string[] = []) => testList('x', 'Dex', { tier, layoutTier, ownedIds })
const big = () => screen.getByRole('article')
const others = (list = 'Other goals') => within(screen.getByRole('list', { name: list })).getAllByRole('heading').map((h) => h.textContent)
const other = (tier: TierId) => screen.getByRole('heading', { name: TIER_LABELS[tier] }).closest('li')
const growth = () => screen.queryByRole('group', { name: /you still add/ })

test('the final goal of the list is the big one, not its tier; the others stay in the order of their numbers', () => {
  render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form', ['charizard', 'charmander'])} />)
  expect(big()).toHaveAccessibleName('#4 Living Form')
  expect(big()).toHaveTextContent('🎯 Your goal')
  expect(big()).toHaveTextContent('Every evolution, with their forms.')
  expect(big()).toHaveTextContent(`2 / ${sets['living-form'].size} · 33%`)
  expect(others()).toEqual(['#1 Final Form', '#2 Final Form Full', '#3 Living Lite', '#5 Living Form Full'])
  expect(other('final-form')).toHaveTextContent('You are here')
  expect(screen.getAllByText('You are here')).toHaveLength(1)
  expect(screen.getAllByText('🎯 Your goal')).toHaveLength(1)
})

test.each([
  ['the same plan as its tier', 'living-lite'],
  ['no plan decided yet', undefined],
] as const)('a list with %s aims at its own tier', (_, layoutTier) => {
  render(<GoalCards dataset={dataset} sets={sets} list={list('living-lite', layoutTier)} />)
  expect(big()).toHaveAccessibleName('#3 Living Lite')
  expect(big()).toHaveTextContent('🎯 Your goal')
  expect(screen.queryByText('You are here')).not.toBeInTheDocument()
  expect(growth()).not.toBeInTheDocument()
})

test('the cards are not buttons: only picking a list changes the big one (3.114)', () => {
  const { rerender } = render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form')} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  rerender(<GoalCards dataset={dataset} sets={sets} list={list('living-lite', 'living-form-full')} />)
  expect(big()).toHaveAccessibleName('#5 Living Form Full')
  expect(other('living-lite')).toHaveTextContent('You are here')
})

test('the examples of every goal match its real rules, in big and in small', () => {
  for (const goal of TROPHY_TIER_ORDER) {
    const { unmount } = render(<GoalCards dataset={dataset} sets={sets} list={list(goal)} />)
    expect(big()).toHaveTextContent(TIER_SUMMARY[goal])
    expect(big()).toHaveTextContent(`${sets[goal].size}1 box`)
    for (const tier of TROPHY_TIER_ORDER) {
      const card = tier === goal ? big() : other(tier)!
      for (const { slug, name } of TIER_EXAMPLES.flatMap((e) => e.pokemon)) {
        expect(within(card).getByTitle(sets[tier].has(slug) ? name : `${name} (not needed)`), `${tier} ${slug}`).toBeInTheDocument()
      }
    }
    unmount()
  }
})

test('what is left to add is only what the goal asks for, the tier does not and the list does not have', () => {
  const names = () => within(growth()!).getAllByRole('img').map((i) => i.getAttribute('alt'))
  const { rerender } = render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form', ['charmander'])} />)
  expect(growth()).toHaveAccessibleName('After #1 Final Form you still add')
  expect(names()).toEqual(['gastrodon-east', 'charmeleon'])
  rerender(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form-full', ['charmander'])} />)
  expect(names()).toEqual(['pyroar-female', 'gastrodon-east', 'charmeleon'])
})

test('without a list there is no big card, just the five goals in order', () => {
  render(<GoalCards dataset={dataset} sets={sets} />)
  expect(screen.queryByRole('article')).not.toBeInTheDocument()
  expect(others('Goals')).toEqual(TROPHY_TIER_ORDER.map((tier) => TIER_LABELS[tier]))
  expect(screen.queryByText(/Your goal|You are here/)).not.toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})

test('with images off the big card has names, the ones not needed crossed out, and the small ones only their text', () => {
  render(
    <SpritesContext.Provider value={false}>
      <GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-lite')} />
    </SpritesContext.Provider>,
  )
  expect(document.querySelector('img')).toBeNull()
  expect(screen.getAllByTitle('Charmander')).toHaveLength(1)
  expect(screen.getByTitle('Charmander')).not.toHaveClass('line-through')
  expect(screen.getByTitle('Gastrodon (East) (not needed)')).toHaveClass('line-through')
  expect(growth()).toHaveTextContent('charmandercharmeleon')
})

test('before the data arrives the goals are there and the numbers wait', () => {
  render(<GoalCards dataset={null} sets={null} list={list('final-form', 'living-form')} />)
  expect(big()).toHaveAccessibleName('#4 Living Form')
  expect(big()).toHaveTextContent('…')
  expect(others()).toHaveLength(4)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
