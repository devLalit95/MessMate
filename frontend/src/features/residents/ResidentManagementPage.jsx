import './resident-management.css';
import './resident-fields.css';
import { LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import {
  createResident,
  listResidents,
  updateResident,
  updateResidentStatus,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';

const rentSchema = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Enter rent with up to 2 decimal places')
  .refine((value) => /[1-9]/.test(value), 'Rent must be greater than zero');

const residentFields = z.object({
  fullName: z.string().trim().min(2, 'Enter the resident name').max(100),
  email: z.email().max(254),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(500).optional(),
  emergencyName: z.string().trim().optional(),
  emergencyPhone: z.string().trim().optional(),
  emergencyRelationship: z.string().trim().optional(),
  roomNumber: z.string().trim().max(30).optional(),
  joiningDate: z.iso.date().optional().or(z.literal('')),
  leavingDate: z.iso.date().optional().or(z.literal('')),
  monthlyRent: z.union([rentSchema, z.literal('')]),
});

function validateResidentFields(values, context) {
  if (
    values.leavingDate &&
    values.joiningDate &&
    values.leavingDate < values.joiningDate
  ) {
    context.addIssue({
      code: 'custom',
      path: ['leavingDate'],
      message: 'Leaving date cannot be before joining date',
    });
  }
  if (
    (values.emergencyName || values.emergencyPhone || values.emergencyRelationship) &&
    !(
      values.emergencyName &&
      values.emergencyPhone &&
      values.emergencyRelationship
    )
  ) {
    context.addIssue({
      code: 'custom',
      path: ['emergencyName'],
      message: 'Complete all emergency contact fields',
    });
  }
}

const createSchema = residentFields
  .extend({
    joiningDate: z.iso.date(),
    monthlyRent: rentSchema,
    temporaryPassword: z
      .string()
      .min(12, 'Temporary password must have at least 12 characters')
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: 'Temporary password must be at most 72 bytes',
      }),
  })
  .superRefine(validateResidentFields);

const editSchema = residentFields.superRefine(validateResidentFields);

function residentPayload(values, isEditing) {
  const payload = {
    fullName: values.fullName,
    email: values.email,
  };
  for (const field of ['phone', 'address']) {
    if (values[field] || values[field] === '') {
      payload[field] = values[field];
    }
  }
  if (values.roomNumber) {
    payload.roomNumber = values.roomNumber;
  } else if (isEditing) {
    payload.roomNumber = null;
  }
  if (values.emergencyName || values.emergencyPhone || values.emergencyRelationship) {
    payload.emergencyContact = {
      name: values.emergencyName,
      phone: values.emergencyPhone,
      relationship: values.emergencyRelationship,
    };
  } else if (isEditing) {
    payload.emergencyContact = null;
  }
  if (values.joiningDate) {
    payload.joiningDate = values.joiningDate;
  }
  if (values.leavingDate) {
    payload.leavingDate = values.leavingDate;
  } else if (isEditing) {
    payload.leavingDate = null;
  }
  if (values.monthlyRent) {
    payload.monthlyRent = values.monthlyRent;
  }
  if (!isEditing) {
    payload.temporaryPassword = values.temporaryPassword;
  }
  return payload;
}

function ResidentForm({ resident, onClose, onSaved }) {
  const isEditing = Boolean(resident);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEditing ? editSchema : createSchema),
    defaultValues: {
      fullName: resident?.fullName ?? '',
      email: resident?.email ?? '',
      phone: resident?.phone ?? '',
      address: resident?.address ?? '',
      emergencyName: resident?.emergencyContact?.name ?? '',
      emergencyPhone: resident?.emergencyContact?.phone ?? '',
      emergencyRelationship: resident?.emergencyContact?.relationship ?? '',
      roomNumber: resident?.roomNumber ?? '',
      joiningDate: resident?.joiningDate ?? '',
      leavingDate: resident?.leavingDate ?? '',
      monthlyRent: resident?.monthlyRent ?? '',
      temporaryPassword: '',
    },
  });
  const mutation = useMutation({
    mutationFn: (values) =>
      isEditing
        ? updateResident(resident.id, residentPayload(values, true))
        : createResident(residentPayload(values, false)),
    onSuccess: onSaved,
  });

  const field = (name, label, type = 'text', options = {}) => (
    <label className="field" key={name}>
      <span>{label}</span>
      <input
        type={type}
        {...register(name)}
        aria-invalid={Boolean(errors[name])}
        {...options}
      />
      {errors[name] && <span className="field-error">{errors[name].message}</span>}
    </label>
  );

  return (
    <form
      className="resident-form"
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      noValidate
    >
      <div className="resident-form-heading">
        <div>
          <p className="eyebrow">{isEditing ? 'Resident record' : 'New resident'}</p>
          <h2>{isEditing ? 'Edit resident' : 'Add a resident'}</h2>
        </div>
        <button className="button button-secondary" onClick={onClose} type="button">
          Cancel
        </button>
      </div>
      {mutation.error && (
        <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
      )}
      <div className="resident-form-grid">
        {field('fullName', 'Full name')}
        {field('email', 'Email address', 'email', { autoComplete: 'email' })}
        {field('phone', 'Phone number', 'tel', { autoComplete: 'tel' })}
        {field('roomNumber', 'Room number')}
        {field('address', 'Address')}
        {field('joiningDate', 'Joining date', 'date')}
        {field('leavingDate', 'Leaving date (optional)', 'date')}
        {field('monthlyRent', 'Monthly rent (INR)', 'number', {
          min: '0.01',
          step: '0.01',
        })}
      </div>
      <fieldset className="resident-contact-fields">
        <legend>Emergency contact (optional)</legend>
        {field('emergencyName', 'Contact name')}
        {field('emergencyPhone', 'Contact phone', 'tel')}
        {field('emergencyRelationship', 'Relationship')}
      </fieldset>
      {!isEditing && field('temporaryPassword', 'Temporary password', 'password', {
        autoComplete: 'new-password',
      })}
      <p className="field-hint">
        {isEditing
          ? 'Residents manage their own contact phone, address, and emergency contact.'
          : 'The resident must change this password at first sign-in.'}
      </p>
      <LoadingButton
        className="button button-primary"
        loading={mutation.isPending}
        loadingText="Saving…"
        disabled={mutation.isPending}
        type="submit"
      >
        {isEditing ? 'Save changes' : 'Create resident'}
      </LoadingButton>
    </form>
  );
}

export function ResidentManagementPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formResident, setFormResident] = useState(undefined);
  const [showForm, setShowForm] = useState(false);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['residents', { search, status, page }],
    queryFn: () =>
      listResidents({
        search: search || undefined,
        status: status || undefined,
        page,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      }),
  });
  const statusMutation = useMutation({
    mutationFn: ({ residentId, nextStatus }) =>
      updateResidentStatus(residentId, nextStatus),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['residents'] }),
  });
  const residents = data?.data.residents ?? [];
  const meta = data?.meta;

  const closeForm = () => {
    setShowForm(false);
    setFormResident(undefined);
  };

  const onSaved = async () => {
    closeForm();
    await queryClient.invalidateQueries({ queryKey: ['residents'] });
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
        <div className="resident-page-heading">
          <div>
            <p className="eyebrow">Administration</p>
            <h1>Residents</h1>
            <p className="muted-copy">Manage resident accounts, rooms, and rent details.</p>
          </div>
          <button
            className="button button-primary"
            onClick={() => {
              setFormResident(undefined);
              setShowForm(true);
            }}
            type="button"
          >
            Add resident
          </button>
        </div>

        {showForm && (
          <ResidentForm
            key={formResident?.id ?? 'new'}
            resident={formResident}
            onClose={closeForm}
            onSaved={onSaved}
          />
        )}

        <form
          className="resident-filters"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <label className="field">
            <span>Search residents</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name, email, phone"
            />
          </label>
          <label className="field">
            <span>Account status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING_APPROVAL">Pending approval</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          <button className="button button-secondary" type="submit">Search</button>
        </form>

        {statusMutation.error && (
          <p className="form-error" role="alert">
            {getApiErrorMessage(statusMutation.error)}
          </p>
        )}
        {isLoading && <TableSkeleton label="Loading residents…" />}
        {error && (
          <div className="empty-state" role="alert">
            <p>{getApiErrorMessage(error)}</p>
            <button className="button button-secondary" onClick={() => refetch()} type="button">
              Retry
            </button>
          </div>
        )}
        {!isLoading && !error && residents.length === 0 && (
          <div className="empty-state">No residents match these filters.</div>
        )}
        {residents.length > 0 && (
          <>
            <ul className="resident-list">
              {residents.map((resident) => (
                <li className="resident-list-card" key={resident.id}>
                  <div className="resident-list-main">
                    <div className="resident-list-title">
                      <h2>{resident.fullName}</h2>
                      <span className={`status-badge status-${resident.status.toLowerCase()}`}>
                        {resident.status.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <p>{resident.email}</p>
                    {resident.phone && <p>{resident.phone}</p>}
                    <dl className="resident-details">
                      <div><dt>Room</dt><dd>{resident.roomNumber || '—'}</dd></div>
                      <div><dt>Monthly rent</dt><dd>{resident.monthlyRent ? `₹${resident.monthlyRent}` : '—'}</dd></div>
                      <div><dt>Joined</dt><dd>{resident.joiningDate || '—'}</dd></div>
                    </dl>
                  </div>
                  <div className="resident-actions">
                    {resident.status !== 'PENDING_APPROVAL' && (
                      <>
                        <button
                          className="button button-secondary"
                          onClick={() => {
                            setFormResident(resident);
                            setShowForm(true);
                          }}
                          type="button"
                        >
                          Edit
                        </button>
                        <LoadingButton
                          className="button button-secondary"
                          loading={statusMutation.isPending && statusMutation.variables?.residentId === resident.id}
                          loadingText={resident.status === 'ACTIVE' ? 'Deactivating…' : 'Activating…'}
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              residentId: resident.id,
                              nextStatus: resident.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                            })
                          }
                          type="button"
                        >
                          {resident.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </LoadingButton>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <nav className="pagination" aria-label="Resident pages">
              <span>{meta?.total ?? 0} residents</span>
              <div>
                <button
                  className="button button-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous
                </button>
                <span>Page {meta?.page ?? page} of {Math.max(1, meta?.pages ?? 1)}</span>
                <button
                  className="button button-secondary"
                  disabled={!meta || page >= meta.pages}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </nav>
          </>
        )}
      </section>
    </main>
  );
}
