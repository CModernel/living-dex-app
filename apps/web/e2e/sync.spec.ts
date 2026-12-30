import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { mockNetwork, startList } from './fixture'

// 3.42: two devices (two browser contexts, separate storage) signed in to the same account, against a fake Supabase
// (REST routes answered from one in-memory table). Runs on the `sync` project, whose dev server has cloud env vars.

type Row = { user_id: string; list_id: string; data: unknown; deleted: boolean }
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'ash@example.com', aud: 'authenticated', role: 'authenticated' }

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 3600 * 24
const accessToken = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, exp, role: 'authenticated', email: USER.email })}.sig`
const session = { access_token: accessToken, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: USER }

async function device(context: BrowserContext, rows: Map<string, Row>): Promise<Page> {
  await context.addInitScript((s) => {
    localStorage.setItem('sb-example-auth-token', JSON.stringify(s))
    localStorage.setItem('living-dex:debug-sync', '1') // the header indicator is silent unless offline/error or debug
  }, session)
  const page = await context.newPage()
  await mockNetwork(page)
  await page.route('https://example.supabase.co/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.pathname.endsWith('/rest/v1/user_state')) return route.fulfill({ json: [] })
    if (url.pathname.endsWith('/rest/v1/lists')) {
      if (req.method() === 'GET') return route.fulfill({ json: [...rows.values()] })
      for (const row of req.postDataJSON() as Row[]) rows.set(row.list_id, row)
      return route.fulfill({ status: 201, json: [] })
    }
    if (url.pathname.endsWith('/rest/v1/rpc/delete_me')) {
      rows.clear() // the cascade drops the account's rows
      return route.fulfill({ status: 204, body: '' })
    }
    if (url.pathname.endsWith('/auth/v1/logout')) return route.fulfill({ status: 204, body: '' })
    if (url.pathname.endsWith('/auth/v1/user')) return route.fulfill({ json: USER })
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('./')
  return page
}

const owned = (page: Page) => page.getByRole('checkbox', { name: 'Mark Mon 1 as owned' })

test('a list, a mark and an un-mark travel between two signed-in devices', async ({ browser }) => {
  const rows = new Map<string, Row>()
  const laptop = await device(await browser.newContext(), rows)
  await expect(laptop.getByRole('status', { name: 'Cloud sync: Synced' })).toBeVisible()
  await startList(laptop)
  await owned(laptop).check()
  await expect.poll(() => [...rows.values()].some((r) => JSON.stringify(r.data).includes('mon-1'))).toBe(true)

  // The phone starts with no list (dashboard); the laptop's list arrives with its mark.
  const phone = await device(await browser.newContext(), rows)
  await expect(phone.getByText('#4 Living Form · 1 / 40')).toBeVisible()
  await phone.getByRole('button', { name: 'Open My Living Dex' }).click()
  await expect(owned(phone)).toBeChecked()

  await owned(phone).uncheck()
  await expect.poll(() => [...rows.values()].some((r) => JSON.stringify(r.data).includes('mon-1'))).toBe(false)
  await laptop.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(owned(laptop)).not.toBeChecked()
  await laptop.screenshot({ path: 'e2e/results/sync-indicator.png' })
})

test('deleting the account (3.44) empties the cloud, signs out and keeps the list on this device', async ({ browser }) => {
  const rows = new Map<string, Row>()
  const page = await device(await browser.newContext(), rows)
  await startList(page)
  await owned(page).check()
  await expect.poll(() => [...rows.values()].some((r) => JSON.stringify(r.data).includes('mon-1'))).toBe(true)
  await expect(owned(page)).toBeChecked()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Delete account…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' })
  await expect(dialog.getByRole('button', { name: 'Delete account' })).toBeDisabled()
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.waitForTimeout(300) // let the dialog's enter animation finish for the screenshot
  await page.screenshot({ path: 'e2e/results/delete-account.png' })
  await dialog.getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(rows.size).toBe(0)
  await expect(page.getByRole('status', { name: /Cloud sync/ })).toHaveCount(0)
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(owned(page)).toBeChecked()
})

// 3.86: the header's sign-in dialog and account menu fit on a laptop and on a phone.
for (const [name, viewport] of Object.entries({ desktop: { width: 1280, height: 800 }, phone: { width: 375, height: 812 } })) {
  const fits = async (page: Page, box: { x: number; width: number } | null) => {
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
  }

  test(`signed out: the header offers Sign in (${name})`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport })).newPage()
    await mockNetwork(page)
    await page.route('https://example.supabase.co/auth/v1/otp**', (route) => route.fulfill({ json: {} }))
    await page.goto('./')
    await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click()
    const dialog = page.getByRole('dialog', { name: 'Sign in' })
    await expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
    await page.waitForTimeout(300) // enter animation
    await fits(page, await dialog.boundingBox())
    await page.screenshot({ path: `e2e/results/sign-in-${name}.png` })
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await page.screenshot({ path: `e2e/results/sign-in-${name}-dark.png` })
    await dialog.getByLabel('Email').fill('ash@example.com')
    await dialog.getByRole('button', { name: 'Continue with email' }).click()
    await expect(dialog.getByRole('heading', { name: 'Check your email' })).toBeVisible()
    await page.screenshot({ path: `e2e/results/sign-in-${name}-sent.png` })
  })

  test(`signed in: the account menu shows the sync state (${name})`, async ({ browser }) => {
    const page = await device(await browser.newContext({ viewport }), new Map())
    await page.getByRole('button', { name: `Account: ${USER.email}` }).click()
    const menu = page.getByRole('group', { name: 'Account menu' })
    await expect(menu.getByText(/Last synced/)).toBeVisible()
    await fits(page, await menu.boundingBox())
    await page.screenshot({ path: `e2e/results/account-menu-${name}.png` })
    await menu.getByRole('link', { name: 'Account settings' }).click()
    await expect(page.getByRole('region', { name: 'Account' })).toContainText(USER.email)
  })
}
