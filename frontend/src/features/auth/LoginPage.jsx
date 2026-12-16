import { LoadingButton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthFormLayout } from './AuthFormLayout.jsx';
import { getApiErrorMessage } from './errors.js';
import { login } from './api.js';

const loginSchema = z.object({
  email: z.email().max(254),
  password: z
    .string()
    .min(1)
    .refine((value) => new TextEncoder().encode(value).length <= 72, {
      message: 'Password must be at most 72 bytes',
    }),
});

export function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (result) => {
      onLogin(result.user);
      navigate(result.user.mustChangePassword ? '/change-password' : '/app', {
        replace: true,
      });
    },
  });

  return (
    <AuthFormLayout
      title="Welcome back"
      description="Sign in to manage your MessMate account."
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        {mutation.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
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
        <label className="field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            type="password"
            {...registerField('password')}
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && <span className="field-error">{errors.password.message}</span>}
        </label>
        <Link className="auth-inline-link" to="/forgot-password">
          Forgot password?
        </Link>
        <LoadingButton loading={mutation.isPending} loadingText="Signing in…" className="button button-primary button-full" disabled={mutation.isPending} type="submit">
          Sign in
        </LoadingButton>
      </form>
      <p className="auth-footer">
        New to MessMate? <Link to="/register">Create a resident account</Link>
      </p>
    </AuthFormLayout>
  );
}
