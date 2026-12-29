import type { PokemonDataset } from '@living-dex/business-logic'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import BoxGrid from './BoxGrid'

const entry = (slug: string, i: number) => ({ slug, name: `Mon ${slug}`, dex: `00${i}`, sortIndex: i, sprites: { id: String(i) } })
const slugs = Array.from({ length: 33 }, (_, i) => `m${i}`)
const dataset = {
  sprite: { baseUrl: 'https://x/', variants: { front_default: '' } },
  pokemon: Object.fromEntries(slugs.map((s, i) => [s, entry(s, i)])),
} as unknown as PokemonDataset
const boxes = [slugs.slice(0, 30), slugs.slice(30)]

function renderGrid(props: Partial<Parameters<typeof BoxGrid>[0]> = {}) {
  const onToggle = vi.fn()
  render(
    <BoxGrid
      dataset={dataset}
      boxes={boxes}
      inTier={new Set(slugs.filter((s) => s !== 'm1'))} // m1 is a reserved future slot
      visible={new Set(slugs.filter((s) => s !== 'm1' && s !== 'm2'))} // m2 hidden by a filter
      ownedIds={new Set(['m0', 'm31'])}
      onToggle={onToggle}
      matches={null}
      ownedGames={undefined}
      onOpenSheet={() => {}}
      {...props}
    />,
  )
  return onToggle
}

test('one card per box, 30 positions each, with owned/total per box', () => {
  renderGrid()
  const box1 = screen.getByRole('region', { name: 'Box 1' })
  const box2 = screen.getByRole('region', { name: 'Box 2' })
  expect(within(box1).getByRole('heading')).toHaveTextContent('Box 11/29')
  expect(within(box2).getByRole('heading')).toHaveTextContent('Box 21/3')
  expect(box2.querySelector('.grid')!.children).toHaveLength(30)
})

test('tapping a slot toggles owned, also outside the tier (3.88); filtered slots are inert', () => {
  const onToggle = renderGrid()
  expect(screen.getByRole('button', { name: 'Mark Mon m0 as owned' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Mark Mon m3 as owned' }))
  expect(onToggle).toHaveBeenCalledWith('m3')
  fireEvent.click(screen.getByRole('button', { name: 'Mark Mon m1 as owned (outside your tier)' }))
  expect(onToggle).toHaveBeenCalledWith('m1')
  expect(screen.getByRole('img', { name: 'Mon m2 (hidden by filters)' })).toBeInTheDocument()
})

test('slots outside the tier show the Pokémon in darkened black and white until owned (3.54/3.55/3.88)', () => {
  renderGrid()
  const reserved = screen.getByRole('button', { name: 'Mark Mon m1 as owned (outside your tier)' })
  expect(reserved.querySelector('img')).not.toBeNull()
  expect(reserved.className).toContain('grayscale')
})

test('an owned slot outside the tier is in colour and does not count in the box', () => {
  renderGrid({ ownedIds: new Set(['m1']) })
  expect(screen.getByRole('button', { name: 'Mark Mon m1 as owned (outside your tier)' }).className).not.toContain('grayscale')
  expect(within(screen.getByRole('region', { name: 'Box 1' })).getByRole('heading')).toHaveTextContent('Box 10/29')
})

test('the games of an owned tile open its sheet without toggling owned; no game, no button (3.87/3.95)', () => {
  const onOpenSheet = vi.fn()
  const onToggle = renderGrid({ ownedGames: { m0: ['red', 'gold', 'x'], m3: ['red'] }, onOpenSheet })
  const games = screen.getByRole('button', { name: /^Obtained from games/ }) // only m0: m31 has no game, m3 is not owned
  expect(games).toHaveAttribute('title', 'Obtained from: Red, Gold, X')
  expect(games).toHaveTextContent('+1')
  fireEvent.click(games)
  expect(onOpenSheet).toHaveBeenCalledExactlyOnceWith('m0')
  expect(onToggle).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Mark Mon m31 as owned' })).toHaveTextContent('0031')
})

test('a slot got from an owned relative is amber, says from which, and the box counts it apart (3.104)', () => {
  const onToggle = renderGrid({ coverage: new Map([['m3', 'm1'], ['m32', 'm1']]) })
  const tile = screen.getByRole('button', { name: 'Mark Mon m3 as owned (via Mon m1)' })
  expect(tile).toHaveAttribute('aria-pressed', 'false')
  expect(tile.className).toContain('amber')
  fireEvent.click(tile)
  expect(onToggle).toHaveBeenCalledWith('m3')
  expect(within(screen.getByRole('region', { name: 'Box 1' })).getByRole('heading')).toHaveTextContent('Box 11/29 +1')
})
