import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { UserStateProvider } from '../state/UserStateContext'
import Layout from './Layout'

beforeEach(() => {
  document.documentElement.classList.remove('dark')
  window.localStorage.clear()
})

afterEach(() => {
  document.documentElement.classList.remove('dark')
  window.localStorage.clear()
})

function renderLayout() {
  render(
    <UserStateProvider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<div>Child content</div>} />
            <Route path="dashboard" element={<div>Dashboard content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </UserStateProvider>,
  )
}

test('renders nav links and outlet content', () => {
  renderLayout()

  expect(screen.getByRole('link', { name: /home/i })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /settings/i })).toBeInTheDocument()
  expect(screen.getByText('Child content')).toBeInTheDocument()
})

test('the logo goes Home, like the Home link (3.90)', () => {
  renderLayout()
  fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }))
  expect(screen.getByText('Dashboard content')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('link', { name: 'Living Dex' }))
  expect(screen.getByText('Child content')).toBeInTheDocument()
})

test('dark mode toggle button switches the document theme class', async () => {
  renderLayout()

  const toggle = screen.getByRole('button', { name: /switch to (dark|light) mode/i })
  const wasDark = document.documentElement.classList.contains('dark')

  fireEvent.click(toggle)

  await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(!wasDark))
})

test('the footer carries the unofficial-fan-tool disclaimer', () => {
  renderLayout()
  const footer = screen.getByRole('contentinfo')
  expect(footer).toHaveTextContent('independent, unofficial fan-made tool')
  expect(footer).toHaveTextContent('not affiliated with')
  expect(footer).toHaveTextContent('The Pokémon Company')
})
