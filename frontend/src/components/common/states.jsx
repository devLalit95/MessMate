export function NotFoundPage({ onHome }) {
  return (
    <div className="mm-fullpage"><div className="mm-state"><div className="mm-big">404</div><h3>This page isn’t on the menu</h3>
      <p>The link may be old or mistyped.</p>{onHome && <button type="button" className="mm-btn mm-btn-primary" onClick={onHome}>Back to home</button>}</div></div>
  )
}
export function UnauthorizedPage({ onHome, message = 'Your account can’t open this page.' }) {
  return (
    <div className="mm-fullpage"><div className="mm-state"><div className="mm-big">403</div><h3>Not allowed</h3>
      <p>{message}</p>{onHome && <button type="button" className="mm-btn" onClick={onHome}>Go to my home</button>}</div></div>
  )
}
/** Login / register / reset password pages: <AuthCard title="Sign in" footer={...}> fields </AuthCard> */
export function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="mm-fullpage"><div className="mm-card mm-auth">
      <div><div className="mm-auth-brand">MessMate</div><p className="text-center text-sm text-muted-foreground">{subtitle || title}</p></div>
      {children}{footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
    </div></div>
  )
}
