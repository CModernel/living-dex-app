import { expect, test, type Locator } from '@playwright/test'
import { mockNetwork, startList } from './fixture'

// 3.18: HOME-style boxes (6 × 5) numbered by the box plan.
for (const scheme of ['light', 'dark'] as const) {
  test(`grid view (${scheme}): boxes of 30, mark from the grid, reflected in the table`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await mockNetwork(page)
    await page.goto('./')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await startList(page)

    await page.getByRole('button', { name: 'Switch to grid view' }).click()
    const box1 = page.getByRole('region', { name: 'Box 1' })
    await expect(box1).toBeVisible()
    await expect(page.getByRole('region', { name: 'Box 2' })).toContainText('0/10')
    await box1.getByRole('button', { name: 'Mark Mon 3 as owned' }).click()
    await expect(box1.getByRole('heading')).toContainText('1/30')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    await page.screenshot({ path: `e2e/results/grid-${scheme}.png` })

    await page.getByRole('button', { name: 'Switch to table view' }).click()
    await expect(page.getByRole('checkbox', { name: 'Mark Mon 3 as owned', exact: true })).toBeChecked()
  })
}

// 3.36: view settings belong to each list.
test('each list keeps its own view (grid on one, table on the other) across a reload', async ({ page }) => {
  await mockNetwork(page)
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)
  await page.getByRole('button', { name: 'Switch to grid view' }).click()
  await expect(page.getByRole('region', { name: 'Box 1' })).toBeVisible()

  // A second list starts in the table.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    const [first] = Object.values<{ id: string }>(state.lists)
    const id = 'second'
    state.lists[id] = { ...state.lists[first.id], id, name: 'Second', settings: undefined, createdAt: '2099-01-01T00:00:00.000Z' }
    state.activeListId = id
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  await page.reload()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Box 1' })).toHaveCount(0)

  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    state.activeListId = Object.keys(state.lists).find((id) => id !== 'second')
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  await page.reload()
  await expect(page.getByRole('region', { name: 'Box 1' })).toBeVisible()
})

// 3.51 / 3.52 / 3.53: toolbar layout.
test('the view toggle does not move; Columns and Filters open above the sticky bar, one at a time', async ({ page }) => {
  await mockNetwork(page)
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)

  const toggle = page.getByRole('group', { name: 'View' })
  const before = await toggle.boundingBox()
  await page.getByRole('button', { name: 'Switch to grid view' }).click()
  await expect(page.getByRole('region', { name: 'Box 1' })).toBeVisible()
  expect(await toggle.boundingBox()).toEqual(before)
  await page.getByRole('button', { name: 'Switch to table view' }).click()

  await page.getByText('Columns', { exact: true }).click()
  const panel = page.locator('details', { hasText: 'Columns' }).locator('div').first()
  await expect(panel).toBeVisible()
  // The panel's own centre is the topmost element there (nothing from the sticky stack paints over it).
  const onTop = await panel.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 8)
    return !!hit && el.contains(hit)
  })
  expect(onTop).toBe(true)

  await page.getByText('Filters', { exact: true }).click()
  await expect(page.locator('details[open]')).toHaveCount(1)
})

// 3.87 / 3.88: Final Form list with a Living Form plan: a Pokémon outside the tier can be owned and tagged in the grid.
test('grid: own a Pokémon outside the tier and tag its game', async ({ page }, info) => {
  await mockNetwork(page)
  // A visible sprite, so the screenshot shows the difference between a missing and an owned slot.
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill="#e8472b"/></svg>'
  await page.route(/example\.invalid/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }))
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    const [list] = Object.values<Record<string, unknown>>(state.lists)
    Object.assign(list, { tier: 'final-form', layoutTier: 'living-form', settings: { viewMode: 'grid' } })
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  await page.reload()
  const box = page.getByRole('region', { name: 'Box 1' })
  await box.getByRole('button', { name: 'Mark Mon 1 as owned (outside your tier)' }).click()
  await box.getByRole('button', { name: 'Mark Mon 2 as owned' }).click()
  await expect(box.getByRole('heading')).toContainText('1/10')
  await expect(page.getByText(/1 owned outside this tier/)).toBeVisible()

  const strip = box.getByRole('button', { name: 'Obtained from games for Mon 1', exact: true })
  await expect(strip).toHaveCount(0) // 3.95: no game yet, so nothing on the tile
  // On a phone everything is a tap: nothing here may depend on hover.
  const press = (target: Locator) => (info.project.use.hasTouch ? target.tap() : target.click())
  // 3.95: a right click opens the Pokémon's sheet (Playwright sends the same event a real one does).
  const tile = box.getByRole('button', { name: 'Mark Mon 1 as owned (outside your tier)' })
  await tile.click({ button: 'right' })
  const picker = page.getByRole('dialog', { name: 'Mon 1', exact: true })
  for (const game of ['Red', 'Gold', 'Scarlet']) await press(picker.getByTitle(game, { exact: true }))
  await expect(picker.getByText('Red, Gold, Scarlet')).toBeVisible() // full names, not only the letters
  await page.screenshot({ path: `e2e/results/grid-games-picker-${info.project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(strip).toHaveAttribute('title', 'Obtained from: Red, Gold, Scarlet')
  await press(strip) // the games on the tile open the same sheet
  await expect(picker).toBeVisible()
  await picker.getByRole('button', { name: 'Close' }).click()
  await expect(picker).toHaveCount(0)
  await expect(box.getByRole('button', { name: 'Mark Mon 1 as owned (outside your tier)' })).toHaveAttribute('aria-pressed', 'true')
  await box.screenshot({ path: `e2e/results/grid-games-${info.project.name}.png` })
})

// 3.93: holding a Pokémon opens its sheet on a touchscreen device, with a finger or a mouse, and never marks it.
test('holding a Pokémon opens its sheet on touch devices only', async ({ page, browserName }, info) => {
  test.skip(browserName === 'webkit', 'its touches are sent through Chromium')
  const mobile = !!info.project.use.hasTouch
  await mockNetwork(page)
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill="#e8472b"/></svg>'
  await page.route(/example\.invalid/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: svg }))
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)

  const sheet = page.getByRole('dialog', { name: 'Mon 2', exact: true })
  const row = page.getByRole('row').filter({ has: page.getByText('Mon 2', { exact: true }) })
  const checkbox = row.getByRole('checkbox')
  const centre = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    const box = (await target.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const name = page.getByText('Mon 2', { exact: true })

  // Mouse (also what a mouse plugged into a tablet does).
  let at = await centre(name)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  if (!mobile) {
    await expect(sheet).toHaveCount(0)
    await expect(checkbox).toBeChecked() // a slow click is still a click
    return
  }
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Close' }).tap()
  await expect(sheet).toHaveCount(0)
  await expect(checkbox).not.toBeChecked()

  // Finger, in the grid.
  await page.getByRole('button', { name: 'Grid' }).tap()
  const tile = page.getByRole('button', { name: 'Mark Mon 2 as owned', exact: true })
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  at = await centre(tile)
  await touch('touchStart', at)
  await touch('touchMove', { x: at.x, y: at.y - 40 }) // scrolling: no sheet
  await page.waitForTimeout(700)
  await touch('touchEnd')
  await expect(sheet).toHaveCount(0)

  at = await centre(tile)
  await touch('touchStart', at)
  await expect(sheet).toBeVisible()
  await touch('touchEnd')
  await page.waitForTimeout(400)
  await expect(sheet).toBeVisible() // releasing neither closes it nor marks the Pokémon
  await expect(sheet.getByRole('button', { name: 'Mark as owned' })).toBeVisible()
  await sheet.getByTitle('Gold', { exact: true }).tap()
  await expect(sheet.getByRole('button', { name: 'Owned' })).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByRole('heading', { name: '#0002 Mon 2' })).toBeVisible()
  await page.waitForTimeout(400) // colour transitions
  await page.screenshot({ path: 'e2e/results/pokemon-sheet.png' })
  // 3.95: dragging the sheet down closes it, even from a button; a short drag springs back.
  const drag = async (distance: number) => {
    const from = await centre(sheet.getByRole('button', { name: 'Owned' }))
    await touch('touchStart', from)
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', { x: from.x, y: from.y + (distance * i) / 10 })
      await page.waitForTimeout(30)
    }
    await touch('touchEnd')
  }
  // 3.100: a finger on the page behind does not scroll it, and the sheet still closes with a drag right after.
  const pageY = await page.evaluate(() => window.scrollY)
  await touch('touchStart', { x: 180, y: 90 })
  for (let y = 80; y >= 10; y -= 10) await touch('touchMove', { x: 180, y })
  await touch('touchEnd')
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => window.scrollY)).toBe(pageY)
  await expect(sheet).toBeVisible()
  const resting = (await sheet.boundingBox())!.y
  await drag(60)
  await expect.poll(async () => (await sheet.boundingBox())!.y).toBeCloseTo(resting, 0)
  await drag(200)
  await expect(sheet).toHaveCount(0)
  await expect(tile).toHaveAttribute('aria-pressed', 'true') // the drag did not press the button

  at = await centre(tile)
  await touch('touchStart', at)
  await expect(sheet).toBeVisible()
  await touch('touchEnd')
  await page.touchscreen.tap(20, 20) // outside
  await expect(sheet).toHaveCount(0)
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await tile.tap({ position: { x: 10, y: 10 } }) // a short tap still toggles
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
})
