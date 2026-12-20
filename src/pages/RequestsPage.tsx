import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, getApiError } from '../api/client';
import { PaginationControls } from '../components/PaginationControls';
import { useAuth } from '../auth/AuthContext';
import { RequestTable, ReviewDialog } from './DashboardPage';
import type { Department, LeaveRequest, LeaveType, PageResponse } from '../types';

const requestStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
type RequestStatus = typeof requestStatuses[number];
type StatusFilter = RequestStatus | 'ALL';
const allowedPageSizes = [10, 20, 50, 100];
const defaultPageSize = 20;

function parsePage(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function parsePageSize(value: string | null): number {
  const parsed = Number(value);
  return allowedPageSizes.includes(parsed) ? parsed : defaultPageSize;
}

function updateParams(
  setSearchParams: ReturnType<typeof useSearchParams>[1],
  updates: Record<string, string | number | undefined>,
  resetPage = true,
  replace = false,
) {
  setSearchParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    if (resetPage) next.set('page', '0');
    return next;
  }, { replace });
}

export function RequestsPage({ myOnly = false }: { myOnly?: boolean }) {
  const { user } = useAuth();
  const role = user?.role ?? 'EMPLOYEE';
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<LeaveRequest | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status')?.toUpperCase();
  const defaultStatus: StatusFilter = myOnly || role === 'EMPLOYEE' ? 'ALL' : 'PENDING';
  const activeStatus: StatusFilter = statusParam === 'ALL' ? 'ALL'
    : requestStatuses.find((status) => status === statusParam) ?? defaultStatus;
  const page = parsePage(searchParams.get('page'));
  const pageSize = parsePageSize(searchParams.get('size'));
  const search = searchParams.get('search') ?? '';
  const leaveTypeId = searchParams.get('leaveTypeId') ?? '';
  const department = searchParams.get('department') ?? '';
  const fromDate = searchParams.get('fromDate') ?? '';
  const toDate = searchParams.get('toDate') ?? '';
  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => setSearchDraft(search), [search]);
  useEffect(() => {
    const value = searchDraft.trim();
    if (value === search) return;
    const timeout = window.setTimeout(() => {
      updateParams(setSearchParams, { search: value }, true, true);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search, searchDraft, setSearchParams]);
  const endpoint = myOnly || role === 'EMPLOYEE'
    ? '/leave/requests/me'
    : role === 'MANAGER' ? '/manager/requests' : '/admin/requests';
  const requestParams = {
    status: activeStatus === 'ALL' ? undefined : activeStatus,
    leaveTypeId: leaveTypeId || undefined,
    department: role === 'EMPLOYEE' || myOnly ? undefined : department || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    search: search || undefined,
    page,
    size: pageSize,
  };

  const cancelMutation = useMutation({
    mutationFn: async (requestId: number) => api.put(`/leave/requests/${requestId}/cancel`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });

  const query = useQuery({
    queryKey: ['leave-requests', role, myOnly, requestParams],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveRequest>>(endpoint, { params: requestParams, signal })).data,
    placeholderData: keepPreviousData,
  });
  const leaveTypesQuery = useQuery({
    queryKey: ['leave-types', 0, 100],
    queryFn: async ({ signal }) => (await api.get<PageResponse<LeaveType>>('/leave/types', {
      params: { page: 0, size: 100 },
      signal,
    })).data.content,
    staleTime: 5 * 60_000,
  });
  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: async ({ signal }) => (await api.get<Department[]>(
      role === 'ADMIN' ? '/admin/departments' : '/manager/departments',
      { signal },
    )).data,
    enabled: !myOnly && (role === 'MANAGER' || role === 'ADMIN'),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!query.data || query.isPlaceholderData || page < query.data.totalPages) return;
    const lastPage = Math.max(0, query.data.totalPages - 1);
    updateParams(setSearchParams, { page: lastPage }, false, true);
  }, [page, query.data, query.isPlaceholderData, setSearchParams]);

  if (query.isLoading) return <div className="page-loading">Loading leave requests…</div>;
  if (query.isError) return <div className="alert alert-error">{getApiError(query.error)}</div>;

  const data = query.data;
  const requests = data?.content ?? [];
  const isPersonalView = myOnly || role === 'EMPLOYEE';

  return <div className="page-stack">
    <div className="page-title-row"><div><div className="eyebrow">{isPersonalView ? 'PERSONAL RECORDS' : role === 'MANAGER' ? 'TEAM MANAGEMENT' : 'ORGANIZATION MANAGEMENT'}</div><h1>{isPersonalView ? 'My Leave Requests' : role === 'MANAGER' ? 'Approval Queue' : 'All Leave Requests'}</h1><p>{isPersonalView ? 'Review your application history and current request statuses.' : role === 'MANAGER' ? 'Review applications submitted by employees assigned to you.' : 'View and oversee leave applications across the organization.'}</p></div></div>
    <section className="panel">
      <div className="panel-heading"><div><h3>{isPersonalView ? 'My Requests' : 'Applications'}</h3><p>{query.isPlaceholderData ? 'Updating requests…' : `${data?.totalElements ?? 0} ${activeStatus === 'ALL' ? 'total' : activeStatus.toLowerCase()} request(s)`}</p></div><span className="panel-icon"><ClipboardList size={18} /></span></div>
      <div className="request-filter-grid">
        <label className="search-field" htmlFor="request-search"><Search size={16} /><input id="request-search" type="search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search requests" /></label>
        <label className="filter-field" htmlFor="request-leave-type"><span>Leave type</span>
          <select id="request-leave-type" className="form-input" value={leaveTypeId} onChange={(event) => updateParams(setSearchParams, { leaveTypeId: event.target.value })}>
            <option value="">All leave types</option>
            {(leaveTypesQuery.data ?? []).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select>
        </label>
        {(role === 'MANAGER' || role === 'ADMIN') && <label className="filter-field" htmlFor="request-department"><span>Department</span><select id="request-department" className="form-input" value={department} onChange={(event) => updateParams(setSearchParams, { department: event.target.value })} disabled={departmentsQuery.isLoading || departmentsQuery.isError}>
          <option value="">{departmentsQuery.isLoading ? 'Loading departments…' : 'All departments'}</option>
          {(departmentsQuery.data ?? []).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
        </select></label>}
        <label className="filter-field" htmlFor="request-from-date"><span>From</span><input id="request-from-date" className="form-input" type="date" max={toDate || undefined} value={fromDate} onChange={(event) => updateParams(setSearchParams, { fromDate: event.target.value })} /></label>
        <label className="filter-field" htmlFor="request-to-date"><span>To</span><input id="request-to-date" className="form-input" type="date" min={fromDate || undefined} value={toDate} onChange={(event) => updateParams(setSearchParams, { toDate: event.target.value })} /></label>
      </div>
      {leaveTypesQuery.isError && <div className="alert alert-error">{getApiError(leaveTypesQuery.error)}</div>}
      {departmentsQuery.isError && (role === 'MANAGER' || role === 'ADMIN') && <div className="alert alert-error">{getApiError(departmentsQuery.error)}</div>}
      <div className="request-status-tabs" role="group" aria-label="Filter requests by status">
        {(['ALL', ...requestStatuses] as StatusFilter[]).map((status) => {
          const label = status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase();
          return <button
            key={status}
            type="button"
            aria-pressed={activeStatus === status}
            className="request-status-tab"
            onClick={() => updateParams(setSearchParams, { status })}
          >
            <span>{label}</span>
          </button>;
        })}
      </div>
      {isPersonalView
        ? <RequestTable requests={requests} showEmployee={false} rowOffset={page * pageSize} onCancel={(request) => cancelMutation.mutate(request.id)} cancellingId={cancelMutation.isPending ? cancelMutation.variables ?? null : null} />
        : <RequestTable requests={requests} showEmployee onReview={(request) => setSelected(request)} actionsDisabled={query.isFetching} rowOffset={page * pageSize} />}
      {cancelMutation.isError && <div className="alert alert-error">{getApiError(cancelMutation.error)}</div>}
      <PaginationControls
        page={page}
        size={pageSize}
        totalElements={data?.totalElements ?? 0}
        totalPages={data?.totalPages ?? 0}
        isFetching={query.isFetching}
        onPageChange={(nextPage) => updateParams(setSearchParams, { page: nextPage }, false)}
        onPageSizeChange={(nextSize) => updateParams(setSearchParams, { size: nextSize })}
      />
    </section>
    {selected && !myOnly && (role === 'MANAGER' || role === 'ADMIN') && <ReviewDialog request={selected} role={role} onClose={() => setSelected(null)} />}
  </div>;
}
