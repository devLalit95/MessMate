import { CardSkeleton, InlineLoader, TableSkeleton } from '../../components/common/feedback.jsx';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { listOwnAttendance, listOwnBills, listOwnNotifications } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import BillCard from '../../components/common/BillCard.jsx';
import './resident-dashboard.css';

export function ResidentOverviewPage() {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const attendance = useQuery({ queryKey: ['attendance', 'own', 'month', month], queryFn: () => listOwnAttendance({ dateFrom: `${month}-01`, dateTo: `${month}-${lastDay}`, limit: 100 }) });
  const bills = useQuery({ queryKey: ['payments', 'bills', 'own', month], queryFn: () => listOwnBills({ periodMonth: month, limit: 100 }) });
  const notifications = useQuery({ queryKey: ['notifications', 'dashboard'], queryFn: () => listOwnNotifications({ limit: 3 }) });
  const bill = bills.data?.data.bills?.[0];
  const records = attendance.data?.data.attendance ?? [];
  return <main className="resident-home"><header><p className="resident-home-crumb">Resident / Dashboard</p><h1>Your dashboard</h1><p className="muted-copy">Personal overview · {month}</p></header>
    <div className="resident-home-grid"><article className="mm-card"><h2>Meal attendance</h2>{attendance.isLoading ? <TableSkeleton label="Loading attendance…" /> : attendance.error ? <p className="form-error" role="alert">{getApiErrorMessage(attendance.error)}</p> : <p>{records.filter((item) => item.status === 'PRESENT').length} meals marked this month.</p>}<Link className="mm-btn" to="/attendance">Attendance history</Link></article>
    {bills.isLoading ? <CardSkeleton label="Loading bills…" /> : bills.error ? <p className="form-error" role="alert">{getApiErrorMessage(bills.error)}</p> : bill ? <BillCard bill={{ periodLabel: bill.periodMonth, dueLabel: bill.dueDate, status: bill.status, items: [{ label: 'Room rent', amount: bill.roomRent }, { label: 'Mess charges', amount: bill.messCharges }, { label: 'Guest meals', amount: bill.guestMealCharges }, ...(bill.additionalCharges || []).map((item, index) => ({ label: `${item.name} (${index + 1})`, amount: item.amount })), ...(bill.discount !== '0.00' ? [{ label: 'Discount', amount: `-${bill.discount}` }] : [])], total: bill.totalPayable, paid: bill.amountPaid, balance: bill.outstandingBalance, percentPaid: bill.percentPaid }} footer={<Link className="mm-btn" to="/payments">View bills</Link>} /> : <article className="mm-card"><h2>Current bill</h2><p>No bill for this month.</p><Link className="mm-btn" to="/payments">View bills</Link></article>}</div>
    <div className="resident-home-grid"><article className="mm-card resident-updates"><h2>Recent activity</h2>{notifications.isLoading ? <InlineLoader dots label="Loading updates…" /> : notifications.error ? <p className="form-error" role="alert">{getApiErrorMessage(notifications.error)}</p> : (notifications.data?.data.notifications ?? []).length ? notifications.data.data.notifications.map((item) => <div className="resident-update" key={item.id}><div><strong>{item.title}</strong><p>{item.message}</p></div></div>) : <p>No recent updates.</p>}<Link className="mm-btn" to="/notifications">Notifications</Link></article><article className="mm-card"><h2>Requests</h2><p>View your leave and maintenance requests.</p><Link className="mm-btn" to="/leave">Leave requests</Link>{' '}<Link className="mm-btn" to="/complaints">Track complaints</Link></article></div></main>;
}
