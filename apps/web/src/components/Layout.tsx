import { Link, NavLink, Outlet } from 'react-router'
import { useDarkMode } from '../hooks/useDarkMode'
import { DISCLAIMER } from '../lib/disclaimer'
import AccountButton from './AccountButton'
import Logo from './Logo'
import SupportNote from './SupportNote'
import SyncIndicator from './SyncIndicator'

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return isActive ? 'font-semibold text-foreground' : 'text-muted hover:text-foreground'
}

function Layout() {
  const { isDark, toggle } = useDarkMode()

  return (
    <div className="flex min-h-[calc(100svh-var(--safe-top)-var(--safe-bottom))] flex-col text-foreground">
      <header className="app-header border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          {/* 3.90: same as Home; its accessible name is the wordmark ("Living Dex"). */}
          <Link to="/" className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
            <Logo />
          </Link>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <NavLink to="/" end className={navLinkClassName}>
              Home
            </NavLink>
            <NavLink to="/dashboard" className={navLinkClassName}>
              Dashboard
            </NavLink>
            <NavLink to="/lists" className={navLinkClassName}>
              Lists
            </NavLink>
            <NavLink to="/settings" className={navLinkClassName}>
              Settings
            </NavLink>
            <SyncIndicator />
            <button
              type="button"
              onClick={toggle}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn btn-sm btn-icon"
            >
              {isDark ? '☀️ Light' : '🌙 Dark'}
            </button>
            <AccountButton />
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-start px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-border px-4 py-4 text-center text-xs text-muted">
        <SupportNote className="mx-auto mb-2 max-w-3xl" />
        <p className="mx-auto max-w-3xl">{DISCLAIMER}</p>
      </footer>
    </div>
  )
}

export default Layout
