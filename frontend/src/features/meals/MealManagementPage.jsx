import './meal-management.css';
import { CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../auth/authStore.js';
import { getApiErrorMessage } from '../auth/errors.js';
import { createMeal, listMeals, updateMeal } from '../auth/api.js';

const mealTypes = ['breakfast', 'lunch', 'dinner'];
const statuses = ['DRAFT', 'PUBLISHED', 'CANCELLED'];

function todayIso() {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function addDays(date, count) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + count);
  return value.toISOString().slice(0, 10);
}

function MealForm({ meal, onClose, onSaved }) {
  const [form, setForm] = useState({
    date: meal?.date ?? todayIso(),
    mealType: meal?.mealType ?? 'breakfast',
    menuItems: meal?.menuItems?.join('\n') ?? '',
    startTime: meal?.startTime ?? '08:00',
    endTime: meal?.endTime ?? '09:00',
    description: meal?.description ?? '',
    status: meal?.status ?? 'DRAFT',
  });
  const mutation = useMutation({
    mutationFn: (values) => {
      const payload = {
        ...values,
        menuItems: values.menuItems
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        description: values.description.trim() || undefined,
      };
      return meal
        ? updateMeal(meal.id, payload)
        : createMeal(payload);
    },
    onSuccess: onSaved,
  });

  const setField = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  return (
    <form
      className="meal-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.endTime <= form.startTime) {
          return;
        }
        mutation.mutate(form);
      }}
    >
      <div className="meal-form-heading">
        <div>
          <p className="eyebrow">{meal ? 'Meal record' : 'New meal'}</p>
          <h2>{meal ? 'Edit meal' : 'Create meal'}</h2>
        </div>
        <button className="button button-secondary" onClick={onClose} type="button">
          Cancel
        </button>
      </div>
      {mutation.error && (
        <p className="form-error" role="alert">{getApiErrorMessage(mutation.error)}</p>
      )}
      {form.endTime <= form.startTime && (
        <p className="form-error" role="alert">End time must be after start time.</p>
      )}
      <div className="meal-form-grid">
        <label className="field">
          <span>Date</span>
          <input name="date" type="date" value={form.date} onChange={setField} required />
        </label>
        <label className="field">
          <span>Meal type</span>
          <select name="mealType" value={form.mealType} onChange={setField}>
            {mealTypes.map((type) => (
              <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select name="status" value={form.status} onChange={setField}>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Start time</span>
          <input name="startTime" type="time" value={form.startTime} onChange={setField} required />
        </label>
        <label className="field">
          <span>End time</span>
          <input name="endTime" type="time" value={form.endTime} onChange={setField} required />
        </label>
        <label className="field meal-items-field">
          <span>Menu items (one per line)</span>
          <textarea name="menuItems" rows="4" value={form.menuItems} onChange={setField} required />
        </label>
        <label className="field meal-description-field">
          <span>Description (optional)</span>
          <textarea name="description" rows="3" value={form.description} onChange={setField} />
        </label>
      </div>
      <LoadingButton loading={mutation.isPending} loadingText="Saving…"
        className="button button-primary"
        disabled={mutation.isPending || form.endTime <= form.startTime || !form.menuItems.trim()}
        type="submit"
      >
        {meal ? 'Save changes' : 'Create meal'}
      </LoadingButton>
    </form>
  );
}

export function MealManagementPage() {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [status, setStatus] = useState('');
  const [mealType, setMealType] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMeal, setEditingMeal] = useState(undefined);

  const dateFrom = isAdmin ? undefined : selectedDate;
  const dateTo = isAdmin ? undefined : addDays(selectedDate, 6);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['meals', { selectedDate, status, mealType, isAdmin }],
    queryFn: () =>
      listMeals({
        ...(isAdmin ? { date: selectedDate } : { dateFrom, dateTo }),
        ...(status ? { status } : {}),
        ...(mealType ? { mealType } : {}),
        limit: 100,
      }),
  });
  const statusMutation = useMutation({
    mutationFn: ({ mealId, status: nextStatus }) =>
      updateMeal(mealId, { status: nextStatus }),
    onSuccess: onSaved,
  });

  const closeForm = () => {
    setShowForm(false);
    setEditingMeal(undefined);
  };
  const onSaved = async () => {
    closeForm();
    await queryClient.invalidateQueries({ queryKey: ['meals'] });
  };

  const meals = data?.data.meals ?? [];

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
        <div className="meal-page-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'Administration' : 'Dining'}</p>
            <h1>{isAdmin ? 'Meal management' : 'Weekly menu'}</h1>
            <p className="muted-copy">
              {isAdmin
                ? 'Create and publish daily meal schedules.'
                : 'View published meals for the next seven days.'}
            </p>
          </div>
          {isAdmin && (
            <button
              className="button button-primary"
              onClick={() => {
                setEditingMeal(undefined);
                setShowForm(true);
              }}
              type="button"
            >
              Create meal
            </button>
          )}
        </div>

        {showForm && (
          <MealForm meal={editingMeal} onClose={closeForm} onSaved={onSaved} />
        )}
        {statusMutation.error && (
          <p className="form-error" role="alert">
            {getApiErrorMessage(statusMutation.error)}
          </p>
        )}

        <div className="meal-filters">
          <label className="field">
            <span>{isAdmin ? 'Menu date' : 'Week starts'}</span>
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          {isAdmin && (
            <label className="field">
              <span>Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Meal type</span>
            <select value={mealType} onChange={(event) => setMealType(event.target.value)}>
              <option value="">All meals</option>
              {mealTypes.map((value) => (
                <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>
              ))}
            </select>
          </label>
        </div>

        {isLoading && <CardSkeleton label="Loading meals…" />}
        {error && (
          <div className="empty-state" role="alert">
            <p>{getApiErrorMessage(error)}</p>
            <button className="button button-secondary" onClick={() => refetch()} type="button">Retry</button>
          </div>
        )}
        {!isLoading && !error && meals.length === 0 && (
          <div className="empty-state">No meals match these filters.</div>
        )}
        {meals.length > 0 && (
          <ul className="meal-list">
            {meals.map((meal) => (
              <li className="meal-card" key={meal.id}>
                <div className="meal-card-heading">
                  <div>
                    <p className="eyebrow">{meal.date}</p>
                    <h2>{meal.mealType[0].toUpperCase() + meal.mealType.slice(1)}</h2>
                  </div>
                  {isAdmin && (
                    <span className={`status-badge status-${meal.status.toLowerCase()}`}>
                      {meal.status}
                    </span>
                  )}
                </div>
                <p className="meal-time">{meal.startTime}–{meal.endTime}</p>
                {meal.description && <p className="meal-description">{meal.description}</p>}
                <ul className="meal-items">
                  {meal.menuItems.map((item) => <li key={item}>{item}</li>)}
                </ul>
                {isAdmin && (
                  <div className="resident-actions">
                    <button
                      className="button button-secondary"
                      onClick={() => {
                        setEditingMeal(meal);
                        setShowForm(true);
                      }}
                      type="button"
                    >
                      Edit
                    </button>
                    {meal.status !== 'PUBLISHED' ? (
                      <LoadingButton
                        className="button button-primary"
                        loading={statusMutation.isPending && statusMutation.variables?.mealId === meal.id}
                        loadingText="Publishing…"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            mealId: meal.id,
                            status: 'PUBLISHED',
                          })
                        }
                        type="button"
                      >
                        Publish
                      </LoadingButton>
                    ) : (
                      <LoadingButton
                        className="button button-secondary"
                        loading={statusMutation.isPending && statusMutation.variables?.mealId === meal.id}
                        loadingText="Cancelling…"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            mealId: meal.id,
                            status: 'CANCELLED',
                          })
                        }
                        type="button"
                      >
                        Cancel
                      </LoadingButton>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
