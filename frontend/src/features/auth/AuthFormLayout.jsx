import { Link } from 'react-router-dom';

export function AuthFormLayout({ title, description, children }) {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand auth-brand" to="/login" aria-label="MessMate sign in">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <div className="auth-heading">
          <h1 id="auth-title">{title}</h1>
          {description && <p className="muted-copy">{description}</p>}
        </div>
        {children}
      </section>
    </main>
  );
}
