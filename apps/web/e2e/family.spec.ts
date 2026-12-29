import { expect, test } from '@playwright/test'
import { dataset, mockNetwork, startList } from './fixture'

// 3.104 "Count evolution family": Mon 1 -> 2 (final) and Mon 4 -> 5 (final) are two families of a Final Form list.
test('count the evolution family: table, grid and sheet', async ({ page }, info) => {
  const families = structuredClone(dataset) as typeof dataset & { lines: object; pokemon: Record<string, { line?: string }> }
  for (const [slug, entry] of Object.entries(families.pokemon)) entry.line = slug
  families.pokemon['mon-2'].line = 'mon-1'
  families.pokemon['mon-5'].line = 'mon-4'
  families.lines = Object.fromEntries(Object.values(families.pokemon).map((e) => [e.line, {}]))
  await mockNetwork(page)
  await page.route('**/living-form-full-data.json*', (route) => route.fulfill({ json: families }))
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await startList(page)
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('living-dex:user-state')!)
    const [list] = Object.values<Record<string, unknown>>(state.lists)
    Object.assign(list, { tier: 'final-form', layoutTier: 'final-form' })
    localStorage.setItem('living-dex:user-state', JSON.stringify(state))
  })
  await page.reload()
  const press = (target: ReturnType<typeof page.getByRole>) => (info.project.name === 'mobile' ? target.tap() : target.click())
  const progress = page.getByText(/^\d+ \/ \d+ owned/)

  await expect(page.getByText('Mon 2', { exact: true })).toBeVisible()
  await expect(page.getByText('Mon 1', { exact: true })).toHaveCount(0)
  await press(page.getByRole('checkbox', { name: 'Count evolution family' }))
  await press(page.getByRole('checkbox', { name: 'Mark Mon 1 as owned' }))
  await expect(page.getByText('via Mon 1')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Mark Mon 2 as owned' })).not.toBeChecked()
  await expect(progress).toContainText('+1 via family')
  await page.screenshot({ path: `e2e/results/family-table-${info.project.name}.png` })

  // The choice is the list's own: it survives a reload.
  await page.reload()
  await expect(page.getByText('via Mon 1')).toBeVisible()

  await page.getByRole('button', { name: 'Switch to grid view' }).click()
  const box = page.getByRole('region', { name: 'Box 1' })
  await expect(box.getByRole('button', { name: 'Mark Mon 2 as owned (via Mon 1)' })).toBeVisible()
  await expect(box.getByRole('heading')).toContainText('+1')
  await box.getByRole('button', { name: 'Mark Mon 5 as owned' }).click({ button: 'right' })
  const sheet = page.getByRole('dialog', { name: 'Mon 5', exact: true })
  await press(sheet.getByRole('region', { name: 'Family' }).getByRole('button', { name: 'Mark Mon 4 as owned' }))
  await expect(sheet.getByText('Counts via Mon 4')).toBeVisible()
  await page.screenshot({ path: `e2e/results/family-sheet-${info.project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(progress).toContainText('+2 via family')
})
