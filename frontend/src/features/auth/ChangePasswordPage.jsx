import { LoadingButton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuthStore } from './authStore.js';
import { AuthFormLayout } from './AuthFormLayout.jsx';
import { changePassword } from './api.js';
import { getApiErrorMessage } from './errors.js';

const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    message: 'Password must be at most 72 bytes',
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
    confirmation: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmation, {
    path: ['confirmation'],
    message: 'Passwords do not match',
  });

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const mustChangePassword = useAuthStore((state) => state.user?.mustChangePassword);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(changePasswordSchema) });
  const mutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }) =>
      changePassword({ currentPassword, newPassword }),
    onSuccess: (result) => {
      setUser(result.user);
      queryClient.setQueryData(['auth', 'me'], result);
      navigate('/app', { replace: true });
    },
  });

  return (
    <AuthFormLayout
      title={mustChangePassword ? 'Change your temporary password' : 'Change your password'}
      description={mustChangePassword ? 'Choose a new password before continuing to MessMate.' : 'Enter your current password and choose a new one.'}
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(({ currentPassword, newPassword }) =>
          mutation.mutate({ currentPassword, newPassword }),
        )}
        noValidate
      >
        {mutation.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
        )}
        <label className="field">
          <span>Current password</span>
          <input
            autoComplete="current-password"
            type="password"
            {...registerField('currentPassword')}
            aria-invalid={Boolean(errors.currentPassword)}
          />
          {errors.currentPassword && (
            <span className="field-error">{errors.currentPassword.message}</span>
          )}
        </label>
        <label className="field">
          <span>New password</span>
          <input
            autoComplete="new-password"
            type="password"
            {...registerField('newPassword')}
            aria-invalid={Boolean(errors.newPassword)}
          />
          <span className="field-hint">At least 12 characters.</span>
          {errors.newPassword && (
            <span className="field-error">{errors.newPassword.message}</span>
          )}
        </label>
        <label className="field">
          <span>Confirm new password</span>
          <input
            autoComplete="new-password"
            type="password"
            {...registerField('confirmation')}
            aria-invalid={Boolean(errors.confirmation)}
          />
          {errors.confirmation && (
            <span className="field-error">{errors.confirmation.message}</span>
          )}
        </label>
        <LoadingButton loading={mutation.isPending} loadingText="Updating…" className="button button-primary button-full" disabled={mutation.isPending} type="submit">
          Set new password
        </LoadingButton>
      </form>
    </AuthFormLayout>
  );
}
