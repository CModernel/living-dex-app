import { NavLink, Outlet } from 'react-router'

// 3.115: Dashboard and Lists are one page with two tabs. Each tab keeps its own address, so links, reload and the
// Back button work; that is also why the tabs are links and not buttons.
const TABS = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/lists', label: 'Lists' },
]

function DashboardLayout() {
  return (
    <div className="flex w-full flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <nav aria-label="Dashboard tabs" className="mt-3 flex border-b border-border text-sm font-medium">
          {TABS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `-mb-px flex-1 border-b-2 px-5 py-2.5 text-center sm:flex-none ${
                  isActive ? 'border-brand text-foreground' : 'border-transparent text-muted hover:border-border hover:text-foreground'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </div>
  )
}

export default DashboardLayout
