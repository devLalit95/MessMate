import { LoadingButton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { AuthFormLayout } from './AuthFormLayout.jsx';
import { getApiErrorMessage } from './errors.js';
import { requestPasswordReset, resetPassword } from './api.js';

const emailSchema = z.object({
  email: z.email().max(254),
});

const resetSchema = z
  .object({
    token: z.string().min(32, 'Enter a valid reset token'),
    password: z
      .string()
      .min(12, 'Use at least 12 characters')
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: 'Password must be at most 72 bytes',
      }),
    passwordConfirmation: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirmation, {
    message: 'Passwords do not match',
    path: ['passwordConfirmation'],
  });

export function ForgotPasswordPage() {
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(emailSchema) });
  const mutation = useMutation({ mutationFn: requestPasswordReset });

  return (
    <AuthFormLayout
      title="Reset your password"
      description="Enter your account email to request a password reset."
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit((values) => mutation.mutate(values.email))}
        noValidate
      >
        {mutation.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
        )}
        {mutation.data && (
          <div className="success-panel" role="status">
            <p>{mutation.data.accepted
              ? 'If the account exists, reset instructions are available.'
              : 'The reset request could not be completed.'}</p>
            {mutation.data.resetToken && (
              <Link
                className="auth-inline-link"
                to="/reset-password"
                state={{ token: mutation.data.resetToken }}
              >
                Continue to reset password (development only)
              </Link>
            )}
          </div>
        )}
        <label className="field">
          <span>Email address</span>
          <input
            autoComplete="email"
            inputMode="email"
            type="email"
            {...registerField('email')}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <span className="field-error">{errors.email.message}</span>}
        </label>
        <LoadingButton loading={mutation.isPending} loadingText="Requesting…" className="button button-primary button-full" disabled={mutation.isPending} type="submit">
          Request reset
        </LoadingButton>
      </form>
      <p className="auth-footer"><Link to="/login">Back to sign in</Link></p>
    </AuthFormLayout>
  );
}

export function ResetPasswordPage() {
  const location = useLocation();
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: location.state?.token ?? '',
    },
  });
  const mutation = useMutation({
    mutationFn: ({ token, password }) => resetPassword({ token, password }),
  });

  if (mutation.isSuccess) {
    return (
      <AuthFormLayout title="Password updated">
        <div className="success-panel" role="status">
          Your password has been changed. Sign in with your new password.
        </div>
        <Link className="button button-primary button-full" to="/login">
          Return to sign in
        </Link>
      </AuthFormLayout>
    );
  }

  return (
    <AuthFormLayout
      title="Choose a new password"
      description="Use the one-time reset token and choose a new password."
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(({ token, password }) => mutation.mutate({ token, password }))}
        noValidate
      >
        {mutation.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
        )}
        <label className="field">
          <span>Reset token</span>
          <input
            autoComplete="off"
            type="text"
            {...registerField('token')}
            aria-invalid={Boolean(errors.token)}
          />
          {errors.token && <span className="field-error">{errors.token.message}</span>}
        </label>
        <label className="field">
          <span>New password</span>
          <input
            autoComplete="new-password"
            type="password"
            {...registerField('password')}
            aria-invalid={Boolean(errors.password)}
          />
          <span className="field-hint">At least 12 characters.</span>
          {errors.password && <span className="field-error">{errors.password.message}</span>}
        </label>
        <label className="field">
          <span>Confirm new password</span>
          <input
            autoComplete="new-password"
            type="password"
            {...registerField('passwordConfirmation')}
            aria-invalid={Boolean(errors.passwordConfirmation)}
          />
          {errors.passwordConfirmation && (
            <span className="field-error">{errors.passwordConfirmation.message}</span>
          )}
        </label>
        <LoadingButton loading={mutation.isPending} loadingText="Updating…" className="button button-primary button-full" disabled={mutation.isPending} type="submit">
          Update password
        </LoadingButton>
      </form>
      <p className="auth-footer"><Link to="/login">Back to sign in</Link></p>
    </AuthFormLayout>
  );
}
