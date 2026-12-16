import { LoadingButton, PageLoader, TableSkeleton, TopProgress } from './components/common/feedback.jsx';
import { QueryClient, QueryClientProvider, useIsFetching, useQuery } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LayoutDashboard, Users, UserCheck, Utensils, ClipboardCheck, CalendarDays, Wallet, ShoppingBasket, Wrench, UserPlus, ChartColumn, Bell, Home, ReceiptText } from 'lucide-react';
import AppShell from './layouts/AppShell.jsx';
import ResidentShell from './layouts/ResidentShell.jsx';
import {
  approveRegistration,
  getCurrentUser,
  getPendingRegistrations,
  logout,
} from './features/auth/api.js';
import { useAuthStore } from './features/auth/authStore.js';
import { AuthFormLayout } from './features/auth/AuthFormLayout.jsx';
import { getApiErrorMessage } from './features/auth/errors.js';
import './features/auth/auth.css';
import { ResidentDashboard } from './features/dashboard/ResidentDashboard.jsx';
import { ResidentOverviewPage } from './features/dashboard/ResidentOverviewPage.jsx';
import { ResidentMealsPage } from './features/meals/ResidentMealsPage.jsx';
import { ResidentAttendancePage } from './features/attendance/ResidentAttendancePage.jsx';
import { ResidentLeavePage } from './features/leave/ResidentLeavePage.jsx';
import { ResidentSettingsPage } from './features/residents/ResidentSettingsPage.jsx';

const LoginPage = lazy(() =>
  import('./features/auth/LoginPage.jsx').then((module) => ({
    default: module.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import('./features/auth/RegisterPage.jsx').then((module) => ({
    default: module.RegisterPage,
  })),
);
const ChangePasswordPage = lazy(() =>
  import('./features/auth/ChangePasswordPage.jsx').then((module) => ({
    default: module.ChangePasswordPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('./features/auth/PasswordResetPages.jsx').then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('./features/auth/PasswordResetPages.jsx').then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const ResidentManagementPage = lazy(() =>
  import('./features/residents/ResidentManagementPage.jsx').then((module) => ({
    default: module.ResidentManagementPage,
  })),
);
const ResidentProfilePage = lazy(() =>
  import('./features/residents/ResidentProfilePage.jsx').then((module) => ({
    default: module.ResidentProfilePage,
  })),
);
const MealManagementPage = lazy(() =>
  import('./features/meals/MealManagementPage.jsx').then((module) => ({
    default: module.MealManagementPage,
  })),
);
const AttendancePage = lazy(() =>
  import('./features/attendance/AttendancePage.jsx').then((module) => ({
    default: module.AttendancePage,
  })),
);
const LeavePage = lazy(() =>
  import('./features/leave/LeavePage.jsx').then((module) => ({
    default: module.LeavePage,
  })),
);
const PaymentsPage = lazy(() =>
  import('./features/payments/PaymentsPage.jsx').then((module) => ({
    default: module.PaymentsPage,
  })),
);
const ExpenseManagementPage = lazy(() =>
  import('./features/expenses/ExpenseManagementPage.jsx').then((module) => ({
    default: module.ExpenseManagementPage,
  })),
);
const ComplaintPage = lazy(() =>
  import('./features/complaints/ComplaintPage.jsx').then((module) => ({
    default: module.ComplaintPage,
  })),
);
const GuestMealPage = lazy(() =>
  import('./features/guest-meals/GuestMealPage.jsx').then((module) => ({
    default: module.GuestMealPage,
  })),
);
const VotingPage = lazy(() =>
  import('./features/voting/VotingPage.jsx').then((module) => ({
    default: module.VotingPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage.jsx').then((module) => ({
    default: module.NotificationsPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import('./features/dashboard/AdminDashboardPage.jsx').then((module) => ({
    default: module.AdminDashboardPage,
  })),
);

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
  const location = useLocation();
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
    return <PageLoader label="Checking your session…" />;
  }

  if (!data?.user) {
    return <Navigate to="/login" replace />;
  }

  if (
    data.user.mustChangePassword &&
    location.pathname !== '/change-password'
  ) {
    return <Navigate to="/change-password" replace />;
  }

  if (requiredRole && data.user.role !== requiredRole) {
    return <Navigate to="/app" replace />;
  }

  if (location.pathname === '/change-password') return children;
  if (location.pathname === '/app' && data.user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  return data.user.role === 'admin' ? <AdminShell user={data.user}>{children}</AdminShell> : <ResidentShell user={data.user} nav={residentTabs} more={residentMore}>{children}</ResidentShell>;
}

const adminMenu = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { section: 'People' }, { to: '/admin/residents', label: 'Residents', icon: Users }, { to: '/admin/registrations', label: 'Registrations', icon: UserCheck }, { to: '/admin/leave', label: 'Leave requests', icon: CalendarDays },
  { section: 'Kitchen' }, { to: '/admin/meals', label: 'Meals', icon: Utensils }, { to: '/admin/attendance', label: 'Attendance', icon: ClipboardCheck }, { to: '/admin/guest-meals', label: 'Guest meals', icon: UserPlus }, { to: '/admin/voting', label: 'Voting & feedback', icon: ChartColumn },
  { section: 'Finance' }, { to: '/admin/payments', label: 'Payments & bills', icon: Wallet }, { to: '/admin/expenses', label: 'Expenses', icon: ShoppingBasket },
  { section: 'Community' }, { to: '/admin/complaints', label: 'Complaints', icon: Wrench }, { to: '/admin/notifications', label: 'Notifications', icon: Bell },
];
const residentTabs = [{ to: '/app', label: 'Home', icon: Home, end: true }, { to: '/meals', label: 'Meals', icon: Utensils }, { to: '/payments', label: 'Bills', icon: ReceiptText, end: true }, { to: '/notifications', label: 'Notifications', icon: Bell }];
const residentMore = [{ to: '/dashboard', label: 'Dashboard' }, { to: '/profile', label: 'Profile' }, { to: '/attendance', label: 'Attendance' }, { to: '/leave', label: 'Leave requests' }, { to: '/payments/history', label: 'Payment history' }, { to: '/complaints', label: 'Complaints' }, { to: '/guest-meals', label: 'Guest meals' }, { to: '/voting', label: 'Dish voting' }, { to: '/voting/feedback', label: 'Food feedback' }, { to: '/announcements', label: 'Announcements' }, { to: '/settings', label: 'Settings' }];

function AdminShell({ user, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const clearUser = useAuthStore((state) => state.clearUser);
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut);
  const [error, setError] = useState('');
  const page = adminMenu.find((item) => item.to === location.pathname)?.label || 'Dashboard';
  const signOut = async () => {
    setLoggingOut(true);
    try { await logout(); await queryClient.cancelQueries(); clearUser(); queryClient.clear(); navigate('/login', { replace: true }); }
    catch (requestError) { setLoggingOut(false); setError(getApiErrorMessage(requestError)); }
  };
  return <AppShell nav={adminMenu} user={user} onLogout={signOut} breadcrumbs={[{ label: 'Administration', to: '/admin/dashboard' }, { label: page }]}>{error && <p className="form-error" role="alert">{error}</p>}{children}</AppShell>;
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
        queryClient.cancelQueries(),
      ]);
      clearUser();
      queryClient.clear();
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
        <LoadingButton loading={isLoggingOut} loadingText="Logging out…" className="button button-secondary" disabled={isLoggingOut} onClick={handleLogout} type="button">
          Log out
        </LoadingButton>
      </header>
      {user?.role === 'resident' ? <ResidentDashboard user={user} /> : <section className="welcome-panel">
        <p className="eyebrow">Your MessMate account</p>
        <h1>Welcome, {user?.fullName}</h1>
        <p className="muted-copy">
          You’re signed in as {user?.role}.
        </p>
        {user?.role === 'admin' && (
          <div className="dashboard-actions">
            <Link className="button button-primary" to="/admin/dashboard">
              Dashboard & reports
            </Link>
            <Link className="button button-primary" to="/admin/residents">
              Manage residents
            </Link>
            <Link className="button button-secondary" to="/admin/registrations">
              Review registrations
            </Link>
            <Link className="button button-secondary" to="/admin/meals">
              Manage meals
            </Link>
            <Link className="button button-secondary" to="/admin/attendance">
              Meal attendance
            </Link>
            <Link className="button button-secondary" to="/admin/leave">
              Leave requests
            </Link>
            <Link className="button button-secondary" to="/admin/payments">
              Payments and bills
            </Link>
            <Link className="button button-secondary" to="/admin/expenses">
              Expenses
            </Link>
            <Link className="button button-secondary" to="/admin/complaints">
              Complaints
            </Link>
            <Link className="button button-secondary" to="/admin/guest-meals">
              Guest meals
            </Link>
            <Link className="button button-secondary" to="/admin/voting">
              Dish voting
            </Link>
            <Link className="button button-secondary" to="/admin/notifications">
              Notifications
            </Link>
          </div>
        )}
        {user?.role === 'resident' && (
          <div className="dashboard-actions">
            <Link className="button button-primary" to="/profile">
              View my profile
            </Link>
            <Link className="button button-secondary" to="/meals">
              View weekly menu
            </Link>
            <Link className="button button-secondary" to="/attendance">
              My attendance
            </Link>
            <Link className="button button-secondary" to="/leave">
              Leave applications
            </Link>
            <Link className="button button-secondary" to="/payments">
              My bills
            </Link>
            <Link className="button button-secondary" to="/complaints">
              Maintenance complaints
            </Link>
            <Link className="button button-secondary" to="/guest-meals">
              Guest meals
            </Link>
            <Link className="button button-secondary" to="/voting">
              Dish voting &amp; feedback
            </Link>
            <Link className="button button-secondary" to="/notifications">
              Notifications
            </Link>
          </div>
        )}
      </section>}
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
        {isLoading && <TableSkeleton label="Loading registrations…" />}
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
    <Suspense fallback={<PageLoader route />}>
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
      <Route
        path="/change-password"
        element={
          <ProtectedRoute>
            <ChangePasswordPage />
          </ProtectedRoute>
        }
      />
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
        path="/admin/dashboard"
        element={
          <ProtectedRoute requiredRole="admin">
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/residents"
        element={
          <ProtectedRoute requiredRole="admin">
            <ResidentManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute requiredRole="resident">
            <ResidentProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/meals"
        element={
          <ProtectedRoute requiredRole="admin">
            <MealManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/meals"
        element={
          <ProtectedRoute requiredRole="resident">
            <ResidentMealsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/attendance"
        element={
          <ProtectedRoute requiredRole="admin">
            <AttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute requiredRole="resident">
            <ResidentAttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/leave"
        element={
          <ProtectedRoute requiredRole="admin">
            <LeavePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/leave"
        element={
          <ProtectedRoute requiredRole="resident">
            <ResidentLeavePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/payments"
        element={
          <ProtectedRoute requiredRole="admin">
            <PaymentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/expenses"
        element={
          <ProtectedRoute requiredRole="admin">
            <ExpenseManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/complaints"
        element={
          <ProtectedRoute requiredRole="admin">
            <ComplaintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/complaints"
        element={
          <ProtectedRoute requiredRole="resident">
            <ComplaintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/guest-meals"
        element={
          <ProtectedRoute requiredRole="admin">
            <GuestMealPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/guest-meals"
        element={
          <ProtectedRoute requiredRole="resident">
            <GuestMealPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/voting"
        element={
          <ProtectedRoute requiredRole="admin">
            <VotingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/voting"
        element={
          <ProtectedRoute requiredRole="resident">
            <VotingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/notifications"
        element={
          <ProtectedRoute requiredRole="admin">
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute requiredRole="resident">
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/announcements" element={<ProtectedRoute requiredRole="resident"><NotificationsPage announcementsOnly /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute requiredRole="resident"><ResidentSettingsPage /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute requiredRole="resident"><ResidentOverviewPage /></ProtectedRoute>} />
      <Route path="/payments/history" element={<ProtectedRoute requiredRole="resident"><PaymentsPage /></ProtectedRoute>} />
      <Route path="/voting/feedback" element={<ProtectedRoute requiredRole="resident"><VotingPage /></ProtectedRoute>} />
      <Route
        path="/payments"
        element={
          <ProtectedRoute requiredRole="resident">
            <PaymentsPage />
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
    </Suspense>
  );
}

function BackgroundProgress() {
  const refreshing = useIsFetching({
    predicate: (query) => query.state.data !== undefined && !query.meta?.sectionLoader,
  });
  return refreshing > 0 ? <TopProgress /> : null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BackgroundProgress />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
