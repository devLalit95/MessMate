import { CardSkeleton, InlineLoader, LoadingButton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createExpense,
  createExpenseCategory,
  downloadExpenseReceipt,
  getExpense,
  getMonthlyExpenseReport,
  listExpenseCategories,
  listExpenses,
  recordExpensePayment,
  updateExpense,
  uploadExpenseReceipt,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import './expenses.css';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function money(value) {
  return `₹${value}`;
}

export function ExpenseManagementPage() {
  const queryClient = useQueryClient();
  const [periodMonth, setPeriodMonth] = useState(currentMonth());
  const [categoryName, setCategoryName] = useState('');
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    categoryId: '',
    description: '',
    totalAmount: '',
    expenseDate: today(),
    vendor: '',
  });
  const [expandedExpenseId, setExpandedExpenseId] = useState('');
  const [editingExpense, setEditingExpense] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: today(),
    method: 'CASH',
    reference: '',
    notes: '',
  });
  const [receiptFile, setReceiptFile] = useState(null);
  const [actionError, setActionError] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['expenses', 'categories'],
    queryFn: listExpenseCategories,
  });
  const expensesQuery = useQuery({
    queryKey: ['expenses', 'list', periodMonth],
    queryFn: () => listExpenses({ periodMonth, limit: 100 }),
  });
  const reportQuery = useQuery({
    queryKey: ['expenses', 'report', periodMonth],
    queryFn: () => getMonthlyExpenseReport(periodMonth),
  });
  const detailsQuery = useQuery({
    queryKey: ['expenses', 'details', expandedExpenseId],
    queryFn: () => getExpense(expandedExpenseId),
    enabled: Boolean(expandedExpenseId),
  });

  const refreshExpenses = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['expenses', 'list'] }),
      queryClient.invalidateQueries({ queryKey: ['expenses', 'details'] }),
      queryClient.invalidateQueries({ queryKey: ['expenses', 'report'] }),
    ]);
  };
  const mutationOptions = {
    onSuccess: async () => {
      setActionError('');
      await refreshExpenses();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  };

  const categoryMutation = useMutation({
    mutationFn: createExpenseCategory,
    ...mutationOptions,
    onSuccess: async () => {
      setCategoryName('');
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['expenses', 'categories'] });
    },
  });
  const createMutation = useMutation({
    mutationFn: createExpense,
    ...mutationOptions,
    onSuccess: async () => {
      setExpenseForm({
        title: '',
        categoryId: '',
        description: '',
        totalAmount: '',
        expenseDate: today(),
        vendor: '',
      });
      setActionError('');
      await refreshExpenses();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ expenseId, details }) => updateExpense(expenseId, details),
    ...mutationOptions,
    onSuccess: async () => {
      setEditingExpense(null);
      setActionError('');
      await refreshExpenses();
    },
  });
  const paymentMutation = useMutation({
    mutationFn: ({ expenseId, details }) => recordExpensePayment(expenseId, details),
    ...mutationOptions,
    onSuccess: async () => {
      setPaymentForm({
        amount: '',
        paymentDate: today(),
        method: 'CASH',
        reference: '',
        notes: '',
      });
      setActionError('');
      await refreshExpenses();
    },
  });
  const receiptMutation = useMutation({
    mutationFn: ({ expenseId, file }) => uploadExpenseReceipt(expenseId, file),
    ...mutationOptions,
    onSuccess: async () => {
      setReceiptFile(null);
      setActionError('');
      await refreshExpenses();
    },
  });

  const categories = categoriesQuery.data ?? [];
  const expenses = expensesQuery.data?.data.expenses ?? [];
  const report = reportQuery.data;
  const details = detailsQuery.data;

  const downloadReceipt = async (expense) => {
    setActionError('');
    try {
      const file = await downloadExpenseReceipt(expense.id);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = expense.receipt.originalName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    }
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
      <section className="content-panel expense-page">
        <div className="expense-heading">
          <div>
            <p className="eyebrow">Administration</p>
            <h1>Expense management</h1>
            <p className="muted-copy">Track incurred costs, payments, receipts, and monthly balances.</p>
          </div>
          <label className="field">
            <span>Report month</span>
            <input
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </label>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {categoriesQuery.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(categoriesQuery.error)}</p>
        )}
        {reportQuery.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(reportQuery.error)}</p>
        )}

        <section className="expense-report" aria-label="Monthly expense summary">
          <div>
            <span>Total incurred</span>
            <strong>{money(report?.totalIncurred ?? '0.00')}</strong>
          </div>
          <div>
            <span>Paid this month</span>
            <strong>{money(report?.totalPaidDuringMonth ?? '0.00')}</strong>
          </div>
          <div>
            <span>Outstanding</span>
            <strong>{money(report?.outstandingForPeriodExpenses ?? '0.00')}</strong>
          </div>
          <div>
            <span>Expenses</span>
            <strong>{report?.expenseCount ?? 0}</strong>
          </div>
        </section>
        {report?.categories?.length > 0 && (
          <div className="expense-category-totals">
            <h2>Incurred by category</h2>
            <ul>
              {report.categories.map((category) => (
                <li key={category.name}>
                  <span>{category.name}</span>
                  <strong>{money(category.incurredAmount)}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="expense-section">
          <div>
            <p className="eyebrow">Record spending</p>
            <h2>Add expense</h2>
          </div>
          <form
            className="expense-form"
            onSubmit={(event) => {
              event.preventDefault();
              createMutation.mutate(expenseForm);
            }}
          >
            <label className="field">
              <span>Title</span>
              <input
                required
                minLength="2"
                maxLength="120"
                value={expenseForm.title}
                onChange={(event) => setExpenseForm({ ...expenseForm, title: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Category</span>
              <select
                required
                value={expenseForm.categoryId}
                onChange={(event) => setExpenseForm({ ...expenseForm, categoryId: event.target.value })}
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Total amount (INR)</span>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={expenseForm.totalAmount}
                onChange={(event) => setExpenseForm({ ...expenseForm, totalAmount: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Expense date</span>
              <input
                required
                type="date"
                value={expenseForm.expenseDate}
                onChange={(event) => setExpenseForm({ ...expenseForm, expenseDate: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Vendor / payee</span>
              <input
                maxLength="150"
                value={expenseForm.vendor}
                onChange={(event) => setExpenseForm({ ...expenseForm, vendor: event.target.value })}
              />
            </label>
            <label className="field expense-wide-field">
              <span>Description</span>
              <textarea
                rows="2"
                maxLength="1000"
                value={expenseForm.description}
                onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })}
              />
            </label>
            <LoadingButton loading={createMutation.isPending} loadingText="Saving…" className="button button-primary" disabled={createMutation.isPending} type="submit">
              Save expense
            </LoadingButton>
          </form>

          <form
            className="expense-category-form"
            onSubmit={(event) => {
              event.preventDefault();
              categoryMutation.mutate({ name: categoryName });
            }}
          >
            <label className="field">
              <span>Add a custom category</span>
              <input
                required
                minLength="2"
                maxLength="60"
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
              />
            </label>
            <LoadingButton className="button button-secondary" loading={categoryMutation.isPending} loadingText="Adding…" disabled={categoryMutation.isPending} type="submit">
              Add category
            </LoadingButton>
          </form>
        </section>

        <section className="expense-section">
          <div className="expense-list-heading">
            <div>
              <p className="eyebrow">Financial history</p>
              <h2>Expenses for {periodMonth}</h2>
            </div>
            <span className="muted-copy">{expenses.length} shown</span>
          </div>
          {expensesQuery.isLoading && <CardSkeleton label="Loading expenses…" />}
          {expensesQuery.error && (
            <p className="form-error" role="alert">{getApiErrorMessage(expensesQuery.error)}</p>
          )}
          {!expensesQuery.isLoading && expenses.length === 0 && (
            <p className="empty-state">No expenses recorded for this month.</p>
          )}
          <ul className="expense-list">
            {expenses.map((expense) => {
              const isExpanded = expandedExpenseId === expense.id;
              return (
                <li className="expense-card" key={expense.id}>
                  <div className="expense-card-heading">
                    <div>
                      <p className="eyebrow">{expense.category.name} · {expense.expenseDate}</p>
                      <h3>{expense.title}</h3>
                      <p className="muted-copy">{expense.vendor || 'No vendor'} · {expense.expenseId}</p>
                    </div>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => {
                        setExpandedExpenseId(isExpanded ? '' : expense.id);
                        setEditingExpense(null);
                        setActionError('');
                      }}
                    >
                      {isExpanded ? 'Hide details' : 'Manage'}
                    </button>
                  </div>
                  <div className="expense-amounts">
                    <span>Incurred <strong>{money(expense.incurredAmount)}</strong></span>
                    <span>Paid <strong>{money(expense.amountPaid)}</strong></span>
                    <span>Remaining <strong>{money(expense.remainingAmount)}</strong></span>
                    <span className={`expense-status expense-status-${expense.paymentStatus.toLowerCase()}`}>
                      {expense.paymentStatus.replace('_', ' ')}
                    </span>
                  </div>

                  {isExpanded && (
                    <div className="expense-details">
                      {detailsQuery.isLoading && <InlineLoader dots label="Loading payment history…" />}
                      {detailsQuery.error && (
                        <p className="form-error" role="alert">{getApiErrorMessage(detailsQuery.error)}</p>
                      )}
                      {editingExpense ? (
                        <form
                          className="expense-form"
                          onSubmit={(event) => {
                            event.preventDefault();
                            updateMutation.mutate({
                              expenseId: expense.id,
                              details: editingExpense,
                            });
                          }}
                        >
                          <label className="field">
                            <span>Title</span>
                            <input
                              required
                              value={editingExpense.title}
                              onChange={(event) => setEditingExpense({ ...editingExpense, title: event.target.value })}
                            />
                          </label>
                          <label className="field">
                            <span>Category</span>
                            <select
                              value={editingExpense.categoryId}
                              onChange={(event) => setEditingExpense({ ...editingExpense, categoryId: event.target.value })}
                            >
                              {categories.map((category) => (
                                <option key={category.id} value={category.id}>{category.name}</option>
                              ))}
                            </select>
                          </label>
                          <label className="field">
                            <span>Total amount (INR)</span>
                            <input
                              required
                              type="number"
                              min={expense.amountPaid || '0.01'}
                              step="0.01"
                              value={editingExpense.totalAmount}
                              onChange={(event) => setEditingExpense({ ...editingExpense, totalAmount: event.target.value })}
                            />
                          </label>
                          <label className="field">
                            <span>Expense date</span>
                            <input
                              required
                              type="date"
                              value={editingExpense.expenseDate}
                              onChange={(event) => setEditingExpense({ ...editingExpense, expenseDate: event.target.value })}
                            />
                          </label>
                          <label className="field">
                            <span>Vendor / payee</span>
                            <input
                              value={editingExpense.vendor}
                              onChange={(event) => setEditingExpense({ ...editingExpense, vendor: event.target.value })}
                            />
                          </label>
                          <label className="field expense-wide-field">
                            <span>Description</span>
                            <textarea
                              rows="2"
                              value={editingExpense.description}
                              onChange={(event) => setEditingExpense({ ...editingExpense, description: event.target.value })}
                            />
                          </label>
                          <div className="expense-inline-actions">
                            <LoadingButton className="button button-primary" loading={updateMutation.isPending} loadingText="Saving…" disabled={updateMutation.isPending} type="submit">
                              Save changes
                            </LoadingButton>
                            <button className="button button-secondary" type="button" onClick={() => setEditingExpense(null)}>
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <p className="muted-copy">{expense.description || 'No description provided.'}</p>
                          <div className="expense-inline-actions">
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => setEditingExpense({
                                title: expense.title,
                                categoryId: expense.category.id,
                                description: expense.description || '',
                                totalAmount: expense.incurredAmount,
                                expenseDate: expense.expenseDate,
                                vendor: expense.vendor || '',
                              })}
                            >
                              Edit expense
                            </button>
                            {expense.receipt ? (
                              <button
                                className="button button-secondary"
                                type="button"
                                onClick={() => downloadReceipt(expense)}
                              >
                                Download {expense.receipt.originalName}
                              </button>
                            ) : <span className="muted-copy">No receipt attached</span>}
                          </div>
                          <form
                            className="expense-receipt-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              if (receiptFile) {
                                receiptMutation.mutate({ expenseId: expense.id, file: receiptFile });
                              }
                            }}
                          >
                            <label className="field">
                              <span>Invoice / receipt (PDF, JPEG, PNG; max 5 MB)</span>
                              <input
                                type="file"
                                accept="application/pdf,image/jpeg,image/png"
                                onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)}
                              />
                            </label>
                            <LoadingButton
                              className="button button-secondary"
                              loading={receiptMutation.isPending}
                              loadingText="Uploading…"
                              disabled={!receiptFile || receiptMutation.isPending}
                              type="submit"
                            >
                              Upload receipt
                            </LoadingButton>
                          </form>
                          <form
                            className="expense-payment-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              paymentMutation.mutate({
                                expenseId: expense.id,
                                details: paymentForm,
                              });
                            }}
                          >
                            <h3>Record payment</h3>
                            <label className="field">
                              <span>Amount (INR)</span>
                              <input
                                required
                                type="number"
                                min="0.01"
                                max={expense.remainingAmount}
                                step="0.01"
                                value={paymentForm.amount}
                                onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })}
                              />
                            </label>
                            <label className="field">
                              <span>Payment date</span>
                              <input
                                required
                                type="date"
                                value={paymentForm.paymentDate}
                                onChange={(event) => setPaymentForm({ ...paymentForm, paymentDate: event.target.value })}
                              />
                            </label>
                            <label className="field">
                              <span>Method</span>
                              <select
                                value={paymentForm.method}
                                onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value })}
                              >
                                <option value="CASH">Cash</option>
                                <option value="UPI">UPI</option>
                                <option value="BANK_TRANSFER">Bank transfer</option>
                                <option value="CHEQUE">Cheque</option>
                              </select>
                            </label>
                            <label className="field">
                              <span>Reference</span>
                              <input
                                value={paymentForm.reference}
                                onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })}
                              />
                            </label>
                            <label className="field expense-wide-field">
                              <span>Notes</span>
                              <input
                                value={paymentForm.notes}
                                onChange={(event) => setPaymentForm({ ...paymentForm, notes: event.target.value })}
                              />
                            </label>
                            <LoadingButton
                              className="button button-primary"
                              loading={paymentMutation.isPending}
                              loadingText="Recording…"
                              disabled={paymentMutation.isPending || expense.remainingAmount === '0.00'}
                              type="submit"
                            >
                              Record payment
                            </LoadingButton>
                          </form>
                          <div className="expense-audit">
                            <h3>Payment and audit history</h3>
                            {(details?.payments ?? []).length === 0 && <p className="muted-copy">No payments recorded.</p>}
                            <ul>
                              {(details?.payments ?? []).map((payment) => (
                                <li key={payment.id}>
                                  <span>{payment.paymentDate} · {payment.method.replace('_', ' ')}</span>
                                  <strong>{money(payment.amount)}</strong>
                                </li>
                              ))}
                            </ul>
                            {(details?.expense.auditHistory ?? []).map((entry, index) => (
                              <div className="expense-audit-entry" key={`${entry.action}-${entry.changedAt}-${index}`}>
                                <strong>{entry.action.replace('_', ' ')}</strong>
                                <span>{new Date(entry.changedAt).toLocaleString()}</span>
                                {entry.changes.map((change) => (
                                  <p key={`${change.field}-${change.changedAt ?? change.to}`}>
                                    {change.field}: {change.from || '—'} → {change.to || '—'}
                                  </p>
                                ))}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </section>
    </main>
  );
}
