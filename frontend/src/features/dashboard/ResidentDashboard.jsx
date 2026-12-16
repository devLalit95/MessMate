import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, UserPlus, Wrench } from 'lucide-react';
import { cancelAttendance, listMeals, listOwnAttendance, listOwnBills, listOwnNotifications, markAttendance } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import MealTicket from '../../components/common/MealTicket.jsx';
import BillCard from '../../components/common/BillCard.jsx';
import { CutoffCountdown } from '../../components/domain/kitchen.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { CardSkeleton } from '../../components/common/feedback.jsx';
import './resident-dashboard.css';

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function LoadState({ query, children }) {
  if (query.isLoading) return <CardSkeleton />;
  if (query.error) return <div role="alert"><p className="form-error">{getApiErrorMessage(query.error)}</p><button className="mm-btn" type="button" onClick={() => query.refetch()}>Retry</button></div>;
  return children;
}

export function ResidentDashboard({ user }) {
  const today = localDate();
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
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'resident';
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const billCard = bill && { periodLabel: new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${bill.periodMonth}-01T00:00:00Z`)), dueLabel: bill.dueDate, status: bill.status, items: [{ label: 'Room rent', amount: bill.roomRent }, { label: 'Mess charges', amount: bill.messCharges }, { label: 'Guest meals', amount: bill.guestMealCharges }, ...bill.additionalCharges.map((item, index) => ({ label: `${item.name} (${index + 1})`, amount: item.amount })), ...(bill.discount !== '0.00' ? [{ label: 'Discount', amount: `-${bill.discount}` }] : [])], total: bill.totalPayable, paid: bill.amountPaid, balance: bill.outstandingBalance, percentPaid: bill.percentPaid };
  return <div className="resident-home">
    <div><p className="resident-home-crumb">Resident / Home</p><h1>{greeting}, {firstName}</h1><p className="muted-copy">{dateLabel}</p></div>
    <section className="resident-home-hero"><div><span className="mm-label">Your mess, your day</span><h2>What’s cooking today?</h2><p>Mark your meals before the cutoff and keep track of everything in one place.</p></div><Link className="mm-btn mm-btn-primary" to="/meals">Weekly menu</Link></section>
    <div className="resident-home-grid"><section><div className="resident-home-section-title"><h2>Today’s meals</h2><Link className="mm-btn" to="/meals">View menu</Link></div>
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
    </LoadState></LoadState></section>
    <div className="resident-home-side"><LoadState query={bills}>{billCard ? <BillCard bill={billCard} footer={<Link className="mm-btn" to="/payments">View bills</Link>} /> : <article className="mm-card"><h3>Current bill</h3><p className="muted-copy">No bill for this month.</p><Link className="mm-btn" to="/payments">View bills</Link></article>}</LoadState>
    <article className="mm-card resident-updates"><h3>Latest updates</h3><LoadState query={notifications}>{messages.length ? messages.map((item) => <div className="resident-update" key={item.id}><span className="resident-update-dot" data-read={item.isRead} aria-hidden="true" /><div><strong>{item.title}</strong><p>{item.message}</p></div>{item.createdAt && <time dateTime={item.createdAt}>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(item.createdAt))}</time>}</div>) : <p className="muted-copy">No notifications yet.</p>}</LoadState><Link className="mm-btn" to="/notifications">All notifications</Link></article></div></div>
    <section><div className="resident-home-section-title"><h2>Quick actions</h2></div><div className="resident-quick-actions">{[{ title: 'Apply for leave', description: 'Let us know when you’ll be away.', to: '/leave', icon: CalendarDays }, { title: 'Request guest meal', description: 'Arrange a meal for your guests.', to: '/guest-meals', icon: UserPlus }, { title: 'Report an issue', description: 'Tell us what needs attention.', to: '/complaints', icon: Wrench }].map(({ title, description, to, icon: Icon }) => <Link className="mm-card resident-quick-link" to={to} key={to}><span className="resident-quick-icon"><Icon size={19} aria-hidden="true" /></span><span><strong>{title}</strong><small>{description}</small></span><ArrowRight size={17} aria-hidden="true" /></Link>)}</div></section>
  </div>;
}
