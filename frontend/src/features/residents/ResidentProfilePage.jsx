import { CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import Money from '../../components/common/Money.jsx';
import './resident-profile.css';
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
    <main className="resident-profile">
      <section>
        <p className="resident-profile-crumb">Resident / My profile</p>
        <h1>My profile</h1>
        <p className="muted-copy">Manage permitted personal information</p>
        {isLoading && <CardSkeleton label="Loading profile…" />}
        {error && <p className="form-error" role="alert">{getApiErrorMessage(error)}</p>}
        {resident && (
          <div className="resident-profile-grid">
            <article className="mm-card resident-profile-info">
              <h2>Resident information</h2>
              <div className="resident-profile-identity"><span className="resident-profile-avatar" aria-hidden="true">{resident.fullName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><div><strong>{resident.fullName}</strong><p className="muted-copy">{resident.roomNumber ? `Room ${resident.roomNumber}` : 'Room not allocated'} · {resident.status === 'ACTIVE' ? 'Active resident' : resident.status}</p></div></div>
              <dl className="resident-profile-details"><div><dt>Joined</dt><dd>{resident.joiningDate || 'Not set'}</dd></div><div><dt>Monthly rent</dt><dd>{resident.monthlyRent != null ? <Money value={resident.monthlyRent} /> : 'Not set'}</dd></div><div><dt>Email</dt><dd>{resident.email}</dd></div></dl>
            </article>
            <form
              className="mm-card resident-profile-form"
              onSubmit={handleSubmit((values) => mutation.mutate(values))}
              noValidate
            >
              <h2>Edit contact details</h2>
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
              <LoadingButton loading={mutation.isPending} loadingText="Saving…" className="mm-btn mm-btn-primary" disabled={mutation.isPending} type="submit">
                Save changes
              </LoadingButton>
              {mutation.isSuccess && (
                <p className="success-panel" role="status">Profile updated.</p>
              )}
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
