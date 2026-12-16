import { LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelLeave, createLeave, listOwnLeaves } from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { ConfirmDialog } from '../../components/common/dialogs.jsx';
import './resident-leave.css';

export function ResidentLeavePage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [status, setStatus] = useState('');
  const [cancelId, setCancelId] = useState(null);
  const query = useQuery({ queryKey: ['leave', 'own', status], queryFn: () => listOwnLeaves({ status: status || undefined, limit: 100 }) });
  const create = useMutation({ mutationFn: createLeave, onSuccess: async () => { setForm({ startDate: '', endDate: '', reason: '' }); await queryClient.invalidateQueries({ queryKey: ['leave'] }); } });
  const cancel = useMutation({ mutationFn: cancelLeave, onSuccess: async () => { setCancelId(null); await queryClient.invalidateQueries({ queryKey: ['leave'] }); } });
  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const invalidDates = Boolean(form.startDate && form.endDate && form.endDate < form.startDate);
  const leaves = query.data?.data.leaves ?? [];
  return <main className="resident-leave"><header><p className="resident-leave-crumb">Resident / Leave requests</p><h1>Leave requests</h1><p className="muted-copy">Plan time away and track approval</p></header>
    <div className="resident-leave-grid"><form className="mm-card resident-leave-form" onSubmit={(event) => { event.preventDefault(); create.mutate(form); }}><h2>New leave application</h2>
      {create.error && <p className="form-error" role="alert">{getApiErrorMessage(create.error)}</p>}{create.isSuccess && <p role="status">Leave request submitted.</p>}
      <label className="field"><span>Start date</span><input type="date" name="startDate" value={form.startDate} onChange={setField} required /></label><label className="field"><span>End date</span><input type="date" name="endDate" value={form.endDate} onChange={setField} required /></label>{invalidDates && <p className="form-error" role="alert">End date cannot be before start date.</p>}
      <label className="field"><span>Reason</span><textarea name="reason" rows="3" placeholder="Enter details" minLength="5" maxLength="500" value={form.reason} onChange={setField} required /></label><LoadingButton loading={create.isPending} loadingText="Submitting…" className="mm-btn mm-btn-primary" type="submit" disabled={create.isPending || invalidDates || !form.startDate || !form.endDate || form.reason.trim().length < 5}>Submit request</LoadingButton></form>
      <article className="mm-card"><h2>Leave policy</h2><p>Approved leave is reflected in meal attendance. Contact the administrator about billing adjustments.</p></article></div>
    <section className="resident-leave-history"><div className="resident-leave-heading"><h2>Request history</h2><label className="field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((item) => <option key={item} value={item}>{item[0] + item.slice(1).toLowerCase()}</option>)}</select></label></div>
      {query.isLoading && <TableSkeleton label="Loading leave requests…" />}{query.error && <div role="alert"><p className="form-error">{getApiErrorMessage(query.error)}</p><button className="mm-btn" type="button" onClick={() => query.refetch()}>Retry</button></div>}{cancel.error && <p className="form-error" role="alert">{getApiErrorMessage(cancel.error)}</p>}
      {!query.isLoading && !query.error && (leaves.length ? <div className="mm-table"><table><thead><tr><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>{leaves.map((leave) => <tr key={leave.id}><td>{leave.startDate} – {leave.endDate}</td><td>{leave.reason}{leave.rejectionReason && <p className="muted-copy">Rejection reason: {leave.rejectionReason}</p>}</td><td><StatusBadge status={leave.status} /></td><td>{leave.status === 'PENDING' ? <button className="mm-btn mm-btn-sm" type="button" onClick={() => { cancel.reset(); setCancelId(leave.id); }}>Cancel request</button> : '—'}</td></tr>)}</tbody></table></div> : <p className="muted-copy">No leave requests match this status.</p>)}
    </section><ConfirmDialog open={Boolean(cancelId)} title="Cancel this request?" description="Your pending leave request will be cancelled." confirmLabel="Cancel request" cancelLabel="Keep request" loading={cancel.isPending} onClose={() => setCancelId(null)} onConfirm={() => cancel.mutate(cancelId)} /></main>;
}
