import { expect, test, type Locator } from '@playwright/test'
import { mockNetwork, startList, openSidebar } from './fixture'

test.beforeEach(async ({ page }) => {
  await mockNetwork(page)
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)
})

test('header shows the logo and the page has no horizontal scroll', async ({ page }) => {
  await expect(page.getByText('COLLECTION ORGANIZER')).toBeVisible()
  await expect(page.getByRole('banner').getByText('Living', { exact: false }).first()).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.screenshot({ path: 'e2e/results/home.png' })
})

test('only Dex is shown by default, left of the sprite; Types and Box/Slot are hidden', async ({ page }) => {
  const headers = (await page.getByRole('columnheader').allTextContents()).map((t) => t.replace(/[⠿▲▼]/g, '').trim())
  expect(headers).toEqual(['Dex', 'Sprite', 'Name', 'Owned'])
  // 3.92: the number is not cut off, on a phone either.
  const number = page.getByText('0001', { exact: true })
  expect(await number.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: `e2e/results/dex-first-${test.info().project.name}.png` })
  await page.getByText('Columns', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Types' }).check()
  await expect(page.getByText('grass').first()).toBeVisible()
  await page.getByRole('button', { name: 'Reset columns' }).click()
  await expect(page.getByText('grass')).toHaveCount(0)
})

test('trophy case opens over a blurred backdrop, shows tier rows and closes with Escape', async ({ page }) => {
  for (let i = 1; i <= 12; i++) await page.getByRole('checkbox', { name: `Mark Mon ${i} as owned`, exact: true }).check()
  await openSidebar(page)
  const panel = page.getByRole('region', { name: 'Trophies' })
  await expect(panel.getByRole('img').first()).toBeVisible()
  await panel.getByRole('button', { name: 'View all' }).click()
  const dialog = page.getByRole('dialog', { name: 'Trophy case' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('region', { name: '#4 Living Form', exact: true })).toBeVisible()
  const blur = await dialog.evaluate((el) => getComputedStyle(el.parentElement!).backdropFilter)
  expect(blur).toContain('blur')
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'e2e/results/trophy-case.png' })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('the obtained-from button opens a picker of colored game chips and tags a game', async ({ page }, info) => {
  const button = page.getByRole('button', { name: 'Obtained from games for Mon 1', exact: true })
  // Scroll first and let the (async) scroll event land: the picker closes on scroll, by design.
  await button.scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  await button.click()
  const picker = page.getByRole('dialog', { name: /^(Obtained from — )?Mon 1$/ })
  // 3.101: on a phone it is the Pokémon's sheet, not the small picker.
  await expect(picker).toHaveAccessibleName(info.project.use.hasTouch ? 'Mon 1' : /Obtained from/)
  await expect(picker.getByText('Gen 1')).toBeVisible()
  await picker.getByTitle('Red', { exact: true }).click()
  // Pokémon GO (3.46) sits in its own "Mobile" group after the generations.
  await expect(picker.getByText('Mobile')).toBeVisible()
  await picker.getByTitle('Pokémon GO', { exact: true }).click()
  await page.waitForTimeout(150)
  await page.screenshot({ path: 'e2e/results/game-picker.png' })
  await page.keyboard.press('Escape')
  // 3.97: the button shows the games: both badges, or one and "+1" where the column is narrow (3.98).
  await expect(button.getByText('R', { exact: true })).toBeVisible()
  await expect(button.getByText('GO', { exact: true }).or(button.getByText('+1', { exact: true })).filter({ visible: true })).toHaveCount(1)
  await page.screenshot({ path: 'e2e/results/game-tags.png' })
  await expect(page.getByRole('checkbox', { name: 'Mark Mon 1 as owned' })).toBeChecked()
})

// 3.99
test('the game picker shows every game without scrolling, and scrolls only in a window too short for it', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'a phone opens the sheet instead (3.101)')
  const button = page.getByRole('button', { name: 'Obtained from games for Mon 1', exact: true })
  const picker = page.getByRole('dialog', { name: /^(Obtained from — )?Mon 1$/ })
  const table = picker.getByRole('group').first().locator('xpath=../..')
  const hidden = () => table.evaluate((el) => el.scrollHeight - el.clientHeight)
  const open = async () => {
    await button.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    // Not click(): in the tiny window it would first scroll the button from under the sticky bar, which closes the picker.
    await button.dispatchEvent('click')
  }
  await open()
  expect(await hidden()).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1000, height: 200 })
  await open()
  expect(await hidden()).toBeGreaterThan(0)
  const box = (await picker.boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(200)
})

test('"+" opens the tier picker and the new list becomes active', async ({ page }) => {
  await openSidebar(page)
  await page.getByRole('button', { name: 'Create new list' }).click()
  const dialog = page.getByRole('dialog', { name: 'Create new list' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '#1 Final Form', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Plan your boxes' })).toBeVisible()
})

test('the disclaimer is visible in the footer and in Settings, and the page does not overflow', async ({ page }) => {
  await expect(page.getByRole('contentinfo')).toContainText('not affiliated with')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('region', { name: 'About' })).toContainText('independent, unofficial fan-made tool')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.screenshot({ path: 'e2e/results/settings.png' })
})

// 3.26 / 3.32: the search box and the Owned bar stay visible while scrolling, with the table header right below.
test('search and the Owned bar stay visible while scrolling and the search filters rows', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.evaluate(() => window.scrollTo(0, 0))
  const search = page.getByRole('searchbox', { name: 'Search Pokémon' })
  const bar = page.getByRole('progressbar', { name: 'Owned progress' })
  await page.evaluate(() => window.scrollBy(0, 1500))
  await expect(search).toBeInViewport()
  await expect(bar).toBeInViewport()
  const searchBottom = (await search.boundingBox())!.y + (await search.boundingBox())!.height
  const header = page.getByRole('columnheader').first()
  expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(searchBottom - 1)
  await page.screenshot({ path: 'e2e/results/sticky-stack.png' })
  await search.fill('Mon 12')
  await expect(page.getByText('Mon 12', { exact: true })).toBeVisible()
  await expect(page.getByText('Mon 13', { exact: true })).toHaveCount(0)
})

// 3.31: desktop folds the sidebar to a rail; phone shows an accordion header, closed by default.
test('the sidebar folds to a rail on desktop and is an accordion on a phone', async ({ page }, testInfo) => {
  const list = page.getByRole('button', { name: 'Actions for My Living Dex' })
  if (testInfo.project.use.hasTouch) {
    await expect(list).toBeHidden()
    await page.getByRole('button', { name: /^Lists · My Living Dex/ }).click()
    await expect(list).toBeVisible()
    return
  }
  await expect(list).toBeVisible()
  // 3.61: "+" and collapse sit on one row, same size.
  const plus = await page.getByRole('button', { name: 'Create new list' }).boundingBox()
  const fold = await page.getByRole('button', { name: 'Collapse sidebar' }).boundingBox()
  expect(plus!.y).toBeCloseTo(fold!.y, 0)
  expect(plus!.height).toBeCloseTo(fold!.height, 0)
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(list).toBeHidden()
  await expect(page.getByRole('button', { name: 'Switch to My Living Dex' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible() // remembered
  await page.screenshot({ path: 'e2e/results/sidebar-rail.png' })
})

// 3.57: the theme switch cross-fades one page snapshot (View Transitions) instead of transitioning every element.
test('toggling the theme runs a view transition and ends dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('./')
  await page.evaluate(() => {
    const original = document.startViewTransition?.bind(document)
    ;(window as unknown as { transitions: number }).transitions = 0
    if (original) document.startViewTransition = (cb?: () => void) => {
      ;(window as unknown as { transitions: number }).transitions++
      return original(cb as never)
    }
  })
  await page.getByRole('button', { name: /dark|light/i }).first().click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  expect(await page.evaluate(() => (window as unknown as { transitions: number }).transitions)).toBe(1)
  expect(await page.evaluate(() => document.querySelectorAll('html.theme-fade').length)).toBe(0)
})

// 3.81: on a short screen the dialog content scrolls but its buttons stay pinned to the bottom edge.
test('dialog buttons stay visible on a short screen while the content scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 330 })
  await openSidebar(page)
  await page.getByRole('button', { name: 'Actions for My Living Dex' }).click()
  await page.getByRole('menuitem', { name: 'Edit My Living Dex' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit list' })
  const overflows = await dialog.evaluate((el) => el.scrollHeight > el.clientHeight)
  expect(overflows).toBe(true)
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'e2e/results/dialog-short-screen.png' })
})

// 3.22: phone-width checks (they also run on desktop, where they must hold too).
test('with every column on, the Owned cell keeps its checkbox and game button on screen', async ({ page }) => {
  await page.getByText('Columns', { exact: true }).click()
  for (const box of await page.locator('details', { hasText: 'Columns' }).getByRole('checkbox').all()) await box.check()
  await page.getByText('Columns', { exact: true }).click()
  const width = await page.evaluate(() => window.innerWidth)
  const button = page.getByRole('button', { name: 'Obtained from games for Mon 1', exact: true })
  const buttonBox = (await button.boundingBox())!
  expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(width)
  await page.getByRole('checkbox', { name: 'Mark Mon 1 as owned' }).check()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  // 3.97: tagged games never spill out of the cell.
  await button.click()
  const picker = page.getByRole('dialog', { name: /^(Obtained from — )?Mon 1$/ })
  for (const game of ['Red', 'Gold', 'Scarlet']) await picker.getByTitle(game, { exact: true }).click()
  await page.keyboard.press('Escape')
  const cell = (await page.locator('td').filter({ has: button }).boundingBox())!
  const tagged = (await button.boundingBox())!
  expect(tagged.x + tagged.width).toBeLessThanOrEqual(cell.x + cell.width)
  if (width < 640) await expect(page.getByRole('note')).toHaveText(/Too many columns/)
  await page.screenshot({ path: `e2e/results/all-columns-${width}.png` })
})

test('the Columns and Filters panels open inside the screen', async ({ page }) => {
  const width = await page.evaluate(() => window.innerWidth)
  for (const name of ['Columns', 'Filters']) {
    await page.getByText(name, { exact: true }).click()
    const panel = (await page.locator('details', { hasText: name }).locator('div').first().boundingBox())!
    expect(panel.x).toBeGreaterThanOrEqual(0)
    expect(panel.x + panel.width).toBeLessThanOrEqual(width)
    await page.getByText(name, { exact: true }).click()
  }
})

// 3.106
test('Columns and Filters close with a tap outside, which never marks a Pokémon', async ({ page }) => {
  const panels = page.locator('details[open]')
  const press = async (x: number, y: number) => (test.info().project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const height = await page.evaluate(() => window.innerHeight)
  for (const [name, view] of [['Columns', 'table'], ['Filters', 'table'], ['Filters', 'grid']]) {
    await page.getByRole('button', { name: `Switch to ${view} view` }).click()
    await page.getByText(name, { exact: true }).click()
    await expect(panels).toHaveCount(1)
    // On a phone the panel covers the list until it is scrolled, which leaves the panel open.
    await page.evaluate(() => window.scrollBy(0, 300))
    await expect(panels).toHaveCount(1)
    // The lowest Pokémon on screen that the panel does not cover.
    const spot = await page.evaluate(
      ([bottom, kind]) => {
        for (const el of [...document.querySelectorAll(kind === 'grid' ? '[data-press-slug] button' : 'tr[data-press-slug] input')].reverse()) {
          const r = el.getBoundingClientRect()
          const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
          if (r.width && y > 0 && y < Number(bottom) && document.elementFromPoint(x, y)?.closest('button, input') === el) return { x, y }
        }
        return null
      },
      [height, view] as const,
    )
    expect(spot, `${name} in the ${view}`).not.toBeNull()
    await press(spot!.x, spot!.y)
    await expect(panels).toHaveCount(0)
    await expect(page.getByText(/^0 \/ 40 owned/)).toBeVisible()
    await press(spot!.x, spot!.y) // the panel is gone: now it does mark it
    await expect(page.getByText(/^1 \/ 40 owned/)).toBeVisible()
    await press(spot!.x, spot!.y)
    await expect(page.getByText(/^0 \/ 40 owned/)).toBeVisible()
  }
  await page.getByText('Filters', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Hide non-regional forms' }).check()
  await expect(panels).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(panels).toHaveCount(0)
})

test('Filters opens right under its button and every game in it can be reached', async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 100))
  const button = page.getByText('Filters', { exact: true })
  await button.click()
  const panel = page.locator('details[open] > div')
  const gap = async () => (await panel.boundingBox())!.y - (await button.boundingBox())!.y - (await button.boundingBox())!.height
  expect(await gap()).toBeGreaterThanOrEqual(0)
  expect(await gap()).toBeLessThan(12)
  // By hand: the list of games to its end, then the page.
  await panel.evaluate((el) => [el, ...el.querySelectorAll('*')].forEach((e) => (e.scrollTop = e.scrollHeight)))
  const last = panel.getByRole('checkbox').last()
  const bottom = async () => (await last.boundingBox())!.y + (await last.boundingBox())!.height
  await page.evaluate(() => window.scrollBy(0, 300))
  expect(await bottom()).toBeLessThanOrEqual(await page.evaluate(() => window.innerHeight))
})

// 3.116: with a third button, Filters wrapped below on a narrow phone and an open menu covered it.
test('the toolbar menus stay on one line, so each can be opened from another', async ({ page }) => {
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 800 })
    for (const name of ['Columns', 'Owned', 'Filters', 'Columns']) {
      await page.locator('summary', { hasText: name }).click({ timeout: 5000 })
      await expect(page.locator('details[open] > summary')).toHaveText([name])
      const panel = (await page.locator('details[open] > div').boundingBox())!
      expect(panel.x, `${name} at ${width}`).toBeGreaterThanOrEqual(0)
      expect(panel.x + panel.width, `${name} at ${width}`).toBeLessThanOrEqual(width)
    }
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}`).toBeLessThanOrEqual(0)
  }
})

// 3.116
test('the Owned filter shows only what was obtained in the picked games', async ({ page }, info) => {
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    const [list] = Object.values<Record<string, unknown>>(state.lists)
    Object.assign(list, { ownedIds: ['mon-1', 'mon-2', 'mon-3', 'mon-4'], ownedGames: { 'mon-1': ['yellow'], 'mon-2': ['yellow', 'gold'], 'mon-3': ['gold'] } })
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  await page.reload()
  const press = (target: Locator) => (info.project.use.hasTouch ? target.tap() : target.click())
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(40)
  await press(page.locator('summary', { hasText: 'Owned' }))
  const panel = page.locator('details[open] > div')
  await press(panel.getByTitle('Yellow'))
  await expect(rows).toHaveCount(2)
  await press(panel.getByTitle('Gold'))
  await expect(rows).toHaveCount(3)
  await press(panel.getByText('All of these games'))
  await expect(rows).toHaveCount(1)
  const box = (await panel.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  await page.screenshot({ path: `e2e/results/owned-filter-${info.project.name}.png` })
  await page.keyboard.press('Escape')
  const note = page.getByRole('status').filter({ hasText: '1 obtained in Yellow and Gold' })
  await expect(note).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('4 / 40 owned')).toBeVisible()
  await press(note.getByRole('button', { name: 'Show all' }))
  await expect(rows).toHaveCount(40)
})

test('a search with no results says so, inside the screen', async ({ page }) => {
  const width = await page.evaluate(() => window.innerWidth)
  await page.getByRole('searchbox').fill('a name that is long and that no Pokémon has at all')
  const note = page.getByRole('status').filter({ hasText: 'No Pokémon found for' })
  await expect(note).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({ path: `e2e/results/search-empty-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(note).toHaveCount(0)
  await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
})

test('Dashboard, Lists and Settings have no horizontal scroll', async ({ page }) => {
  for (const path of ['dashboard', 'lists', 'settings']) {
    await page.goto(`./${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
  }
})

// 3.90
test('the logo goes back Home', async ({ page }) => {
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await page.getByRole('link', { name: 'Living Dex', exact: true }).click()
  await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
})

// 3.89: real touch input, with the flag iOS sets for an app opened from the home screen.
test('iOS home screen app: pulling down from the top reloads the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'touch only')
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.reload()
  await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
  await page.evaluate(() => ((window as unknown as { before: boolean }).before = true))
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 300, y }] })
  await touch('touchStart', 30)
  for (let y = 50; y <= 210; y += 20) await touch('touchMove', y)
  await expect(page.getByText('Release to refresh')).toBeVisible()
  await page.screenshot({ path: 'e2e/results/pull-to-refresh.png' })
  await touch('touchEnd')
  await expect.poll(() => page.evaluate(() => 'before' in window).catch(() => true)).toBe(false)
  await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
})

// 3.94: a phone that reports space taken by its status bar (Chromium has none, so the CSS variable stands in for it).
test('nothing sits under the phone status bar, at the top or scrolled', async ({ page }) => {
  await page.addStyleTag({ content: ':root { --safe-top: 59px !important; }' })
  const top = async (target: Locator) => (await target.boundingBox())!.y
  expect(await top(page.getByRole('link', { name: 'Living Dex', exact: true }))).toBeGreaterThanOrEqual(59)
  await page.evaluate(() => window.scrollBy(0, 1200))
  const search = page.getByRole('searchbox')
  await expect.poll(async () => Math.round(await top(search))).toBeLessThan(80)
  expect(await top(search)).toBeGreaterThanOrEqual(59)
  const header = page.getByRole('columnheader').first()
  const bar = (await search.boundingBox())!
  expect(await top(header)).toBeGreaterThan(bar.y + bar.height)
})
