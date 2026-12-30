import type { ReactNode } from 'react'
import { Link, useInRouterContext } from 'react-router'

// Link to where the goals are compared: the table on the Lists page (3.111; it was its own /tiers page). Falls back to a plain anchor outside a router (component tests).
function GuideLink({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  const inRouter = useInRouterContext()
  return inRouter ? (
    <Link to="/lists#goals" className={className} aria-label={label} title={label}>
      {children}
    </Link>
  ) : (
    <a href="lists#goals" className={className} aria-label={label} title={label}>
      {children}
    </a>
  )
}

export default GuideLink
