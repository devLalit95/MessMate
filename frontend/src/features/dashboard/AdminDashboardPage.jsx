import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { downloadDashboardReport, getAdminDashboard } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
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
      {dashboard.isLoading && <p className="page-status">Loading dashboard…</p>}
      {dashboard.error && <p className="form-error" role="alert">{getApiErrorMessage(dashboard.error)}</p>}
      {data && <>
        <section className="metric-grid" aria-label="Operational summary">
          {[["Total residents", data.statistics.totalResidents], ["Active residents", data.statistics.activeResidents], ["Today's expected meals", data.statistics.expectedMeals], ["Today's attendance", data.statistics.mealAttendance], ["Pending payments", data.statistics.pendingPayments], ["Pending complaints", data.statistics.pendingComplaints], ["Pending leave requests", data.statistics.pendingLeaveRequests]].map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
        </section>
        <section className="financial-card"><div><p className="eyebrow">Financial position · {data.periodMonth}</p><h2>Charges, cash, costs & payables</h2></div><div className="financial-grid">
          {[["Charges generated", data.financial.chargesGenerated], ["Payments received", data.financial.actualPaymentsReceived], ["Expenses incurred", data.financial.expensesIncurred], ["Expenses paid", data.financial.actualExpensesPaid], ["Resident dues outstanding", data.financial.outstandingResidentDues], ["Supplier payables", data.financial.pendingSupplierPayables]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{currency(value)}</strong></div>)}
        </div><p className="muted-copy">Billing charges and recorded collections are intentionally separate from incurred and paid expenses; this is not a cash-balance calculation.</p></section>
        <section className="dashboard-split"><div className="report-card"><h2>Expense categories</h2>{data.analytics.expensesByCategory.length ? <ul>{data.analytics.expensesByCategory.map((item) => <li key={item.category}><span>{item.category}</span><strong>{currency(item.amount)}</strong></li>)}</ul> : <p className="muted-copy">No expenses recorded this month.</p>}</div><div className="report-card"><h2>Charges vs expenses</h2><ul>{data.analytics.monthlyChargesVsExpenses.map((item) => <li key={item.periodMonth}><span>{item.periodMonth}</span><strong>{currency(item.chargesGenerated)} / {currency(item.expensesIncurred)}</strong></li>)}</ul></div></section>
        <section className="report-card"><h2>Resident payment collection</h2>{data.analytics.residentPaymentCollection.length ? <ul>{data.analytics.residentPaymentCollection.map((item) => <li key={item.residentName}><span>{item.residentName}</span><strong>{currency(item.amount)}</strong></li>)}</ul> : <p className="muted-copy">No resident payments recorded this month.</p>}</section>
        <section className="reports-card"><h2>Export reports</h2>{downloadError && <p className="form-error" role="alert">{downloadError}</p>}<div className="export-list">{reportTypes.map((type) => <div key={type}><span>{type.replaceAll('-', ' ')}</span><button className="button button-secondary" onClick={() => download(type, 'xlsx')} type="button">Excel</button><button className="button button-secondary" onClick={() => download(type, 'pdf')} type="button">PDF</button></div>)}</div></section>
      </>}
    </section>
  </main>;
}
