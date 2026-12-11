import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { cancelAttendance, listMeals, listOwnAttendance, listOwnBills, listOwnNotifications, markAttendance } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import MealTicket from '../../components/common/MealTicket.jsx';
import { DueBanner } from '../../components/domain/finance.jsx';
import { CutoffCountdown } from '../../components/domain/kitchen.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function LoadState({ query, children }) {
  if (query.isLoading) return <p className="muted-copy" role="status">Loading…</p>;
  if (query.error) return <div role="alert"><p className="form-error">{getApiErrorMessage(query.error)}</p><button className="mm-btn" type="button" onClick={() => query.refetch()}>Retry</button></div>;
  return children;
}

export function ResidentDashboard({ user }) {
  const today = localDate();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [actionError, setActionError] = useState('');
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const meals = useQuery({ queryKey: ['attendance', 'meals', today], queryFn: () => listMeals({ date: today, status: 'PUBLISHED', limit: 100 }) });
  const attendance = useQuery({ queryKey: ['attendance', 'own', today], queryFn: () => listOwnAttendance({ date: today, limit: 100 }) });
  const bills = useQuery({ queryKey: ['payments', 'bills', 'own', today.slice(0, 7)], queryFn: () => listOwnBills({ periodMonth: today.slice(0, 7), limit: 100 }) });
  const notifications = useQuery({ queryKey: ['notifications', 'dashboard'], queryFn: () => listOwnNotifications({ limit: 3 }) });
  const updateAttendance = useMutation({
    mutationFn: ({ mealId, cancel }) => cancel ? cancelAttendance(mealId) : markAttendance(mealId),
    onSuccess: async () => { setActionError(''); await queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] }); },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });
  const records = new Map((attendance.data?.data.attendance ?? []).map((item) => [item.mealId, item]));
  const bill = bills.data?.data.bills?.[0];
  const messages = notifications.data?.data.notifications ?? [];
  return <div className="mm-stack">
    <div><p className="muted-copy">Welcome,</p><h1 className="resident-welcome-name">{user?.fullName}</h1></div>
    <LoadState query={bills}>{bill && bill.status !== 'PAID' && <DueBanner amount={bill.outstandingBalance} dueLabel={bill.dueDate} overdue={bill.status === 'OVERDUE'} onView={() => navigate('/payments')} actionLabel="View bill" />}</LoadState>
    <div className="resident-dashboard-heading"><span className="mm-label">Today’s meals</span><Link to="/meals">Weekly menu</Link></div>
    <LoadState query={meals}><LoadState query={attendance}>
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {(meals.data?.data.meals ?? []).length ? <div className="mm-stack">{meals.data.data.meals.map((meal) => {
        const record = records.get(meal.id);
        const present = record?.status === 'PRESENT';
        const closed = !meal.attendanceCutoff || now >= Date.parse(meal.attendanceCutoff);
        if (record && !present) return <div key={meal.id}><MealTicket kind={meal.mealType} time={`${meal.startTime}–${meal.endTime}`} items={meal.menuItems} locked /><StatusBadge status={record.status} /></div>;
        return <MealTicket key={meal.id} kind={meal.mealType} time={`${meal.startTime}–${meal.endTime}`} items={meal.menuItems} attending={present} locked={closed} loading={updateAttendance.isPending} onToggle={() => updateAttendance.mutate({ mealId: meal.id, cancel: present })} cutoffLabel={!closed && <CutoffCountdown deadline={meal.attendanceCutoff} />} />;
      })}</div> : <p className="muted-copy">No published meals for today.</p>}
      <Link to="/attendance">View attendance</Link>
    </LoadState></LoadState>
    <div className="resident-dashboard-heading"><span className="mm-label">Updates</span><Link to="/notifications">View all</Link></div>
    <LoadState query={notifications}>{messages.length ? messages.map((item) => <article className="mm-ann" key={item.id}><strong>{item.title}</strong><p>{item.message}</p></article>) : <p className="muted-copy">No notifications yet.</p>}</LoadState>
  </div>;
}
