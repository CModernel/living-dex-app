import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import AppRoutes from './AppRoutes'
import { UserStateProvider } from './state/UserStateContext'

let originalFetch: typeof fetch

beforeEach(() => {
  originalFetch = global.fetch
  // HomePage fetches the dataset on mount; routing tests only care that the right
  // page renders, so a never-resolving fetch (HomePage stays in its loading state) keeps
  // this test decoupled from the dataset's shape.
  global.fetch = vi.fn(() => new Promise(() => {}))
  window.localStorage.clear()
})

afterEach(() => {
  global.fetch = originalFetch
  window.localStorage.clear()
})

function renderAt(path: string) {
  render(
    <UserStateProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </UserStateProvider>,
  )
}

test('renders HomePage at /', () => {
  renderAt('/')
  expect(screen.getByText(/loading pokémon data/i)).toBeInTheDocument()
})

const tab = (name: string) => within(screen.getByRole('navigation', { name: 'Dashboard tabs' })).getByRole('link', { name })

test('Dashboard and Lists are two tabs of one page, with one link in the menu (3.115)', async () => {
  renderAt('/dashboard')
  expect(await screen.findByRole('button', { name: 'Create your first list' })).toBeInTheDocument()
  expect(tab('Overview')).toHaveAttribute('aria-current', 'page')
  expect(tab('Lists')).not.toHaveAttribute('aria-current')
  expect(screen.getAllByRole('link', { name: 'Lists' })).toHaveLength(1) // only the tab

  fireEvent.click(tab('Lists'))
  expect(screen.getByRole('region', { name: 'Goals' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Create your first list' })).not.toBeInTheDocument()
  expect(tab('Lists')).toHaveAttribute('aria-current', 'page')
  expect(tab('Overview')).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dashboard')

  fireEvent.click(tab('Overview'))
  expect(screen.getByRole('button', { name: 'Create your first list' })).toBeInTheDocument()
})

test('/lists opens the Lists tab, with Dashboard lit in the menu (3.115)', () => {
  renderAt('/lists')
  expect(tab('Lists')).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('region', { name: 'Your lists' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveClass('font-semibold')
  expect(screen.getByRole('link', { name: 'Home' })).not.toHaveClass('font-semibold')
})

test('the old /tiers address leads to the goals on the Lists tab (3.111)', () => {
  renderAt('/tiers')
  expect(tab('Lists')).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('region', { name: 'Goals' })).toBeInTheDocument()
})

test('renders SettingsPage at /settings', () => {
  renderAt('/settings')
  expect(screen.getByRole('heading', { name: /settings/i })).toBeInTheDocument()
})
