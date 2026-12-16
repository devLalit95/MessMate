import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Download, FileText, ReceiptText, Wallet } from 'lucide-react'
import {
  downloadPaymentReceipt,
  getOwnBalanceSummary,
  listOwnBills,
  listOwnPayments,
} from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatCard from '../../components/common/StatCard.jsx'
import BillCard from '../../components/common/BillCard.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import Money, { formatMoney } from '../../components/common/Money.jsx'
import { AlertBanner, CardSkeleton, TableSkeleton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Button, Input, TabPanel, Tabs } from '../../components/ui/primitives.jsx'
import './resident-billing.css'

const METHOD_LABELS = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank transfer',
}

function formatPeriodMonth(periodMonth) {
  if (!periodMonth) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${periodMonth}-01T00:00:00Z`))
}

function toBillCardModel(bill) {
  return {
    periodLabel: formatPeriodMonth(bill.periodMonth),
    dueLabel: bill.dueDate,
    status: bill.status,
    items: [
      { label: 'Room rent', amount: bill.roomRent },
      { label: 'Mess charges', amount: bill.messCharges },
      { label: 'Guest meals', amount: bill.guestMealCharges },
      ...(bill.additionalCharges || []).map((charge) => ({
        label: charge.name,
        amount: charge.amount,
      })),
      ...(bill.discount && bill.discount !== '0.00'
        ? [{ label: 'Discount', amount: `-${bill.discount}` }]
        : []),
    ],
    total: bill.totalPayable,
    paid: bill.amountPaid,
    balance: bill.outstandingBalance,
    percentPaid: bill.percentPaid,
  }
}

export function ResidentBillingPage({ defaultTab = 'bills' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab = rawTab === 'history' || (!rawTab && defaultTab === 'history') ? 'history' : 'bills'

  const [periodFilter, setPeriodFilter] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)
  const [receiptError, setReceiptError] = useState('')

  const billsQuery = useQuery({
    queryKey: ['payments', 'bills', 'own', 'all'],
    queryFn: () => listOwnBills({ limit: 100 }),
  })

  const balanceQuery = useQuery({
    queryKey: ['payments', 'bills', 'own', 'summary'],
    queryFn: getOwnBalanceSummary,
  })

  const paymentsQuery = useQuery({
    queryKey: ['payments', 'history', 'own'],
    queryFn: () => listOwnPayments({ limit: 100 }),
  })

  const selectTab = (next) => {
    if (next === activeTab) return
    setSearchParams((curr) => {
      const params = new URLSearchParams(curr)
      if (next === 'history') params.set('tab', 'history')
      else params.delete('tab')
      return params
    }, { preventScrollReset: true })
  }

  const handleDownloadReceipt = async (payment) => {
    setReceiptError('')
    setDownloadingId(payment.id)
    try {
      const blob = await downloadPaymentReceipt(payment.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `receipt-${payment.transactionId}.pdf`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setReceiptError(getApiErrorMessage(error))
    } finally {
      setDownloadingId(null)
    }
  }

  const allBills = [...(billsQuery.data?.data?.bills ?? [])].sort((a, b) =>
    String(b.periodMonth).localeCompare(String(a.periodMonth)),
  )
  const filteredBills = periodFilter
    ? allBills.filter((bill) => bill.periodMonth === periodFilter)
    : allBills

  const latestBill = filteredBills[0] || null
  const previousBills = filteredBills.slice(1)
  const payments = paymentsQuery.data?.data?.payments ?? []
  const summary = balanceQuery.data

  let outstandingValue = '—'
  let outstandingNote = 'Loading…'
  let outstandingTone = 'neutral'

  if (!billsQuery.isLoading && !balanceQuery.isLoading) {
    if (billsQuery.error || balanceQuery.error) {
      outstandingValue = 'Unavailable'
      outstandingNote = 'Unable to retrieve balance'
      outstandingTone = 'danger'
    } else if (allBills.length === 0) {
      outstandingValue = 'Not billed'
      outstandingNote = 'No bills generated yet'
      outstandingTone = 'neutral'
    } else if (summary) {
      outstandingValue = formatMoney(summary.outstandingBalance)
      const clear = summary.outstandingBalance === '0.00'
      outstandingNote = clear ? 'All bills settled' : `${summary.billCount} unpaid bill${summary.billCount === 1 ? '' : 's'}`
      outstandingTone = clear ? 'success' : 'warning'
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Billing & Payments"
        description="Review monthly statements, itemized charges, payment history, and receipts."
      />

      <Tabs
        tabs={[
          { value: 'bills', label: 'Bills', count: allBills.length || undefined },
          { value: 'history', label: 'Payment History', count: payments.length || undefined },
        ]}
        value={activeTab}
        onChange={selectTab}
        idPrefix="resident-billing"
        label="Billing & Payments sections"
      />

      <TabPanel value="bills" active={activeTab}>
        <div className="resident-billing-stack">
          {/* Summary cards */}
          <div className="mm-stat-grid mm-stat-grid-3">
            <StatCard
              label="Total outstanding"
              value={outstandingValue}
              note={outstandingNote}
              tone={outstandingTone}
              icon={Wallet}
            />
            <StatCard
              label="Latest statement"
              value={billsQuery.isLoading ? '…' : latestBill ? formatMoney(latestBill.totalPayable) : 'Unavailable'}
              note={latestBill ? `${formatPeriodMonth(latestBill.periodMonth)} · Due ${latestBill.dueDate}` : 'No statement generated'}
              tone="info"
              icon={ReceiptText}
            />
            <StatCard
              label="Total payments recorded"
              value={paymentsQuery.isLoading ? '…' : payments.length}
              note={payments.length > 0 ? `Latest on ${payments[0].paymentDate}` : 'No payments recorded yet'}
              tone="neutral"
              icon={FileText}
            />
          </div>

          <SectionHeader
            title={periodFilter ? `Statement for ${formatPeriodMonth(periodFilter)}` : 'Monthly bills'}
            actions={
              <div className="resident-billing-filter">
                <Input
                  type="month"
                  aria-label="Filter bills by period month"
                  value={periodFilter}
                  onChange={(event) => setPeriodFilter(event.target.value)}
                />
                {periodFilter && (
                  <Button variant="ghost" size="sm" onClick={() => setPeriodFilter('')}>
                    All months
                  </Button>
                )}
              </div>
            }
          />

          {billsQuery.isLoading && <CardSkeleton lines={6} label="Loading bills…" />}

          {billsQuery.error && (
            <EmptyState
              variant="error"
              title="Could not load bills"
              description={getApiErrorMessage(billsQuery.error)}
              action={<Button variant="outline" size="sm" onClick={() => billsQuery.refetch()}>Retry</Button>}
            />
          )}

          {!billsQuery.isLoading && !billsQuery.error && filteredBills.length === 0 && (
            <EmptyState
              icon={ReceiptText}
              variant={periodFilter ? 'filtered' : 'empty'}
              title={periodFilter ? `No bill for ${formatPeriodMonth(periodFilter)}` : 'No bills generated yet'}
              description={
                periodFilter
                  ? 'Clear the month filter to inspect your other billing periods.'
                  : 'Monthly statements will appear here once issued by the mess administrator.'
              }
              action={
                periodFilter && (
                  <Button variant="outline" size="sm" onClick={() => setPeriodFilter('')}>
                    Show all bills
                  </Button>
                )
              }
            />
          )}

          {!billsQuery.isLoading && !billsQuery.error && latestBill && (
            <div className="resident-billing-current">
              <BillCard bill={toBillCardModel(latestBill)} />
            </div>
          )}

          {!billsQuery.isLoading && !billsQuery.error && previousBills.length > 0 && (
            <section aria-labelledby="previous-bills-title" className="mt-2">
              <SectionHeader id="previous-bills-title" title="Previous monthly bills" />
              <div className="mm-table">
                <table>
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Due date</th>
                      <th className="mm-right">Total payable</th>
                      <th className="mm-right">Paid</th>
                      <th className="mm-right">Outstanding</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previousBills.map((bill) => (
                      <tr key={bill.id}>
                        <td className="font-medium whitespace-nowrap">{formatPeriodMonth(bill.periodMonth)}</td>
                        <td className="mm-num whitespace-nowrap">{bill.dueDate}</td>
                        <td className="mm-right"><Money value={bill.totalPayable} /></td>
                        <td className="mm-right"><Money value={bill.amountPaid} /></td>
                        <td className="mm-right font-semibold"><Money value={bill.outstandingBalance} /></td>
                        <td><StatusBadge status={bill.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </TabPanel>

      <TabPanel value="history" active={activeTab}>
        <div className="resident-billing-stack" id="payment-history">
          {receiptError && (
            <AlertBanner tone="danger" title="Could not download receipt">
              {receiptError}
            </AlertBanner>
          )}

          {paymentsQuery.isLoading && <TableSkeleton rows={5} cols={5} label="Loading payment history…" />}

          {paymentsQuery.error && (
            <EmptyState
              variant="error"
              title="Could not load payment history"
              description={getApiErrorMessage(paymentsQuery.error)}
              action={<Button variant="outline" size="sm" onClick={() => paymentsQuery.refetch()}>Retry</Button>}
            />
          )}

          {!paymentsQuery.isLoading && !paymentsQuery.error && payments.length === 0 && (
            <EmptyState
              icon={Wallet}
              title="No payments recorded yet"
              description="Payments recorded by the mess administrator will appear here with downloadable receipts."
            />
          )}

          {!paymentsQuery.isLoading && !paymentsQuery.error && payments.length > 0 && (
            <div className="mm-table">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Transaction reference</th>
                    <th className="mm-right">Amount</th>
                    <th>Status</th>
                    <th className="mm-right">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="mm-num whitespace-nowrap">{payment.paymentDate}</td>
                      <td>{METHOD_LABELS[payment.method] || payment.method}</td>
                      <td className="mm-num">
                        <div>{payment.transactionId}</div>
                        {payment.externalReference && (
                          <div className="mm-hint">Ref: {payment.externalReference}</div>
                        )}
                      </td>
                      <td className="mm-right font-semibold">
                        <Money value={payment.amount} />
                      </td>
                      <td>
                        <StatusBadge
                          status={payment.reversed ? 'rejected' : 'paid'}
                          label={payment.reversed ? 'Reversed' : 'Recorded'}
                        />
                      </td>
                      <td className="mm-right">
                        {!payment.reversed ? (
                          <Button
                            variant="outline"
                            size="sm"
                            loading={downloadingId === payment.id}
                            loadingText="Downloading…"
                            onClick={() => handleDownloadReceipt(payment)}
                          >
                            <Download size={14} aria-hidden="true" />
                            <span>Receipt</span>
                          </Button>
                        ) : (
                          <span className="mm-hint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </TabPanel>
    </PageContainer>
  )
}
