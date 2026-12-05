import { createRootRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createRootRoute({
  component: () => (
    <div>
      <header style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #222', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Agent Music Studio</strong>
        <nav>
          <Link to="/" style={{ marginRight: '1rem' }}>Studio</Link>
          <Link to="/arrangement" style={{ marginRight: "1rem" }}>Arrangement</Link><Link to="/agent">Agent API</Link>
        </nav>
      </header>
      <Outlet />
    </div>
  ),
})
