import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CalendarCheck, CheckCircle2, Clock3, Send, Users, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiError } from '../api/client';
import type { LeaveBalance, LeaveType, PageResponse } from '../types';

function countWeekdays(start: string, end: string): number {
  if (!start || !end || end < start) return 0;
  let total = 0;
  const date = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (date <= last) {
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) total += 1;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return total;
}

function todayString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function ApplyLeavePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = todayString();
  const [leaveTypeId, setLeaveTypeId] = useState<number | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [reason, setReason] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [formError, setFormError] = useState('');

  const typesQuery = useQuery({
    queryKey: ['leave-types', 0, 100],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveType>>('/leave/types', {
      params: { page: 0, size: 100 },
      signal,
    })).data.content,
    staleTime: 5 * 60_000,
  });
  const balancesQuery = useQuery({
    queryKey: ['leave-balances', 0, 100],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveBalance>>('/leave/balances', {
      params: { page: 0, size: 100 },
      signal,
    })).data.content,
  });
  const types = typesQuery.data ?? [];
  const balances = balancesQuery.data ?? [];
  const selectedType = types.find((type) => type.id === leaveTypeId);
  const selectedBalance = balances.find((balance) => balance.leaveTypeId === leaveTypeId);
  const duration = halfDay ? 0.5 : countWeekdays(startDate, endDate);
  const selectedWeekday = startDate ? new Date(`${startDate}T00:00:00Z`).getUTCDay() : -1;
  const datesValid = Boolean(startDate && endDate && endDate >= startDate && startDate >= today && (!halfDay || (startDate === endDate && selectedWeekday !== 0 && selectedWeekday !== 6)));
  const balanceValid = !selectedType?.paid || (selectedBalance !== undefined && selectedBalance.availableDays >= duration);
  const remainingAfter = selectedBalance ? selectedBalance.availableDays - duration : null;

  const mutation = useMutation({
    mutationFn: async () => api.post('/leave/requests', { leaveTypeId, startDate, endDate, halfDay, reason: reason.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['leave-balances', 0, 100] });
      await queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/requests', { state: { submitted: true } });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!leaveTypeId || !selectedType) return setFormError('Please select a leave type.');
    if (!datesValid || duration <= 0) return setFormError('Choose a valid future date range containing at least one working day.');
    if (!reason.trim()) return setFormError('Please provide a reason for your leave request.');
    if (!balanceValid) return setFormError('Your available leave balance is not sufficient for this request.');
    if (!accepted) return setFormError('Please confirm the declaration before submitting.');
    mutation.mutate();
  }

  if (typesQuery.isLoading || balancesQuery.isLoading) return <div className="page-loading">Loading leave types and balances…</div>;
  if (typesQuery.isError || balancesQuery.isError) return <div className="alert alert-error">{getApiError(typesQuery.error ?? balancesQuery.error)}</div>;

  return <div className="page-stack">
    <div className="page-title-row">
      <div><div className="eyebrow">EMPLOYEE WORKSPACE / LEAVE REQUESTS</div><h1>Apply for Leave</h1><p>Complete the form below to submit your time-off request.</p></div>
      <Link to="/requests" className="button button-quiet">View my requests</Link>
    </div>

    <div className="balance-strip">
      {balances.map((balance) => <div className="balance-mini-card" key={balance.leaveTypeId}>
        <div className="balance-mini-icon"><Wallet size={17} /></div>
        <div><span>{balance.leaveType}</span><strong>{balance.availableDays} <small>days left</small></strong></div>
      </div>)}
    </div>

    <form className="apply-layout" onSubmit={submit} noValidate>
      <section className="panel application-panel">
        <div className="panel-heading"><div><h3>Leave application form</h3><p>Fields marked with an asterisk are required.</p></div><span className="new-request-pill">New request</span></div>
        <div className="form-grid">
          <div className="form-field form-field-full"><label htmlFor="leave-type">Leave type <em>*</em></label>
            <select id="leave-type" className="form-input" value={leaveTypeId} onChange={(event) => { setLeaveTypeId(Number(event.target.value) || ''); setFormError(''); }} required>
              <option value="">Select a leave type</option>{types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </div>
          <div className="form-field"><label htmlFor="start-date">Start date <em>*</em></label><input id="start-date" className="form-input" type="date" min={today} value={startDate} onChange={(event) => { setStartDate(event.target.value); if (halfDay) setEndDate(event.target.value); setFormError(''); }} required /></div>
          <div className="form-field"><label htmlFor="end-date">End date <em>*</em></label><input id="end-date" className="form-input" type="date" min={startDate || today} value={endDate} onChange={(event) => { setEndDate(event.target.value); setFormError(''); }} disabled={halfDay} required /></div>
          <div className="form-field form-field-full"><label>Duration</label><div className="segmented-select"><button type="button" className={!halfDay ? 'selected' : ''} onClick={() => setHalfDay(false)}>Full day</button><button type="button" className={halfDay ? 'selected' : ''} onClick={() => { setHalfDay(true); if (startDate) setEndDate(startDate); }}>Half day</button></div></div>
          <div className="form-field form-field-full">
            <div className={`balance-validation ${balanceValid && datesValid && duration > 0 ? 'valid' : 'neutral'}`}>
              {balanceValid && datesValid && duration > 0 ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <div><strong>{selectedType?.paid ? (balanceValid ? 'Leave balance check' : 'Insufficient leave balance') : 'Leave type selected'}</strong><span>{selectedType?.paid && selectedBalance ? `Available: ${selectedBalance.availableDays} days · Requested: ${duration || 0} days` : 'This leave type is not deducted from a paid leave balance.'}</span></div>
            </div>
          </div>
          <div className="form-field form-field-full"><label htmlFor="reason">Reason for leave <em>*</em></label><textarea id="reason" className="form-textarea" rows={5} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Please provide details about your leave request…" required /><div className="character-count">{reason.length}/2000 characters</div></div>
        </div>
        <div className="form-footer">
          <label className="checkbox-row"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>I confirm that the information provided is accurate and understand that submission does not mean the leave is automatically approved.</span></label>
          {formError && <div className="alert alert-error">{formError}</div>}
          {mutation.isError && <div className="alert alert-error">{getApiError(mutation.error)}</div>}
          <div className="form-actions"><button type="button" className="button button-quiet" onClick={() => navigate('/')}>Cancel</button><button type="submit" className="button button-primary" disabled={mutation.isPending || !datesValid || !balanceValid}>{mutation.isPending ? 'Submitting…' : <><Send size={16} /> Submit application</>}</button></div>
        </div>
      </section>

      <aside className="apply-aside">
        <section className="panel summary-panel">
          <div className="panel-heading"><div><h3>Request summary</h3><p>Live preview of your application.</p></div><CalendarCheck size={19} className="muted-icon" /></div>
          <div className="summary-row"><span>Leave type</span><strong>{selectedType?.name ?? 'Not selected'}</strong></div>
          <div className="summary-row"><span>Start date</span><strong>{startDate || '—'}</strong></div>
          <div className="summary-row"><span>End date</span><strong>{endDate || '—'}</strong></div>
          <div className="summary-row"><span>Duration</span><strong>{datesValid ? `${duration} days` : '—'}</strong></div>
          {selectedType?.paid && selectedBalance && <>
            <div className="summary-row"><span>Available before</span><strong>{selectedBalance.availableDays} days</strong></div>
            <div className="summary-row summary-total"><span>Available after approval</span><strong className={balanceValid ? 'text-green' : 'text-red'}>{remainingAfter !== null && datesValid ? `${remainingAfter} days` : '—'}</strong></div>
          </>}
          <div className="summary-route"><div className="summary-route-icon"><Users size={17} /></div><div><span>Approval route</span><strong>Assigned manager</strong><small>Your request is sent to your manager for review.</small></div></div>
          <div className="approval-note"><Clock3 size={16} /><span>Request remains pending until approved. Leave credits are deducted after approval.</span></div>
        </section>
        <section className="panel policy-panel"><div className="policy-heading"><AlertCircle size={17} /><strong>Before you submit</strong></div><ul><li>Make sure your leave balance is sufficient.</li><li>Check the requested dates carefully.</li><li>Weekends are excluded from the sample calculation.</li><li>Company holidays will be added to the policy calendar in a later phase.</li></ul></section>
        <p className="form-note">Supporting document upload is intentionally not part of this version of LeaveFlow.</p>
      </aside>
    </form>
  </div>;
}
