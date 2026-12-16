import { CardSkeleton } from '../../components/common/feedback.jsx';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { downloadDashboardReport, getAdminDashboard } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import StatCard from '../../components/common/StatCard.jsx';
import { ChartCard, LineTrendChart } from '../../components/common/charts.jsx';
import { ExportButtons } from '../../components/domain/reports.jsx';
import './dashboard.css';

const reportTypes = ['residents', 'attendance', 'leaves', 'guest-meals', 'complaints', 'payments', 'expenses'];
const currency = (value) => `₹${value}`;
const monthNow = () => new Date().toISOString().slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);
const monthEnd = (month) => {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
};

export function AdminDashboardPage() {
  const [periodMonth, setPeriodMonth] = useState(monthNow());
  const [date, setDate] = useState(today());
  const [downloadError, setDownloadError] = useState('');
  const dashboard = useQuery({ queryKey: ['dashboard', periodMonth, date], queryFn: () => getAdminDashboard({ periodMonth, date }) });
  const data = dashboard.data;
  const download = async (type, format) => {
    setDownloadError('');
    try {
      const blob = await downloadDashboardReport(type, format, { dateFrom: `${periodMonth}-01`, dateTo: monthEnd(periodMonth) });
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = `${type}-report.${format}`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setDownloadError(getApiErrorMessage(error)); }
  };
  return <main className="app-shell">
    <header className="app-header"><Link className="brand" to="/app"><span className="brand-mark">M</span><span>MessMate</span></Link><Link className="button button-secondary" to="/app">Home</Link></header>
    <section className="content-panel dashboard-page">
      <div className="dashboard-heading"><div><p className="eyebrow">Administration</p><h1>Dashboard & reports</h1><p className="muted-copy">A clear view of operations, billing, collections, and supplier payables.</p></div><div className="dashboard-filters"><label className="field"><span>Month</span><input type="month" value={periodMonth} onChange={(event) => setPeriodMonth(event.target.value)} /></label><label className="field"><span>Day</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label></div></div>
      {dashboard.isLoading && <CardSkeleton label="Loading dashboard…" />}
      {dashboard.error && <p className="form-error" role="alert">{getApiErrorMessage(dashboard.error)}</p>}
      {data && <>
        <section className="metric-grid" aria-label="Operational summary">
          {[["Total residents", data.statistics.totalResidents, 'success'], ["Active residents", data.statistics.activeResidents, 'success'], ["Expected meals", data.statistics.expectedMeals, 'info'], ["Meal attendance", data.statistics.mealAttendance, 'info'], ["Pending payments", data.statistics.pendingPayments, 'warning'], ["Pending complaints", data.statistics.pendingComplaints, 'danger'], ["Pending leave requests", data.statistics.pendingLeaveRequests, 'warning']].map(([label, value, tone]) => <StatCard key={label} label={label} value={value} tone={tone} />)}
        </section>
        <section className="financial-card"><div><p className="eyebrow">Financial position · {data.periodMonth}</p><h2>Charges, cash, costs & payables</h2></div><div className="financial-grid">
          {[["Charges generated", data.financial.chargesGenerated], ["Payments received", data.financial.actualPaymentsReceived], ["Expenses incurred", data.financial.expensesIncurred], ["Expenses paid", data.financial.actualExpensesPaid], ["Resident dues outstanding", data.financial.outstandingResidentDues], ["Supplier payables", data.financial.pendingSupplierPayables]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{currency(value)}</strong></div>)}
        </div><p className="muted-copy">Charges, collections, incurred expenses and payments use the selected month. Outstanding resident dues and supplier payables are current balances across all periods.</p></section>
        <section className="dashboard-split"><div className="report-card"><h2>Expense categories</h2>{data.analytics.expensesByCategory.length ? <ul>{data.analytics.expensesByCategory.map((item) => <li key={item.category}><span>{item.category}</span><strong>{currency(item.amount)}</strong></li>)}</ul> : <p className="muted-copy">No expenses recorded this month.</p>}</div><ChartCard title="Charges vs expenses" legend={[{ label: 'Charges', tone: 'success' }, { label: 'Expenses', tone: 'info' }]}><LineTrendChart series={[{ key: 'charges', label: 'Charges', tone: 'success' }, { key: 'expenses', label: 'Expenses', tone: 'info', dashed: true }]} data={data.analytics.monthlyChargesVsExpenses.map((item) => ({ label: item.periodMonth.slice(5), charges: Number(item.chargesGenerated), expenses: Number(item.expensesIncurred) }))} /><div className="report-card dashboard-chart-values"><ul aria-label="Monthly charges and expenses">{data.analytics.monthlyChargesVsExpenses.map((item) => <li key={item.periodMonth}><span>{item.periodMonth}</span><strong>{currency(item.chargesGenerated)} / {currency(item.expensesIncurred)}</strong></li>)}</ul></div></ChartCard></section>
        <section className="report-card"><h2>Resident payment collection</h2>{data.analytics.residentPaymentCollection.length ? <ul>{data.analytics.residentPaymentCollection.map((item) => <li key={item.residentName}><span>{item.residentName}</span><strong>{currency(item.amount)}</strong></li>)}</ul> : <p className="muted-copy">No resident payments recorded this month.</p>}</section>
        <section className="reports-card"><h2>Export reports</h2>{downloadError && <p className="form-error" role="alert">{downloadError}</p>}<div className="export-list">{reportTypes.map((type) => <div key={type}><span>{type.replaceAll('-', ' ')}</span><ExportButtons onExcel={() => download(type, 'xlsx')} onPdf={() => download(type, 'pdf')} /></div>)}</div></section>
      </>}
    </section>
  </main>;
}
