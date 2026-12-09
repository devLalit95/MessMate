import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  approveRegistration,
  getCurrentUser,
  getPendingRegistrations,
  logout,
} from './features/auth/api.js';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { RegisterPage } from './features/auth/RegisterPage.jsx';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
} from './features/auth/PasswordResetPages.jsx';
import { useAuthStore } from './features/auth/authStore.js';
import { AuthFormLayout } from './features/auth/AuthFormLayout.jsx';
import { getApiErrorMessage } from './features/auth/errors.js';
import './features/auth/auth.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children, requiredRole }) {
  const setUser = useAuthStore((state) => state.setUser);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);
  const { data, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: ({ signal }) => getCurrentUser({ signal }),
    staleTime: 60_000,
    enabled: !isLoggingOut,
  });

  useEffect(() => {
    if (data?.user) {
      setUser(data.user);
    }
  }, [data?.user, setUser]);

  if (isLoading) {
    return <main className="page-status" aria-live="polite">Checking your session…</main>;
  }

  if (!data?.user) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && data.user.role !== requiredRole) {
    return <Navigate to="/app" replace />;
  }

  return children;
}

function HomePage() {
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.clearUser);
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    setLoggingOut(true);
    try {
      await Promise.all([
        logout(),
        queryClient.cancelQueries({ queryKey: ['auth'] }),
      ]);
      clearUser();
      queryClient.removeQueries({ queryKey: ['auth'] });
      navigate('/login', { replace: true });
    } catch (error) {
      setLoggingOut(false);
      setLogoutError(getApiErrorMessage(error));
    }
  };

  if (logoutError) {
    return (
      <main className="page-status">
        <p role="alert">{logoutError}</p>
        <button className="button button-secondary" onClick={handleLogout} type="button">
          Try logging out again
        </button>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app" aria-label="MessMate home">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <button className="button button-secondary" disabled={isLoggingOut} onClick={handleLogout} type="button">
          {isLoggingOut ? 'Logging out…' : 'Log out'}
        </button>
      </header>
      <section className="welcome-panel">
        <p className="eyebrow">Your MessMate account</p>
        <h1>Welcome, {user?.fullName}</h1>
        <p className="muted-copy">
          You’re signed in as {user?.role}.
        </p>
        {user?.role === 'admin' && (
          <Link className="button button-primary" to="/admin/registrations">
            Review resident registrations
          </Link>
        )}
      </section>
    </main>
  );
}

function AdminRegistrationsPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['auth', 'registrations'],
    queryFn: getPendingRegistrations,
  });
  const [actionError, setActionError] = useState('');

  const handleApprove = async (userId) => {
    setActionError('');
    try {
      await approveRegistration(userId);
      await refetch();
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError));
    }
  };

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <Link className="button button-secondary" to="/app">Dashboard</Link>
      </header>
      <section className="content-panel">
        <p className="eyebrow">Administration</p>
        <h1>Resident registrations</h1>
        <p className="muted-copy">Review and approve accounts before residents can sign in.</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {isLoading && <p className="page-status">Loading registrations…</p>}
        {error && (
          <div className="empty-state" role="alert">
            <p>{getApiErrorMessage(error)}</p>
            <button className="button button-secondary" onClick={() => refetch()} type="button">
              Retry
            </button>
          </div>
        )}
        {!isLoading && !error && data?.registrations.length === 0 && (
          <div className="empty-state">There are no pending registrations.</div>
        )}
        {!!data?.registrations.length && (
          <ul className="registration-list">
            {data.registrations.map((resident) => (
              <li className="registration-card" key={resident.id}>
                <div>
                  <h2>{resident.fullName}</h2>
                  <p>{resident.email}</p>
                  {resident.phone && <p>{resident.phone}</p>}
                </div>
                <button
                  className="button button-primary"
                  onClick={() => handleApprove(resident.id)}
                  type="button"
                >
                  Approve
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function AppRoutes() {
  const setUser = useAuthStore((state) => state.setUser);
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut);

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route
        path="/login"
        element={<LoginPage onLogin={(user) => {
          setUser(user);
          setLoggingOut(false);
          queryClient.setQueryData(['auth', 'me'], { user });
        }} />}
      />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/registrations"
        element={
          <ProtectedRoute requiredRole="admin">
            <AdminRegistrationsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<AuthFormLayout title="Page not found">
        <p className="muted-copy">This page does not exist.</p>
        <Link className="button button-primary" to="/login">Go to sign in</Link>
      </AuthFormLayout>} />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
