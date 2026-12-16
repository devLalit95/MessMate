import { LoadingButton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { AuthFormLayout } from './AuthFormLayout.jsx';
import { getApiErrorMessage } from './errors.js';
import { register as registerResident } from './api.js';

const registrationSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  email: z.email().max(254),
  phone: z.string().trim().max(30).optional(),
  password: z
    .string()
    .min(12, 'Use at least 12 characters')
    .refine((value) => new TextEncoder().encode(value).length <= 72, {
      message: 'Password must be at most 72 bytes',
    }),
});

export function RegisterPage() {
  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registrationSchema) });
  const mutation = useMutation({
    mutationFn: registerResident,
  });

  if (mutation.isSuccess) {
    return (
      <AuthFormLayout title="Request submitted">
        <div className="success-panel" role="status">
          Your registration is waiting for admin approval. You can sign in after
          your account is approved.
        </div>
        <Link className="button button-primary button-full" to="/login">
          Return to sign in
        </Link>
      </AuthFormLayout>
    );
  }

  return (
    <AuthFormLayout
      title="Create your account"
      description="Register as a resident. An admin must approve your account before sign-in."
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
          <span>Full name</span>
          <input
            autoComplete="name"
            type="text"
            {...registerField('fullName')}
            aria-invalid={Boolean(errors.fullName)}
          />
          {errors.fullName && <span className="field-error">{errors.fullName.message}</span>}
        </label>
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
          <span>Phone number <span className="muted-copy">(optional)</span></span>
          <input autoComplete="tel" type="tel" {...registerField('phone')} />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            autoComplete="new-password"
            type="password"
            {...registerField('password')}
            aria-invalid={Boolean(errors.password)}
          />
          <span className="field-hint">At least 12 characters.</span>
          {errors.password && <span className="field-error">{errors.password.message}</span>}
        </label>
        <LoadingButton loading={mutation.isPending} loadingText="Submitting…" className="button button-primary button-full" disabled={mutation.isPending} type="submit">
          Submit registration
        </LoadingButton>
      </form>
      <p className="auth-footer">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </AuthFormLayout>
  );
}
