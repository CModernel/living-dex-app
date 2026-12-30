import { TIERS } from '@cmodernel/living-dex-tiers'
import { TIER_IDS, tierSlugSets, type PokemonDataset, type PokemonEntry, type TierId } from '@living-dex/business-logic'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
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
const others = () => within(screen.getByRole('list', { name: 'Other goals' })).getAllByRole('button')
const other = (tier: TierId) => screen.getByRole('button', { name: TIER_LABELS[tier] })
const growth = () => screen.queryByRole('group', { name: /you still add/ })

test('the final goal of the list is the big one, not its tier; the others stay in the order of their numbers', () => {
  render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form', ['charizard', 'charmander'])} />)
  expect(big()).toHaveAccessibleName('#4 Living Form')
  expect(big()).toHaveTextContent('🎯 Your goal')
  expect(big()).toHaveTextContent('Every evolution, with their forms.')
  expect(big()).toHaveTextContent(`2 / ${sets['living-form'].size} · 33%`)
  expect(others().map((b) => b.getAttribute('aria-labelledby') && document.getElementById(b.getAttribute('aria-labelledby')!)!.textContent)).toEqual([
    '#1 Final Form', '#2 Final Form Full', '#3 Living Lite', '#5 Living Form Full',
  ])
  expect(other('final-form').closest('li')).toHaveTextContent('You are here')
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

test('a tap on another goal brings it to the big card to compare, and "Your goal" stays where it was', () => {
  const scrolled = vi.fn()
  Element.prototype.scrollIntoView = scrolled
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect')
  try {
    render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form')} />)
    fireEvent.click(other('living-form-full'))
    expect(big()).toHaveAccessibleName('#5 Living Form Full')
    expect(big()).not.toHaveTextContent('Your goal')
    expect(other('living-form').closest('li')).toHaveTextContent('🎯 Your goal')
    expect(screen.getByRole('heading', { name: '#5 Living Form Full' })).toHaveFocus()
    expect(scrolled).not.toHaveBeenCalled() // still on screen

    rect.mockReturnValue({ top: -300 } as DOMRect) // a phone, scrolled down to the small cards
    fireEvent.click(other('final-form'))
    expect(big()).toHaveTextContent('You are here')
    expect(scrolled.mock.contexts).toEqual([big()])
  } finally {
    rect.mockRestore()
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})

test('the examples of every goal match its real rules', () => {
  render(<GoalCards dataset={dataset} sets={sets} />)
  for (const tier of TROPHY_TIER_ORDER) {
    if (tier !== 'final-form') fireEvent.click(other(tier))
    expect(big()).toHaveTextContent(TIER_SUMMARY[tier])
    expect(big()).toHaveTextContent(`${sets[tier].size}1 box`)
    for (const { slug, name } of TIER_EXAMPLES.flatMap((e) => e.pokemon)) {
      expect(within(big()).getByRole('img', { name: sets[tier].has(slug) ? name : `${name} (not needed)` }), `${tier} ${slug}`).toBeInTheDocument()
    }
  }
})

test('what is left to add is only what the goal asks for, the tier does not and the list does not have', () => {
  render(<GoalCards dataset={dataset} sets={sets} list={list('final-form', 'living-form', ['charmander'])} />)
  expect(growth()).toHaveAccessibleName('After #1 Final Form you still add')
  const names = () => within(growth()!).getAllByRole('img').map((i) => i.getAttribute('alt'))
  expect(names()).toEqual(['gastrodon-east', 'charmeleon'])
  fireEvent.click(other('living-form-full'))
  expect(names()).toEqual(['pyroar-female', 'gastrodon-east', 'charmeleon'])
  fireEvent.click(other('final-form'))
  expect(growth()).not.toBeInTheDocument()
})

test('without a list the smallest goal is the big one, with no labels or progress', () => {
  render(<GoalCards dataset={dataset} sets={sets} />)
  expect(big()).toHaveAccessibleName('#1 Final Form')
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
