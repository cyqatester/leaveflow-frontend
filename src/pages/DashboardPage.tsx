import { useMemo, useState, type ElementType, type ReactNode } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle, ArrowRight, CalendarCheck, CalendarClock, CheckCircle2, Clock3,
  FileCheck2, Users, XCircle, ShieldCheck,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { AdminSummary, Employee, LeaveBalance, LeaveRequest, PageResponse } from '../types';

const chartPalette = ['#11A8C8', '#22A577', '#E99A1B', '#9B82C6', '#D36F75'];
const requestStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;

type DashboardRole = 'EMPLOYEE' | 'MANAGER' | 'ADMIN';

function dateLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

function StatCard({ label, value, hint, icon: Icon, tone = 'blue' }: {
  label: string; value: string | number; hint: string; icon: ElementType; tone?: string;
}) {
  return <div className={`stat-card stat-card-${tone}`}>
    <div className={`stat-icon stat-${tone}`}><Icon size={19} /></div>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    <div className="stat-hint">{hint}</div>
  </div>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return <section className="panel chart-card">
    <div className="panel-heading"><div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div></div>
    <div className="chart-area">{children}</div>
  </section>;
}

function StatusBadge({ status }: { status: LeaveRequest['status'] }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{status.toLowerCase().replace('_', ' ')}</span>;
}

function requestsEndpoint(role: DashboardRole) {
  return role === 'EMPLOYEE' ? '/leave/requests/me' : role === 'MANAGER' ? '/manager/requests' : '/admin/requests';
}

export function ReviewDialog({ request, role, onClose }: { request: LeaveRequest; role: 'MANAGER' | 'ADMIN'; onClose: () => void }) {
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationKey: ['leave-request-review', role, request.id],
    mutationFn: async ({ decision, note }: { decision: 'approve' | 'reject'; note: string }) => {
      const prefix = role === 'MANAGER' ? '/manager' : '/admin';
      return api.put(`${prefix}/requests/${request.id}/${decision}`, { comment: note });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      onClose();
    },
  });

  function submit(decision: 'approve' | 'reject') {
    if (mutation.isPending) return;
    if (decision === 'reject' && !comment.trim()) {
      setFormError('A reason is required when rejecting a leave request.');
      return;
    }
    setFormError('');
    mutation.mutate({ decision, note: comment.trim() });
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="review-title">
      <div className="modal-heading"><div><div className="eyebrow">LEAVE APPLICATION · #{request.id}</div><h2 id="review-title">Review request</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
      <div className="request-detail-grid">
        <div><span>Employee</span><strong>{request.employeeName}</strong></div>
        <div><span>Leave type</span><strong>{request.leaveType}</strong></div>
        <div><span>Requested dates</span><strong>{dateLabel(request.startDate)} – {dateLabel(request.endDate)}</strong></div>
        <div><span>Duration</span><strong>{request.durationDays} {request.durationDays === 1 ? 'day' : 'days'}</strong></div>
      </div>
      <div className="reason-box"><span>Employee's reason</span><p>{request.reason}</p></div>
      {request.status === 'PENDING' ? <>
        <label className="field-label" htmlFor="review-comment">Manager comments <span className="muted">(optional for approval; required for rejection)</span></label>
        <textarea id="review-comment" className="form-textarea" rows={3} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add an approval note or explain the rejection…" />
        {formError && <div className="alert alert-error">{formError}</div>}
        {mutation.isError && <div className="alert alert-error">{getApiError(mutation.error)}</div>}
        <div className="modal-actions">
          <button className="button button-quiet" onClick={onClose} disabled={mutation.isPending}>Cancel</button>
          <button className="button button-danger-outline" onClick={() => submit('reject')} disabled={mutation.isPending}>Reject</button>
          <button className="button button-success" onClick={() => submit('approve')} disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Approve request'}</button>
        </div>
      </> : <div className="reason-box"><span>Request already processed</span><p>Status: {request.status.toLowerCase()}. {request.reviewerName ? `Reviewed by ${request.reviewerName}.` : ''}</p>{request.reviewerComment && <p>Comment: {request.reviewerComment}</p>}</div>}
    </div>
  </div>;
}

function useRecentEmployeeRequests(enabled: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'recent-requests', 'employee'],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveRequest>>('/leave/requests/me', {
      params: { page: 0, size: 5 },
      signal,
    })).data,
    enabled,
    staleTime: 30_000,
  });
}

export function DashboardPage() {
  const { user } = useAuth();
  const role: DashboardRole = user?.role ?? 'EMPLOYEE';
  const recentRequestsQuery = useRecentEmployeeRequests(role === 'EMPLOYEE');

  const balancesQuery = useQuery({
    queryKey: ['leave-balances', 0, 100],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveBalance>>('/leave/balances', {
      params: { page: 0, size: 100 },
      signal,
    })).data.content,
    enabled: role === 'EMPLOYEE',
    staleTime: 60_000,
  });
  const teamQuery = useQuery({
    queryKey: ['dashboard', 'manager-team-count'],
    queryFn: async ({ signal }) => (await api.get<PageResponse<Employee>>('/manager/team', {
      params: { page: 0, size: 1 },
      signal,
    })).data,
    enabled: role === 'MANAGER',
    staleTime: 60_000,
  });
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'admin-summary'],
    queryFn: async ({ signal }) => (await api.get<AdminSummary>('/admin/summary', { signal })).data,
    enabled: role === 'ADMIN',
    staleTime: 60_000,
  });

  // PageDto.totalElements gives exact counts without downloading the matching records.
  // The admin summary endpoint already supplies three of the four status totals.
  const statusCountQueries = useQueries({
    queries: requestStatuses.map((status) => ({
      queryKey: ['dashboard', 'leave-request-status-count', role, status],
      queryFn: async ({ signal }: { signal: AbortSignal }) => (await api.get<PageResponse<LeaveRequest>>(requestsEndpoint(role), {
        params: { status, page: 0, size: 1 },
        signal,
      })).data.totalElements,
      enabled: role !== 'ADMIN' || status === 'CANCELLED',
      staleTime: 30_000,
    })),
  });

  const balances = balancesQuery.data ?? [];
  const summary = summaryQuery.data;
  const teamCount = teamQuery.data?.totalElements ?? 0;
  const pendingCount = role === 'ADMIN' ? summary?.pending ?? 0 : statusCountQueries[0]?.data ?? 0;
  const approvedCount = role === 'ADMIN' ? summary?.approved ?? 0 : statusCountQueries[1]?.data ?? 0;
  const rejectedCount = role === 'ADMIN' ? summary?.rejected ?? 0 : statusCountQueries[2]?.data ?? 0;
  const cancelledCount = statusCountQueries[3]?.data ?? 0;

  const employeeUsage = useMemo(() => balances.map((balance) => ({
    leaveType: balance.leaveType.replace(' Leave', ''),
    used: Number(balance.usedDays),
    available: Number(balance.availableDays),
  })), [balances]);
  const statusData = useMemo(() => [
    { name: 'Approved', value: approvedCount },
    { name: 'Pending', value: pendingCount },
    { name: 'Rejected', value: rejectedCount },
    { name: 'Cancelled', value: cancelledCount },
  ].filter((item) => item.value > 0), [approvedCount, pendingCount, rejectedCount, cancelledCount]);
  const workforceData = useMemo(() => [
    { role: 'Employees', total: summary?.employees ?? 0 },
    { role: 'Managers', total: summary?.managers ?? 0 },
  ], [summary]);

  const statusCountError = statusCountQueries.find((query, index) => (role !== 'ADMIN' || requestStatuses[index] === 'CANCELLED') && query.isError)?.error;
  const roleQueryError = role === 'EMPLOYEE'
    ? balancesQuery.error
    : role === 'MANAGER' ? teamQuery.error : summaryQuery.error;
  const isRoleQueryLoading = role === 'EMPLOYEE'
    ? balancesQuery.isLoading
    : role === 'MANAGER' ? teamQuery.isLoading : summaryQuery.isLoading;
  const isStatusCountLoading = statusCountQueries.some((query, index) => (role !== 'ADMIN' || requestStatuses[index] === 'CANCELLED') && query.isLoading);
  const isRecentLoading = role === 'EMPLOYEE' && recentRequestsQuery.isLoading;

  if (isRoleQueryLoading || isStatusCountLoading || isRecentLoading) return <div className="page-loading">Loading your dashboard…</div>;
  const dashboardError = (role === 'EMPLOYEE' ? recentRequestsQuery.error : undefined)
    ?? statusCountError ?? roleQueryError;
  if (dashboardError) return <div className="alert alert-error">{getApiError(dashboardError)}</div>;

  const recentRequests = recentRequestsQuery.data?.content ?? [];

  return <div className="page-stack">
    <div className="page-title-row">
      <div><div className="eyebrow">{role === 'EMPLOYEE' ? 'PERSONAL WORKSPACE' : role === 'MANAGER' ? 'TEAM MANAGEMENT' : 'ORGANIZATION MANAGEMENT'}</div>
        <h1>{role === 'EMPLOYEE' ? `Good day, ${user?.firstName}!` : role === 'MANAGER' ? 'Manager dashboard' : 'Admin dashboard'}</h1>
        <p>{role === 'EMPLOYEE' ? 'Here is your leave overview and recent activity.' : role === 'MANAGER' ? 'Review your team’s leave activity and pending requests.' : 'Monitor leave activity across the organization.'}</p></div>
      {role === 'EMPLOYEE' && <Link className="button button-primary" to="/apply-leave">+ Apply for leave</Link>}
    </div>

    {role === 'EMPLOYEE' && <>
      <div className="stats-grid stats-grid-four">
        <StatCard label="Vacation available" value={`${balances.find((b) => b.leaveType.toLowerCase().includes('vacation'))?.availableDays ?? 0} days`} hint="Current balance" icon={CalendarCheck} tone="blue" />
        <StatCard label="Sick leave available" value={`${balances.find((b) => b.leaveType.toLowerCase().includes('sick'))?.availableDays ?? 0} days`} hint="Current balance" icon={FileCheck2} tone="rose" />
        <StatCard label="Pending requests" value={pendingCount} hint="Awaiting manager review" icon={Clock3} tone="amber" />
        <StatCard label="Approved requests" value={approvedCount} hint="Your approved time off" icon={CheckCircle2} tone="green" />
      </div>
      <div className="content-grid">
        <ChartCard title="Leave balance by type" subtitle="Used days compared with remaining credits">
          {employeeUsage.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={employeeUsage} barGap={8}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EDF3" /><XAxis dataKey="leaveType" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip /><Legend /><Bar dataKey="used" name="Used" fill="#E99A1B" radius={[5, 5, 0, 0]} /><Bar dataKey="available" name="Available" fill="#11A8C8" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-chart">No leave balances configured yet.</div>}
        </ChartCard>
        <ChartCard title="Request status" subtitle="Counts across all your requests">
          {statusData.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={84} paddingAngle={3}>{statusData.map((entry, index) => <Cell key={entry.name} fill={chartPalette[index % chartPalette.length]} />)}</Pie><Tooltip /><Legend verticalAlign="bottom" height={36} /></PieChart></ResponsiveContainer> : <div className="empty-chart">No request activity yet.</div>}
        </ChartCard>
      </div>
      <section className="panel">
        <div className="panel-heading"><div><h3>Recent leave requests</h3><p>Showing your 5 most recent applications.</p></div><Link to="/requests" className="text-link">View all <ArrowRight size={15} /></Link></div>
        <RequestTable requests={recentRequests} showEmployee={false} />
      </section>
    </>}

    {role === 'MANAGER' && <>
      <div className="stats-grid stats-grid-four">
        <StatCard label="Team members" value={teamCount} hint="Assigned to your team" icon={Users} />
        <StatCard label="Pending approvals" value={pendingCount} hint="Requests needing action" icon={Clock3} tone="amber" />
        <StatCard label="Approved requests" value={approvedCount} hint="Team requests approved" icon={CheckCircle2} tone="green" />
        <StatCard label="Rejected requests" value={rejectedCount} hint="Team requests rejected" icon={XCircle} tone="rose" />
      </div>
      <div className="manager-callout"><div className="callout-icon"><AlertCircle size={20} /></div><div><strong>{pendingCount} requests are awaiting your review</strong><span>Only requests from employees assigned to you appear in this queue.</span></div><Link to="/requests" className="button button-primary button-small">Open approval queue</Link></div>
      <div className="content-grid">
        <ChartCard title="Team request status" subtitle="Exact totals returned by the manager-scoped API">
          {statusData.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={53} outerRadius={83} paddingAngle={3}>{statusData.map((entry, index) => <Cell key={entry.name} fill={chartPalette[index % chartPalette.length]} />)}</Pie><Tooltip /><Legend verticalAlign="bottom" height={36} /></PieChart></ResponsiveContainer> : <div className="empty-chart">No request activity yet.</div>}
        </ChartCard>
        <section className="panel chart-card">
          <div className="panel-heading"><div><h3>Team visibility</h3><p>Only your assigned employees are included.</p></div></div>
          <div className="team-visibility-card">
            <div className="team-visibility-number">{teamCount.toLocaleString()}</div>
            <strong>Assigned team members</strong>
            <span>Team membership is counted by the backend without downloading the full team directory.</span>
            <Link to="/team" className="button button-quiet button-small">View team directory <ArrowRight size={14} /></Link>
          </div>
        </section>
      </div>
    </>}

    {role === 'ADMIN' && <>
      <div className="stats-grid stats-grid-four">
        <StatCard label="Active employees" value={summary?.employees ?? 0} hint="Across all departments" icon={Users} />
        <StatCard label="Managers" value={summary?.managers ?? 0} hint="Team approvers" icon={ShieldCheck} tone="green" />
        <Link className="stat-card-link" to="/requests?status=PENDING" aria-label="Open pending leave requests">
          <StatCard label="Pending requests" value={summary?.pending ?? 0} hint="Across the organization" icon={Clock3} tone="amber" />
        </Link>
        <StatCard label="Approved requests" value={summary?.approved ?? 0} hint="All-time approved" icon={CheckCircle2} tone="green" />
      </div>
      <div className="content-grid">
        <ChartCard title="Request status distribution" subtitle="Company-wide totals from the admin summary and paginated status count">
          {statusData.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={53} outerRadius={83} paddingAngle={3}>{statusData.map((entry, index) => <Cell key={entry.name} fill={chartPalette[index % chartPalette.length]} />)}</Pie><Tooltip /><Legend verticalAlign="bottom" height={36} /></PieChart></ResponsiveContainer> : <div className="empty-chart">No request activity yet.</div>}
        </ChartCard>
        <ChartCard title="Active workforce" subtitle="Employee and manager totals returned by the admin summary">
          <ResponsiveContainer width="100%" height="100%"><BarChart data={workforceData}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EDF3" /><XAxis dataKey="role" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip /><Bar dataKey="total" name="Active users" fill="#3B78B7" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
      </div>
      <div className="manager-callout"><div className="callout-icon"><ShieldCheck size={20} /></div><div><strong>Managers handle routine team approvals</strong><span>Use the organization-wide request list for oversight and administrator exceptions.</span></div><Link to="/requests" className="button button-primary button-small">View all requests</Link></div>
    </>}
  </div>;
}

export function RequestTable({ requests, showEmployee, onReview, actionsDisabled = false, rowOffset = 0, onCancel, cancellingId }: {
  requests: LeaveRequest[];
  showEmployee: boolean;
  onReview?: (request: LeaveRequest) => void;
  actionsDisabled?: boolean;
  rowOffset?: number;
  onCancel?: (request: LeaveRequest) => void;
  cancellingId?: number | null;
}) {
  if (!requests.length) return <div className="empty-state"><div className="empty-state-icon"><CalendarClock size={22} /></div><strong>No requests to show</strong><span>New leave applications will appear here.</span></div>;
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>#</th>{showEmployee && <th>Employee</th>}<th>Leave type</th><th>Dates</th><th>Duration</th><th>Status</th>{(onReview || onCancel) && <th>Action</th>}</tr></thead><tbody>
    {requests.map((request, index) => <tr key={request.id}>
      <td>{rowOffset + index + 1}</td>
      {showEmployee && <td><strong>{request.employeeName}</strong><small>{request.department || request.employeeEmail}</small></td>}
      <td>{request.leaveType}</td><td>{dateLabel(request.startDate)} – {dateLabel(request.endDate)}</td><td>{request.durationDays} days</td><td><StatusBadge status={request.status} /></td>
      {onReview && <td><button className="button button-quiet button-small" onClick={() => onReview(request)} disabled={actionsDisabled}>Review</button></td>}
      {!onReview && onCancel && <td>{request.status === 'PENDING' ? <button className="button button-danger-outline button-small" onClick={() => onCancel(request)} disabled={cancellingId === request.id}>{cancellingId === request.id ? 'Cancelling…' : 'Cancel'}</button> : '—'}</td>}
    </tr>)}
  </tbody></table></div>;
}
