import { CardSkeleton, TableSkeleton } from '../../components/common/feedback.jsx';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelAttendance, listMeals, listOwnAttendance, markAttendance } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import MealTicket from '../../components/common/MealTicket.jsx';
import { CutoffCountdown } from '../../components/domain/kitchen.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import './resident-meals.css';

function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function addDays(date, days) {
  const result = new Date(`${date}T12:00:00`);
  result.setDate(result.getDate() + days);
  return dateString(result);
}
const types = ['breakfast', 'lunch', 'dinner'];

export function ResidentMealsPage() {
  const [now, setNow] = useState(() => Date.now());
  const today = dateString(new Date(now));
  const [weekStart, setWeekStart] = useState(() => dateString(new Date()));
  const queryClient = useQueryClient();
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const meals = useQuery({ queryKey: ['meals', 'resident-week', weekStart], queryFn: () => listMeals({ dateFrom: weekStart, dateTo: addDays(weekStart, 6), limit: 100 }) });
  const todayMeals = useQuery({ queryKey: ['attendance', 'meals', today], queryFn: () => listMeals({ date: today, status: 'PUBLISHED', limit: 100 }) });
  const attendance = useQuery({ queryKey: ['attendance', 'own', today], queryFn: () => listOwnAttendance({ date: today, limit: 100 }) });
  const mutation = useMutation({ mutationFn: ({ mealId, present }) => present ? cancelAttendance(mealId) : markAttendance(mealId), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] }) });
  const records = new Map((attendance.data?.data.attendance ?? []).map((item) => [item.mealId, item]));
  const tickets = [...(todayMeals.data?.data.meals ?? [])].sort((a, b) => types.indexOf(a.mealType) - types.indexOf(b.mealType));
  const weeklyMeals = meals.data?.data.meals ?? [];
  return <main className="resident-meals"><header><p className="resident-meals-crumb">Resident / Meals &amp; menu</p><h1>Meals &amp; menu</h1><p className="muted-copy">Published menus and meal attendance</p></header>
    <section className="resident-meals-section"><h2>Today’s meal tickets</h2>
      {(todayMeals.isLoading || attendance.isLoading) && <CardSkeleton label="Loading today’s meals…" />}
      {(todayMeals.error || attendance.error || mutation.error) && <p className="form-error" role="alert">{getApiErrorMessage(todayMeals.error || attendance.error || mutation.error)}</p>}
      {!todayMeals.isLoading && !attendance.isLoading && !todayMeals.error && !attendance.error && (tickets.length ? <div className="resident-meal-tickets">{tickets.map((meal) => {
        const record = records.get(meal.id); const present = record?.status === 'PRESENT'; const closed = !meal.attendanceCutoff || now >= Date.parse(meal.attendanceCutoff);
        return <div key={meal.id}><MealTicket kind={meal.mealType} time={`${meal.startTime}–${meal.endTime}`} items={meal.menuItems} attending={present} locked={closed || Boolean(record && !present)} loading={mutation.isPending} onToggle={() => mutation.mutate({ mealId: meal.id, present })} cutoffLabel={!closed && <CutoffCountdown deadline={meal.attendanceCutoff} />} />{record && !present && <StatusBadge status={record.status} />}</div>;
      })}</div> : <p className="muted-copy">No published meals for today.</p>)}
    </section>
    <section className="resident-meals-section"><div className="resident-meals-heading"><h2>Weekly menu</h2><label className="field"><span>Week starts</span><input type="date" value={weekStart} onChange={(event) => { if (event.target.value) setWeekStart(event.target.value); }} /></label></div>
      {meals.isLoading && <TableSkeleton label="Loading weekly menu…" />}{meals.error && <div role="alert"><p className="form-error">{getApiErrorMessage(meals.error)}</p><button className="mm-btn" type="button" onClick={() => meals.refetch()}>Retry</button></div>}
      {!meals.isLoading && !meals.error && <div className="mm-table resident-week-table"><table><thead><tr><th>Day</th>{types.map((type) => <th key={type}>{type}</th>)}</tr></thead><tbody>{Array.from({ length: 7 }, (_, index) => { const date = addDays(weekStart, index); return <tr key={date}><th scope="row">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`))}</th>{types.map((type) => { const meal = weeklyMeals.find((item) => item.date === date && item.mealType === type); return <td key={type}>{meal ? meal.menuItems.join(', ') : '—'}</td>; })}</tr>; })}</tbody></table></div>}
    </section></main>;
}
