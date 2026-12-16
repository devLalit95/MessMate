import { LoadingButton } from '../../components/common/feedback.jsx';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { logout } from '../auth/api.js';
import { useAuthStore } from '../auth/authStore.js';
import { getApiErrorMessage } from '../auth/errors.js';

export function ResidentSettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearUser = useAuthStore((state) => state.clearUser);
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);
  const [error, setError] = useState('');

  async function signOut() {
    setError('');
    setLoggingOut(true);
    try {
      await logout();
      await queryClient.cancelQueries();
      clearUser();
      queryClient.clear();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setLoggingOut(false);
      setError(getApiErrorMessage(requestError));
    }
  }

  return <main className="app-shell"><section className="content-panel"><p className="eyebrow">My account</p><h1>Settings</h1><p className="muted-copy">Manage your account and session.</p><div className="dashboard-actions"><Link className="button button-secondary" to="/profile">Edit profile</Link><Link className="button button-secondary" to="/change-password">Change password</Link><LoadingButton loading={isLoggingOut} loadingText="Logging out…" className="button button-secondary" type="button" disabled={isLoggingOut} onClick={signOut}>Log out</LoadingButton></div>{error && <p className="form-error" role="alert">{error}</p>}</section></main>;
}
