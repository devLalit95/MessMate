import { TableSkeleton } from '../../components/common/feedback.jsx';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { listOwnAttendance } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import './resident-attendance.css';

const types = ['breakfast', 'lunch', 'dinner'];
const labels = { PRESENT: 'Marked', ABSENT: 'Absent', CANCELLED: 'Cancelled' };
function currentMonth() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }

export function ResidentAttendancePage() {
  const [month, setMonth] = useState(currentMonth);
  const [year, number] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const start = `${month}-01`;
  const end = `${month}-${String(days).padStart(2, '0')}`;
  const query = useQuery({ queryKey: ['attendance', 'own', 'month', month], queryFn: () => listOwnAttendance({ dateFrom: start, dateTo: end, limit: 100 }) });
  const records = query.data?.data.attendance ?? [];
  const lookup = new Map(records.map((record) => [`${record.date}-${record.mealType}`, record]));
  const offset = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${start}T00:00:00Z`));
  return <main className="resident-attendance"><header><p className="resident-attendance-crumb">Resident / Attendance history</p><h1>Attendance history</h1><p className="muted-copy">Track your own meal records</p></header>
    <div className="resident-attendance-header"><label className="field"><span>Month</span><input type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /></label><Link className="mm-btn" to="/meals">Mark meals</Link></div>
    {query.isLoading && <TableSkeleton label="Loading attendance…" />}{query.error && <div role="alert"><p className="form-error">{getApiErrorMessage(query.error)}</p><button className="mm-btn" type="button" onClick={() => query.refetch()}>Retry</button></div>}
    {!query.isLoading && !query.error && <><div className="resident-attendance-stats"><article className="mm-stat" data-tone="success"><span className="mm-label">Marked</span><div className="mm-stat-value">{records.filter((item) => item.status === 'PRESENT').length}</div><span className="mm-stat-note">{monthLabel}</span></article><article className="mm-stat" data-tone="warning"><span className="mm-label">Absent or cancelled</span><div className="mm-stat-value">{records.filter((item) => item.status !== 'PRESENT').length}</div><span className="mm-stat-note">Recorded statuses</span></article></div>
    <div className="resident-attendance-grid"><article className="mm-card"><h2>{monthLabel}</h2><div className="resident-attendance-calendar">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span className="calendar-heading" key={index}>{day}</span>)}{Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: days }, (_, index) => { const date = `${month}-${String(index + 1).padStart(2, '0')}`; return <div className="calendar-day" key={date}><span>{index + 1}</span><div>{types.map((type) => { const record = lookup.get(`${date}-${type}`); return <span key={type} className="calendar-dot" data-status={record?.status || 'NONE'} title={`${type}: ${labels[record?.status] || 'No record'}`} aria-label={`${type}: ${labels[record?.status] || 'No record'}`} />; })}</div></div>; })}</div><p className="resident-attendance-legend">Dots: breakfast, lunch, dinner · Green: marked · Red: absent or cancelled · Grey: no record</p></article>
    <article className="mm-card"><h2>Daily records</h2>{records.length ? <div className="mm-table"><table><thead><tr><th>Date</th>{types.map((type) => <th key={type}>{type}</th>)}</tr></thead><tbody>{[...new Set(records.map((record) => record.date))].sort().reverse().map((date) => <tr key={date}><td>{date}</td>{types.map((type) => <td key={type}>{labels[lookup.get(`${date}-${type}`)?.status] || '—'}</td>)}</tr>)}</tbody></table></div> : <p className="muted-copy">No attendance records for this month.</p>}</article></div></>}
  </main>;
}
