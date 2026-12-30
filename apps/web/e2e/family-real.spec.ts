import { expect, test, type Locator, type Page } from '@playwright/test'
import { DEFAULT_USER_STATE, familyCoverage, familyIndex, type ListSettings, type PokemonDataset, type TierId } from '@living-dex/business-logic'
import { TIERS } from '@cmodernel/living-dex-tiers'
import { readFileSync } from 'node:fs'
import { openSidebar } from './fixture'

// Big pages: loading them takes its time on a busy machine.
test.describe.configure({ timeout: 60_000 })

// 3.104 with the 1387 real Pokémon, as the app gets them (public/data, written by `npm run data`). family.spec.ts has
// the small made-up families; the rules themselves are tested in business-logic and in the organizer.
const dataset = JSON.parse(readFileSync('public/data/v2/living-form-full-data.json', 'utf8')) as PokemonDataset
const all = Object.values(dataset.pokemon)
const nameOf = (slug: string) => dataset.pokemon[slug].name

type Start = { tier?: TierId; layoutTier?: TierId; ownedIds?: string[]; settings?: ListSettings; darkMode?: 'light' | 'dark' }
async function open(page: Page, { tier = 'final-form', layoutTier = tier, ownedIds = [], settings, darkMode = 'light' }: Start) {
  const list = {
    id: 'real', name: 'Real', createdAt: '2026-01-01T00:00:00.000Z', dataVersion: 'v1', variant: 'normal', filter: {},
    tier, layoutTier, ownedIds, settings: { countFamily: true, ...settings },
  }
  const state = { ...DEFAULT_USER_STATE, lists: { real: list }, activeListId: 'real', preferences: { ...DEFAULT_USER_STATE.preferences, darkMode } }
  await page.route(/\.(png|gif|webp)(\?.*)?$/, (route) => route.abort())
  // A page of the same site without the app running, so it can't write its own state over this one.
  await page.goto('./manifest.webmanifest')
  await page.evaluate((s) => localStorage.setItem('living-dex:user-state', JSON.stringify(s)), state)
  await page.goto('./')
  await expect(progress(page)).toBeVisible({ timeout: 20_000 }) // 1387 rows
}
const progress = (page: Page) => page.getByText(/^\d+ \/ \d+ owned/)
const tick = (page: Page, slug: string) => page.getByRole('checkbox', { name: `Mark ${nameOf(slug)} as owned`, exact: true })
const rowOf = (page: Page, slug: string) => page.locator(`tr[data-press-slug="${slug}"]`)
const tile = (page: Page, slug: string) => page.locator(`[data-press-slug="${slug}"]`).getByRole('button').first()
const press = (target: Locator) => (test.info().project.use.hasTouch ? target.tap() : target.click())

/** Everything on screen marked as "via" something, read from the page in one go. */
const marked = (page: Page, view: 'table' | 'grid') =>
  page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)]
        .filter((el) => /^Counts via|· via /.test(el.getAttribute('title') ?? ''))
        .map((el) => el.closest('[data-press-slug]')!.getAttribute('data-press-slug')!)
        .sort(),
    view === 'table' ? 'tr[data-press-slug] input' : 'div[data-press-slug] button',
  )

const CASES: { owned: string[]; tier?: TierId; gives: string[] }[] = [
  { owned: ['ivysaur'], gives: ['venusaur'] },
  { owned: ['venusaur-f'], gives: ['venusaur'] },
  { owned: ['pichu'], gives: ['raichu'] }, // not the Alolan one
  { owned: ['pikachu-alola-cap'], gives: [] },
  { owned: ['pikachu-alola-cap'], tier: 'living-lite', gives: ['pikachu'] },
  // A list with the caps wants each one: the plain Pikachu doesn't count for them, nor they for each other.
  { owned: ['pikachu', 'pikachu-hoenn-cap'], tier: 'living-form', gives: ['pichu', 'raichu'] },
  { owned: ['eevee'], gives: ['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon', 'sylveon'] },
  { owned: ['vaporeon'], gives: ['jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon', 'sylveon'] },
  { owned: ['cosmog'], gives: ['solgaleo'] },
  { owned: ['cosmog', 'cosmoem'], gives: ['solgaleo', 'lunala'] },
  { owned: ['flabebe-red', 'floette-blue'], gives: ['florges-red'] }, // not the Eternal Flower
  { owned: ['ursaring'], gives: ['ursaluna'] },
  { owned: ['meltan'], gives: ['melmetal'] },
  { owned: ['farfetchd-galar'], gives: ['sirfetchd'] },
  { owned: ['basculin-white-striped'], tier: 'final-form-full', gives: ['basculegion-male'] },
  { owned: ['basculin-blue-striped'], tier: 'living-lite', gives: [] },
]
test('each real family marks exactly what it gives', async ({ page }) => {
  test.setTimeout(120_000)
  for (const { owned, tier, gives } of CASES) {
    await open(page, { tier, ownedIds: owned })
    expect(await marked(page, 'table'), owned.join(' + ')).toEqual([...gives].sort())
    await expect(progress(page)).toContainText(`+${gives.length} via family`)
  }
})

for (const tier of Object.keys(TIERS) as TierId[]) {
  test(`${tier}: a big collection shows the same in the table and in the grid as the rules say`, async ({ page }) => {
    const ownedIds = all.filter((e, i) => (i * 7919) % 11 === 0 || (e.evolvesTo && i % 2)).map((e) => e.slug)
    const inTier = new Set(all.filter(TIERS[tier].predicate).map((e) => e.slug))
    const coverage = familyCoverage(familyIndex(dataset, inTier), new Set(ownedIds))
    const expected = [...coverage.keys()].sort()
    expect(expected.length).toBeGreaterThan(50)
    await open(page, { tier, ownedIds })
    expect(await marked(page, 'table')).toEqual(expected)
    const ownedInTier = ownedIds.filter((slug) => inTier.has(slug)).length
    await expect(progress(page)).toHaveText(`${ownedInTier} / ${inTier.size} owned · +${expected.length} via family`)
    await page.getByRole('button', { name: 'Switch to grid view' }).click()
    await expect(page.getByRole('region', { name: 'Box 1', exact: true })).toBeVisible()
    expect(await marked(page, 'grid')).toEqual(expected)
    await expect(progress(page)).toHaveText(`${ownedInTier} / ${inTier.size} owned · +${expected.length} via family`)
  })
}

test('marking and unmarking by hand, a reload, and the checkbox off', async ({ page }) => {
  await open(page, {})
  await press(tick(page, 'bulbasaur'))
  await expect(rowOf(page, 'venusaur')).toContainText('via Bulbasaur')
  await press(tick(page, 'venusaur'))
  await expect(tick(page, 'venusaur')).toBeChecked()
  await expect(rowOf(page, 'venusaur')).not.toContainText('via')
  await press(tick(page, 'venusaur'))
  await expect(rowOf(page, 'venusaur')).toContainText('via Bulbasaur')
  await page.reload()
  await expect(progress(page)).toBeVisible({ timeout: 20_000 }) // as in open()
  await expect(rowOf(page, 'venusaur')).toContainText('via Bulbasaur')
  await expect(tick(page, 'venusaur')).not.toBeChecked()
  await press(page.getByRole('checkbox', { name: 'Count evolution family' }))
  await expect(rowOf(page, 'bulbasaur')).toHaveCount(0)
  await expect(progress(page)).toHaveText('0 / 604 owned')
  await page.reload()
  await expect(progress(page)).toHaveText('0 / 604 owned', { timeout: 20_000 })
})

test('the sheet: marking Eevee there turns its whole family amber', async ({ page }) => {
  await open(page, { settings: { viewMode: 'grid' } })
  await tile(page, 'umbreon').scrollIntoViewIfNeeded()
  await tile(page, 'umbreon').click({ button: 'right' })
  const sheet = page.getByRole('dialog', { name: 'Umbreon' })
  const family = sheet.getByRole('region', { name: 'Family' })
  await expect(family.getByRole('button')).toHaveCount(8)
  const eevee = family.getByRole('button', { name: 'Mark Eevee as owned' })
  await eevee.scrollIntoViewIfNeeded()
  const before = await eevee.boundingBox()
  await press(eevee)
  await expect(sheet.getByText('Counts via Eevee')).toBeVisible()
  expect(await eevee.boundingBox()).toEqual(before) // nothing moves under the finger: a second tap undoes the first
  await expect(family.getByRole('button', { name: 'Mark Eevee as owned' })).toHaveAttribute('aria-pressed', 'true')
  await expect(family.getByRole('button', { name: 'Mark Sylveon as owned' })).toHaveAttribute('aria-pressed', 'false')
  await page.screenshot({ path: `e2e/results/family-real-sheet-${test.info().project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(tile(page, 'umbreon')).toHaveAccessibleName('Mark Umbreon as owned (via Eevee)')
})

test('the sheet on a phone on its side: the picture and the button stay in view while the games scroll', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 340 })
  await open(page, { ownedIds: ['ivysaur'], settings: { viewMode: 'grid' } })
  await tile(page, 'venusaur').scrollIntoViewIfNeeded()
  await tile(page, 'venusaur').click({ button: 'right' })
  const sheet = page.getByRole('dialog', { name: 'Venusaur' })
  const parts = [sheet.locator('img').first(), sheet.getByRole('heading', { name: /Venusaur/ }), sheet.getByRole('button', { name: 'Mark as owned' })]
  for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: `e2e/results/family-real-sheet-side-${test.info().project.name}.png` })
  await sheet.getByText('Pokémon GO').last().scrollIntoViewIfNeeded()
  for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 })
})

test('everything works with the keyboard alone', async ({ page }) => {
  await open(page, { settings: { countFamily: false } })
  await page.getByRole('checkbox', { name: 'Count evolution family' }).focus()
  await page.keyboard.press('Space')
  await expect(rowOf(page, 'ivysaur')).toBeVisible()
  await tick(page, 'ivysaur').focus()
  await page.keyboard.press('Space')
  await expect(tick(page, 'ivysaur')).toBeChecked()
  await expect(rowOf(page, 'venusaur')).toContainText('via Ivysaur')
})

for (const darkMode of ['light', 'dark'] as const) {
  test(`${darkMode}: amber is told apart from owned, and its text can be read`, async ({ page }) => {
    await open(page, { darkMode, ownedIds: ['ivysaur', 'charizard'] })
    const look = await page.evaluate(() => {
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      // Paints the colours one over the other, so transparent ones come out as they are seen.
      const seen = (...colors: string[]) => {
        canvas.clearRect(0, 0, 1, 1)
        for (const color of colors) {
          canvas.fillStyle = color
          canvas.fillRect(0, 0, 1, 1)
        }
        return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const backgrounds = (el: Element | null): string[] => (el ? [...backgrounds(el.parentElement), getComputedStyle(el).backgroundColor] : ['white'])
      const light = (rgb: number[]) => {
        const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const contrast = (el: Element) => {
        const back = backgrounds(el)
        const [a, b] = [light(seen(...back)), light(seen(...back, getComputedStyle(el).color))].sort((x, y) => y - x)
        return (a + 0.05) / (b + 0.05)
      }
      const row = (slug: string) => document.querySelector(`tr[data-press-slug="${slug}"]`)!
      const withText = (root: Element, text: RegExp) => [...root.querySelectorAll('*')].filter((el) => text.test(el.textContent!)).at(-1)!
      return {
        covered: seen(...backgrounds(row('venusaur'))),
        owned: seen(...backgrounds(row('charizard'))),
        plain: seen(...backgrounds(row('blastoise'))),
        via: contrast(withText(row('venusaur'), /via Ivysaur/)),
        progress: contrast(withText(document.body, /via family/)),
      }
    })
    const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
    expect(apart(look.covered, look.owned)).toBeGreaterThan(15)
    expect(apart(look.covered, look.plain)).toBeGreaterThan(15)
    expect(look.via).toBeGreaterThan(4.5)
    expect(look.progress).toBeGreaterThan(4.5)
    await page.screenshot({ path: `e2e/results/family-real-${darkMode}-${test.info().project.name}.png` })
  })
}

test('on the narrowest phone nothing sticks out', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  // The longest texts: hundreds owned and hundreds more through the family.
  const ownedIds = all.filter((_, i) => i % 3 === 0).map((e) => e.slug)
  for (const viewMode of ['table', 'grid'] as const) {
    await open(page, { ownedIds, settings: { viewMode } })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    const box = (await progress(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
  }
  // The longest tier names (3.112).
  await open(page, { tier: 'living-form', layoutTier: 'living-form-full' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  for (const name of ['Tier', 'Plan']) {
    const box = (await page.getByRole('combobox', { name, exact: true }).boundingBox())!
    expect(box.x + box.width, name).toBeLessThanOrEqual(320 - 16)
  }
  await page.screenshot({ path: `e2e/results/family-real-320-${test.info().project.name}.png` })
})

test('each option says what it does in a few words, inside the screen (3.110)', async ({ page }, info) => {
  const touch = !!info.project.use.hasTouch
  if (touch) await page.setViewportSize({ width: 320, height: 700 })
  await open(page, { layoutTier: 'living-form' })
  for (const [name, text] of [
    ['Show future slots', 'Also lists the Pokémon your plan adds.'],
    ['Count evolution family', 'Counts what you can evolve or breed from yours.'],
  ]) {
    const hint = page.getByRole('tooltip').filter({ hasText: text })
    const about = page.getByRole('button', { name: `About "${name}"` })
    const box = page.getByRole('checkbox', { name })
    const before = await box.isChecked()
    await expect(hint).toHaveCount(0)
    if (touch) await about.tap()
    else await box.hover()
    await expect(hint).toBeVisible()
    if (!touch) await about.click() // the mouse is already over it: a click must not hide it
    await expect(hint).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await page.screenshot({ path: `e2e/results/hint-${name.split(' ')[0]}-${info.project.name}.png` })
    if (touch) await page.touchscreen.tap(160, 20)
    else await page.mouse.move(5, 5)
    await expect(hint).toHaveCount(0)
    expect(await box.isChecked()).toBe(before)
  }
})

test('Lists page: picking a list shows its goal in big, with examples that match the real rules, and nothing else moves the goals (3.113, 3.114)', async ({ page }, info) => {
  const touch = Boolean(info.project.use.hasTouch)
  if (touch) await page.setViewportSize({ width: 320, height: 700 })
  const ownedIds = ['pikachu', 'venusaur', 'venusaur-f']
  await open(page, { tier: 'final-form', layoutTier: 'living-form', ownedIds })
  // One more list for each of the other goals, all on tier #1.
  await page.goto('./manifest.webmanifest')
  await page.evaluate((plans) => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    for (const layoutTier of plans) state.lists[layoutTier] = { ...state.lists.real, id: layoutTier, name: `to ${layoutTier}`, layoutTier }
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  }, ['final-form', 'final-form-full', 'living-lite', 'living-form-full'])
  await page.goto('./lists')
  const asks = (tier: TierId, slug: string) => TIERS[tier].predicate(dataset.pokemon[slug])
  const total = (tier: TierId) => all.filter((e) => TIERS[tier].predicate(e)).length
  const row = page.getByRole('listitem').filter({ hasText: 'Real' })
  await expect(row).toContainText(new RegExp(`#1 Final Form.*#4 Living Form.*1 / ${total('final-form')}.*2 / ${total('living-form')}`)) // the ♀ isn't asked for

  const goals = page.getByRole('region', { name: 'Goals' })
  const big = goals.getByRole('article')
  for (const [tier, name] of [
    ['living-form', '#4 Living Form'], ['living-form-full', '#5 Living Form Full'], ['living-lite', '#3 Living Lite'],
    ['final-form-full', '#2 Final Form Full'], ['final-form', '#1 Final Form'],
  ] as const) {
    if (tier !== 'living-form') await press(page.getByRole('button', { name: `to ${tier}`, exact: true })) // 'Real' is picked already
    await expect(big.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(big.getByText('Your goal')).toHaveCount(1)
    await expect(goals.getByText('You are here')).toHaveCount(tier === 'final-form' ? 0 : 1)
    const before = await goals.innerText()
    await press(goals.getByRole('listitem').last())
    expect(await goals.innerText(), 'a tap on a small card changes nothing').toBe(before)
    await expect(big).toContainText(`${total(tier)}${Math.ceil(total(tier) / 30)} boxes`)
    await expect(big).toContainText(`${ownedIds.filter((slug) => asks(tier, slug)).length} / ${total(tier)}`)
    for (const [slug, label] of [['charmander', 'Charmander'], ['charizard', 'Charizard'], ['gastrodon-west', 'Gastrodon (West)'], ['gastrodon-east', 'Gastrodon (East)'], ['pyroar-male', 'Pyroar ♂'], ['pyroar-female', 'Pyroar ♀']]) {
      const examples = big.getByRole('group', { name: /^(Evolutions|Forms|Male & female)$/ })
      await expect(examples.getByRole('img', { name: asks(tier, slug) ? label : `${label} (not needed)`, exact: true }), `${name} ${slug}`).toHaveCount(1)
    }
    const growth = await big.getByRole('group', { name: 'After #1 Final Form you still add' }).getByRole('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('alt')!))
    expect(growth.length, name).toBe(tier === 'final-form' ? 0 : 9)
    for (const added of growth) {
      expect(all.some((e) => e.name === added && asks(tier, e.slug) && !asks('final-form', e.slug) && !ownedIds.includes(e.slug)), `${name}: ${added}`).toBe(true)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), name).toBeLessThanOrEqual(0)
  }
})

test('every tier name on screen has its number, and the numbers follow the size (3.112)', async ({ page }, info) => {
  const order: TierId[] = ['final-form', 'final-form-full', 'living-lite', 'living-form', 'living-form-full']
  const sizes = order.map((tier) => all.filter(TIERS[tier].predicate).length)
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b))

  // Checks all the text a person can read or hear: also closed menus, labels and tooltips.
  const check = async (where: string, ...expected: string[]) => {
    const texts = await page.evaluate(() => [
      ...[...document.querySelectorAll('body *')].flatMap((el) => [...el.childNodes].filter((n) => n.nodeType === 3).map(() => el.textContent!)),
      ...[...document.querySelectorAll('[aria-label], [title]')].flatMap((el) => [el.getAttribute('aria-label') ?? '', el.getAttribute('title') ?? '']),
    ])
    expect(texts.filter((t) => t.length < 400 && /(?<!#[1-5] )(Final Form|Living Lite|Living Form)/.test(t)), where).toEqual([])
    for (const name of expected) expect(texts.some((t) => t.includes(name)), `${where}: ${name}`).toBe(true)
    await page.screenshot({ path: `e2e/results/numbers-${where}-${info.project.name}.png` })
  }
  const everyName = ['#1 Final Form', '#2 Final Form Full', '#3 Living Lite', '#4 Living Form', '#5 Living Form Full']

  await open(page, { layoutTier: 'living-form', ownedIds: all.filter(TIERS['final-form'].predicate).map((e) => e.slug) })
  await expect(page.getByText('#1 Final Form complete!')).toBeVisible()
  await check('home', ...everyName, 'Advance to #4 Living Form')
  await openSidebar(page)
  await page.getByRole('region', { name: 'Trophies' }).getByRole('button', { name: 'View all' }).click()
  await expect(page.getByRole('dialog', { name: 'Trophy case' })).toBeVisible()
  await check('trophies', ...everyName, '#1 Final Form 100% (earned)')
  await page.keyboard.press('Escape')
  await page.getByRole('combobox', { name: 'Tier' }).selectOption('living-form-full')
  await expect(page.getByRole('dialog', { name: 'Change tier' })).toBeVisible()
  await check('change-tier', 'Switch to #5 Living Form Full?')

  await page.goto('./dashboard')
  await expect(page.getByText(/#1 Final Form · 604/)).toBeVisible()
  await check('dashboard')
  await page.goto('./lists')
  await expect(page.getByRole('listitem').filter({ hasText: 'Real' })).toContainText('#1 Final Form')
  await check('lists', ...everyName)
  await page.getByRole('button', { name: 'Create new list' }).click()
  await check('new-list', ...everyName)
  // The list a goal creates gets its plain name: the number would be wrong after a change of tier.
  await page.getByRole('dialog').getByRole('button', { name: '#3 Living Lite', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: /^Living Lite/ })).toContainText('#3 Living Lite')
})
