import { expect, test } from '@playwright/test'
import { mockNetwork, startList } from './fixture'

// 3.64: the dashboard summarises every list; a brand-new user lands on it with a button to create the first list.
for (const scheme of ['light', 'dark'] as const) {
  test(`dashboard (${scheme}): first-list button, then totals and charts`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await mockNetwork(page)
    await page.goto('./')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(page).toHaveURL(/dashboard/)
    await startList(page)
    await page.getByRole('checkbox', { name: 'Mark Mon 1 as owned', exact: true }).check()
    await page.getByRole('link', { name: 'Dashboard' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Where they come from' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Owned by type' })).toBeVisible()
    await page.screenshot({ path: `e2e/results/dashboard-${scheme}.png`, fullPage: true })
    // 3.115: Lists is the other tab; each has its own address, so Back returns to the first.
    const tabs = page.getByRole('navigation', { name: 'Dashboard tabs' })
    await tabs.getByRole('link', { name: 'Lists' }).click()
    await expect(page).toHaveURL(/\/lists$/)
    await expect(page.getByRole('region', { name: 'Goals' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Owned by type' })).toHaveCount(0)
    await page.reload()
    await expect(tabs.getByRole('link', { name: 'Lists' })).toHaveAttribute('aria-current', 'page')
    await page.goBack()
    await expect(page.getByRole('list', { name: 'Owned by type' })).toBeVisible()
    await page.getByRole('button', { name: /^Open / }).click()
    await expect(page.getByText('Mon 1', { exact: true })).toBeVisible()
  })
}
