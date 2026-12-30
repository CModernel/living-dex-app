import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { dataset, startList } from './fixture'

// 3.39 / 3.45: runs against the production build (project "pwa"), where the service worker is registered.
test.beforeAll(() => writeFileSync('dist-e2e/test-dataset.json', JSON.stringify(dataset)))

test('manifest, icons and a build-stamped service worker are served', async ({ request, baseURL }) => {
  const manifest = await (await request.get(`${baseURL}manifest.webmanifest`)).json()
  expect(manifest).toMatchObject({ display: 'standalone', short_name: 'Living Dex' })
  for (const icon of manifest.icons as { src: string }[]) expect((await request.get(`${baseURL}${icon.src}`)).ok()).toBe(true)
  const sw = await (await request.get(`${baseURL}sw.js`)).text()
  expect(sw).not.toContain('__BUILD_ID__')
})

// The app reloads itself once, when its first worker takes over (lib/pwa.ts); from then on the dataset goes through the
// worker and gets cached. A reload of our own here would collide with that one.
async function firstVisit(page: Page) {
  let loads = 0
  page.on('load', () => loads++)
  await page.route(/\.(png|gif|webp)(\?.*)?$/, (route) => route.abort())
  await page.goto('./')
  await expect.poll(() => loads).toBe(2)
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
}

test('after one visit the app, its data and the saved list work offline', async ({ page, context }) => {
  await firstVisit(page)
  await startList(page)
  await page.getByRole('checkbox', { name: 'Mark Mon 3 as owned', exact: true }).check()
  // The dataset is cached by now (stale-while-revalidate); go offline and reload.
  await page.waitForTimeout(500)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Mark Mon 3 as owned', exact: true })).toBeChecked()
  await expect(page.getByText('Failed to load dataset')).toHaveCount(0)
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
})

test('the evolution family (3.104) works offline, and waits for newer data when the saved one has none', async ({ page, context }) => {
  await firstVisit(page) // saves data without families
  await startList(page)
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    const [list] = Object.values<Record<string, unknown>>(state.lists)
    Object.assign(list, { tier: 'final-form', layoutTier: 'final-form', ownedIds: ['mon-1'], settings: { countFamily: true } })
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  const families = {
    ...dataset,
    lines: { 'mon-1': {} },
    pokemon: Object.fromEntries(
      Object.entries(dataset.pokemon).map(([slug, e]) => [slug, ['mon-1', 'mon-2'].includes(slug) ? { ...e, line: 'mon-1' } : e]),
    ),
  }
  writeFileSync('dist-e2e/test-dataset.json', JSON.stringify(families))
  try {
    const checkbox = page.getByRole('checkbox', { name: 'Count evolution family' })
    await page.reload() // the saved copy first; the new one is fetched for the next time
    await expect(page.getByText('Mon 2', { exact: true })).toBeVisible()
    await expect(checkbox).toHaveCount(0)
    await expect
      .poll(() => page.evaluate(async () => (await (await caches.match('/living-dex-app/test-dataset.json'))!.text()).includes('"lines"')))
      .toBe(true)
    await context.setOffline(true)
    await page.reload()
    await expect(checkbox).toBeChecked()
    await expect(page.getByText('via Mon 1')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Mark Mon 2 as owned' })).not.toBeChecked()
  } finally {
    writeFileSync('dist-e2e/test-dataset.json', JSON.stringify(dataset))
  }
})
