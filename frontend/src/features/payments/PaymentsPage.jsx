import './payments.css';
import { CardSkeleton, LoadingButton, LoadingOverlay } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  generateBills,
  listBills,
  listOwnBills,
  listPayments,
  listOwnPayments,
  downloadPaymentReceipt,
  previewBills,
  recordPayment,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import { useAuthStore } from '../auth/authStore.js';
import { listResidents } from '../auth/api.js';
import BillCard from '../../components/common/BillCard.jsx';
import { PaymentHistoryList } from '../../components/domain/finance.jsx';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function PaymentsPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [periodMonth, setPeriodMonth] = useState(currentMonth());
  const [messMode, setMessMode] = useState('ATTENDANCE');
  const [messRate, setMessRate] = useState('50.00');
  const [fixedMessCharge, setFixedMessCharge] = useState('1500.00');
  const [dueDate, setDueDate] = useState('');
  const [discount, setDiscount] = useState('0.00');
  const [additionalCharges, setAdditionalCharges] = useState('');
  const [preview, setPreview] = useState(null);
  const [actionError, setActionError] = useState('');
  const [residentId, setResidentId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [method, setMethod] = useState('CASH');
  const [externalReference, setExternalReference] = useState('');

  const billQuery = useQuery({
    queryKey: ['payments', 'bills', isAdmin ? 'admin' : 'own', periodMonth],
    queryFn: () =>
      isAdmin
        ? listBills({ periodMonth, limit: 100 })
        : listOwnBills({ periodMonth, limit: 100 }),
  });

  const residentQuery = useQuery({
    queryKey: ['payments', 'residents'],
    queryFn: () => listResidents({ limit: 100, sortBy: 'fullName', sortOrder: 'asc' }),
    enabled: isAdmin,
  });

  const paymentQuery = useQuery({
    queryKey: ['payments', 'history', isAdmin ? 'admin' : 'own'],
    queryFn: () => isAdmin ? listPayments({ limit: 100 }) : listOwnPayments({ limit: 100 }),
    meta: { sectionLoader: true },
  });

  const downloadReceipt = async (payment) => {
    setActionError('');
    try {
      const blob = await downloadPaymentReceipt(payment.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `receipt-${payment.transactionId}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setActionError(getApiErrorMessage(error)); }
  };

  const billingPayload = () => ({
    periodMonth,
    messMode,
    ...(messMode === 'ATTENDANCE'
      ? { messRatePerMeal: messRate }
      : { fixedMessCharge }),
    dueDate,
    discount,
    additionalCharges: additionalCharges
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separator = line.lastIndexOf(':');
        return {
          name: separator >= 0 ? line.slice(0, separator).trim() : line,
          amount: separator >= 0 ? line.slice(separator + 1).trim() : '0.00',
        };
      })
      .filter((charge) => charge.name && charge.amount),
  });

  const previewMutation = useMutation({
    mutationFn: () => previewBills(billingPayload()),
    onSuccess: (items) => {
      setPreview(items);
      setActionError('');
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const generateMutation = useMutation({
    mutationFn: () => generateBills(billingPayload()),
    onSuccess: async () => {
      setPreview(null);
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      recordPayment({
        residentId,
        amount: paymentAmount,
        paymentDate,
        method,
        externalReference: externalReference || undefined,
      }),
    onSuccess: async () => {
      setResidentId('');
      setPaymentAmount('');
      setPaymentDate('');
      setExternalReference('');
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const bills = billQuery.data?.data.bills ?? [];
  const residents = residentQuery.data?.data.residents ?? [];
  const payments = paymentQuery.data?.data.payments ?? [];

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
        <div className="payment-page-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'Administration' : 'My account'}</p>
            <h1>{isAdmin ? 'Payments and bills' : 'My bills'}</h1>
            <p className="muted-copy">
              {isAdmin
                ? 'Preview, confirm, and record resident payments.'
                : 'Review your current and previous monthly bills.'}
            </p>
          </div>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}

        {isAdmin && (
          <>
            <form
              className="billing-form"
              onSubmit={(event) => {
                event.preventDefault();
                previewMutation.mutate();
              }}
            >
              <div>
                <p className="eyebrow">Monthly billing</p>
                <h2>Prepare bills</h2>
              </div>
              <div className="billing-form-grid">
                <label className="field">
                  <span>Billing period</span>
                  <input type="month" value={periodMonth} onChange={(event) => setPeriodMonth(event.target.value)} required />
                </label>
                <label className="field">
                  <span>Due date</span>
                  <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required />
                </label>
                <label className="field">
                  <span>Mess charge mode</span>
                  <select value={messMode} onChange={(event) => setMessMode(event.target.value)}>
                    <option value="ATTENDANCE">Attendance based</option>
                    <option value="FIXED">Fixed monthly</option>
                  </select>
                </label>
                {messMode === 'ATTENDANCE' ? (
                  <label className="field">
                    <span>Rate per present meal (INR)</span>
                    <input type="number" min="0" step="0.01" value={messRate} onChange={(event) => setMessRate(event.target.value)} />
                  </label>
                ) : (
                  <label className="field">
                    <span>Fixed mess charge (INR)</span>
                    <input type="number" min="0" step="0.01" value={fixedMessCharge} onChange={(event) => setFixedMessCharge(event.target.value)} />
                  </label>
                )}
                <label className="field">
                  <span>Discount (INR)</span>
                  <input type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
                </label>
                <label className="field billing-charges-field">
                  <span>Additional charges (Name:Amount, one per line)</span>
                  <textarea
                    rows="3"
                    value={additionalCharges}
                    onChange={(event) => setAdditionalCharges(event.target.value)}
                    placeholder={'Laundry:500.00\nMaintenance:250.00'}
                  />
                </label>
              </div>
              <LoadingButton loading={previewMutation.isPending} loadingText="Preparing…" className="button button-primary" disabled={!dueDate || previewMutation.isPending} type="submit">
                Preview bills
              </LoadingButton>
            </form>

            {preview && (
              <div className="bill-preview">
                <h2>Bill preview</h2>
                {preview.length === 0 && <p className="muted-copy">No active residents are available.</p>}
                {preview.length > 0 && (
                  <ul className="bill-preview-list">
                    {preview.map((bill) => (
                      <li key={bill.residentId}>
                        <strong>{bill.residentName}</strong>
                        <span>Rent ₹{bill.roomRent}</span>
                        <span>Mess ₹{bill.messCharges}</span>
                        <span>Guest meals ₹{bill.guestMealCharges}</span>
                        <span>Additional ₹{bill.additionalCharges}</span>
                        <span>Discount ₹{bill.discount}</span>
                        <strong>Total ₹{bill.totalPayable}</strong>
                      </li>
                    ))}
                  </ul>
                )}
                {preview.length > 0 && (
                  <LoadingButton loading={generateMutation.isPending} loadingText="Generating…"
                    className="button button-primary"
                    disabled={generateMutation.isPending}
                    onClick={() => generateMutation.mutate()}
                    type="button"
                  >
                    Confirm and generate
                  </LoadingButton>
                )}
              </div>
            )}

            <form
              className="payment-form"
              onSubmit={(event) => {
                event.preventDefault();
                paymentMutation.mutate();
              }}
            >
              <div>
                <p className="eyebrow">Payment recording</p>
                <h2>Record payment</h2>
              </div>
              <div className="payment-form-grid">
                <label className="field">
                  <span>Resident</span>
                  <select value={residentId} onChange={(event) => setResidentId(event.target.value)} required>
                    <option value="">Select resident</option>
                    {residents.map((resident) => (
                      <option key={resident.id} value={resident.id}>{resident.fullName}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Amount (INR)</span>
                  <input type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} required />
                </label>
                <label className="field">
                  <span>Payment date</span>
                  <input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required />
                </label>
                <label className="field">
                  <span>Method</span>
                  <select value={method} onChange={(event) => setMethod(event.target.value)}>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                  </select>
                </label>
                <label className="field payment-reference-field">
                  <span>External reference (optional)</span>
                  <input value={externalReference} onChange={(event) => setExternalReference(event.target.value)} />
                </label>
              </div>
              <LoadingButton loading={paymentMutation.isPending} loadingText="Recording…" className="button button-primary" disabled={paymentMutation.isPending} type="submit">
                Record payment
              </LoadingButton>
            </form>
          </>
        )}

        <div className="payment-filter-heading">
          <h2>Monthly bills</h2>
          <label className="field">
            <span>Period</span>
            <input type="month" value={periodMonth} onChange={(event) => setPeriodMonth(event.target.value)} />
          </label>
        </div>

        {billQuery.isLoading && <CardSkeleton label="Loading bills…" />}
        {billQuery.error && <p className="form-error" role="alert">{getApiErrorMessage(billQuery.error)}</p>}
        {!billQuery.isLoading && !billQuery.error && bills.length === 0 && (
          <div className="empty-state">No bills found for this period.</div>
        )}
        {bills.length > 0 && (
          <ul className="bill-list">
            {bills.map((bill) => (
              <li key={bill.id}>
                {isAdmin && bill.residentName && <p className="eyebrow">{bill.residentName}</p>}
                <BillCard bill={{ periodLabel: bill.periodMonth, dueLabel: bill.dueDate, status: bill.status, items: [{ label: 'Room rent', amount: bill.roomRent }, { label: 'Mess charges', amount: bill.messCharges }, { label: 'Guest meals', amount: bill.guestMealCharges }, ...(bill.additionalCharges || []).map((charge) => ({ label: charge.name, amount: charge.amount })), ...(bill.discount !== '0.00' ? [{ label: 'Discount', amount: `-${bill.discount}` }] : [])], total: bill.totalPayable, paid: bill.amountPaid, balance: bill.outstandingBalance, percentPaid: bill.percentPaid }} />
              </li>
            ))}
          </ul>
        )}

        {paymentQuery.error && <p className="form-error" role="alert">{getApiErrorMessage(paymentQuery.error)}</p>}
        {(!isAdmin || paymentQuery.isLoading || payments.length > 0) && (
          <div className="payment-history" id="payment-history">
            <h2>Payment history</h2>
            {paymentQuery.isLoading && <CardSkeleton label="Loading payments…" />}
            {paymentQuery.data && <LoadingOverlay loading={paymentQuery.isRefetching} label="Updating payment history…">
              <PaymentHistoryList payments={payments.map((payment) => ({ id: payment.id, dateLabel: isAdmin ? `${payment.residentName || 'Resident'} · ${payment.paymentDate}` : payment.paymentDate, methodLabel: payment.method, note: payment.transactionId, amount: payment.amount, onReceipt: () => downloadReceipt(payment) }))} />
            </LoadingOverlay>}
          </div>
        )}
      </section>
    </main>
  );
}
