import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import {
  getOwnResidentProfile,
  updateOwnResidentProfile,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';

const profileSchema = z
  .object({
    phone: z.string().trim().max(30),
    address: z.string().trim().max(500),
    emergencyName: z.string().trim(),
    emergencyPhone: z.string().trim(),
    emergencyRelationship: z.string().trim(),
  })
  .refine(
    (values) =>
      !values.emergencyName &&
      !values.emergencyPhone &&
      !values.emergencyRelationship
        ? true
        : Boolean(
            values.emergencyName &&
              values.emergencyPhone &&
              values.emergencyRelationship,
          ),
    { path: ['emergencyName'], message: 'Complete all emergency contact fields' },
  );

export function ResidentProfilePage() {
  const queryClient = useQueryClient();
  const { data: resident, isLoading, error } = useQuery({
    queryKey: ['residents', 'me'],
    queryFn: getOwnResidentProfile,
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      phone: '',
      address: '',
      emergencyName: '',
      emergencyPhone: '',
      emergencyRelationship: '',
    },
  });

  useEffect(() => {
    if (resident) {
      reset({
        phone: resident.phone ?? '',
        address: resident.address ?? '',
        emergencyName: resident.emergencyContact?.name ?? '',
        emergencyPhone: resident.emergencyContact?.phone ?? '',
        emergencyRelationship: resident.emergencyContact?.relationship ?? '',
      });
    }
  }, [resident, reset]);

  const mutation = useMutation({
    mutationFn: (values) => {
      const details = {
        phone: values.phone,
        address: values.address,
      };
      if (values.emergencyName || values.emergencyPhone || values.emergencyRelationship) {
        details.emergencyContact = {
          name: values.emergencyName,
          phone: values.emergencyPhone,
          relationship: values.emergencyRelationship,
        };
      } else {
        details.emergencyContact = null;
      }
      return updateOwnResidentProfile(details);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['residents', 'me'] });
    },
  });

  const field = (name, label, type = 'text') => (
    <label className="field" key={name}>
      <span>{label}</span>
      <input type={type} {...register(name)} aria-invalid={Boolean(errors[name])} />
      {errors[name] && <span className="field-error">{errors[name].message}</span>}
    </label>
  );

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
        <p className="eyebrow">Resident account</p>
        <h1>My profile</h1>
        {isLoading && <p className="page-status">Loading profile…</p>}
        {error && <p className="form-error" role="alert">{getApiErrorMessage(error)}</p>}
        {resident && (
          <>
            <dl className="resident-details profile-readonly">
              <div><dt>Name</dt><dd>{resident.fullName}</dd></div>
              <div><dt>Email</dt><dd>{resident.email}</dd></div>
              <div><dt>Room</dt><dd>{resident.roomNumber || 'Not allocated'}</dd></div>
              <div><dt>Monthly rent</dt><dd>{resident.monthlyRent ? `₹${resident.monthlyRent}` : 'Not set'}</dd></div>
              <div><dt>Joining date</dt><dd>{resident.joiningDate || 'Not set'}</dd></div>
            </dl>
            <form
              className="resident-form profile-form"
              onSubmit={handleSubmit((values) => mutation.mutate(values))}
              noValidate
            >
              <h2>Contact information</h2>
              {mutation.error && (
                <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
              )}
              {field('phone', 'Phone number', 'tel')}
              {field('address', 'Address')}
              <fieldset className="resident-contact-fields">
                <legend>Emergency contact</legend>
                {field('emergencyName', 'Contact name')}
                {field('emergencyPhone', 'Contact phone', 'tel')}
                {field('emergencyRelationship', 'Relationship')}
              </fieldset>
              <button className="button button-primary" disabled={mutation.isPending} type="submit">
                {mutation.isPending ? 'Saving…' : 'Save profile'}
              </button>
              {mutation.isSuccess && (
                <p className="success-panel" role="status">Profile updated.</p>
              )}
            </form>
          </>
        )}
      </section>
    </main>
  );
}
