import { Component } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { UnauthorizedPage } from './common/states'

/** Route-level guard. This is UX only: the backend must still enforce auth and roles on every route. */
export function ProtectedRoute({ isAuthenticated, redirectTo = '/login' }) {
  const loc = useLocation()
  return isAuthenticated ? <Outlet /> : <Navigate to={redirectTo} state={{ from: loc }} replace />
}

/** allow: ['admin'] | ['resident']. Wrap a route group: <Route element={<RoleGate role={user.role} allow={['admin']} />}> */
export function RoleGate({ role, allow, children, fallback }) {
  if (!allow.includes(role)) return fallback ?? <UnauthorizedPage />
  return children ?? <Outlet />
}

export class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { this.props.onError?.(error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mm-fullpage"><div className="mm-state"><div className="mm-big">!</div><h3>Something broke on this page</h3>
        <p>Your data is safe. Reload to try again.</p>
        <button type="button" className="mm-btn mm-btn-primary" onClick={() => location.reload()}>Reload</button></div></div>
    )
  }
}
