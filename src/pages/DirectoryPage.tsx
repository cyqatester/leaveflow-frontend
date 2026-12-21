import { useEffect, useState, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { api, getApiError } from '../api/client';
import { PaginationControls } from '../components/PaginationControls';
import { useAuth } from '../auth/AuthContext';
import type { Department, Employee, PageResponse, Role } from '../types';

type DirectoryType = 'team' | 'employees' | 'administrators';
interface CreateUserForm {
  firstName: string;
  lastName: string;
  email: string;
  departmentId: string;
  role: Role;
  managerId: string;
  password: string;
}

const emptyCreateUserForm: CreateUserForm = {
  firstName: '',
  lastName: '',
  email: '',
  departmentId: '',
  role: 'EMPLOYEE',
  managerId: '',
  password: '',
};

const pageSizes = [10, 20, 50, 100];

function parsePage(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function parsePageSize(value: string | null) {
  const parsed = Number(value);
  return pageSizes.includes(parsed) ? parsed : 20;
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

export function DirectoryPage({ type }: { type: DirectoryType }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdminDirectory = type === 'employees';
  const isAdministratorDirectory = type === 'administrators';
  const allowedRole: Role = isAdminDirectory || isAdministratorDirectory ? 'ADMIN' : 'MANAGER';
  const canView = user?.role === allowedRole;
  const [searchParams, setSearchParams] = useSearchParams();
  const [userDialogMode, setUserDialogMode] = useState<'create' | 'edit' | null>(null);
  const [createUserForm, setCreateUserForm] = useState<CreateUserForm>(emptyCreateUserForm);
  const [editingUser, setEditingUser] = useState<Employee | null>(null);
  const [createUserSuccess, setCreateUserSuccess] = useState('');
  const [deleteUserSuccess, setDeleteUserSuccess] = useState('');
  const [adminSearchDraft, setAdminSearchDraft] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminPage, setAdminPage] = useState(0);
  const [adminSize, setAdminSize] = useState(20);
  const page = parsePage(searchParams.get('page'));
  const size = parsePageSize(searchParams.get('size'));
  const search = searchParams.get('search') ?? '';
  const department = searchParams.get('department') ?? '';
  const roleParam = searchParams.get('role') ?? '';
  // The backend intentionally excludes ADMIN accounts from /admin/employees.
  const roleFilter = roleParam === 'EMPLOYEE' || roleParam === 'MANAGER' ? roleParam : '';
  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => setSearchDraft(search), [search]);
  useEffect(() => {
    if (searchDraft.trim() === search) return;
    const timeout = window.setTimeout(() => {
      updateParams(setSearchParams, { search: searchDraft.trim() }, true, true);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search, searchDraft, setSearchParams]);
  const endpoint = isAdminDirectory ? '/admin/employees' : '/manager/team';
  const params = {
    page,
    size,
    search: search || undefined,
    department: department || undefined,
    role: isAdminDirectory ? roleFilter || undefined : undefined,
  };
  const query = useQuery({
    queryKey: ['directory', type, roleFilter, department, search, page, size],
    queryFn: async ({ signal }) => (await api.get<PageResponse<Employee>>(endpoint, { params, signal })).data,
    enabled: canView && !isAdministratorDirectory,
    placeholderData: keepPreviousData,
  });
  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: async ({ signal }) => (await api.get<Department[]>(
      isAdminDirectory ? '/admin/departments' : '/manager/departments',
      { signal },
    )).data,
    enabled: canView,
    staleTime: 5 * 60_000,
  });
  const managersQuery = useQuery({
    queryKey: ['directory', 'active-managers'],
    queryFn: async ({ signal }) => {
      const getPage = (managerPage: number) => api.get<PageResponse<Employee>>('/admin/employees', {
        params: { role: 'MANAGER', page: managerPage, size: 100 },
        signal,
      });
      const firstPage = (await getPage(0)).data;
      const remainingPages = await Promise.all(
        Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) => getPage(index + 1)),
      );
      return [firstPage, ...remainingPages.map((response) => response.data)].flatMap((managerPage) => managerPage.content);
    },
    enabled: canView && userDialogMode !== null
      && (createUserForm.role === 'EMPLOYEE' || createUserForm.role === 'MANAGER'),
    staleTime: 60_000,
  });
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setAdminSearch(adminSearchDraft.trim());
      setAdminPage(0);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [adminSearchDraft]);
  const adminUsersQuery = useQuery({
    queryKey: ['directory', 'admin-users', adminSearch, adminPage, adminSize],
    queryFn: async ({ signal }) => (await api.get<PageResponse<Employee>>('/admin/admin-users', {
      params: { search: adminSearch || undefined, page: adminPage, size: adminSize },
      signal,
    })).data,
    enabled: canView && (isAdminDirectory || isAdministratorDirectory),
    placeholderData: keepPreviousData,
  });
  const createUserMutation = useMutation({
    mutationFn: async ({ form, userId }: { form: CreateUserForm; userId: number | null }) => {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        departmentId: Number(form.departmentId),
        role: form.role,
        managerId: form.managerId ? Number(form.managerId) : null,
        ...(form.password ? { password: form.password } : {}),
      };
      return userId
        ? api.put<Employee>(`/admin/employees/${userId}`, payload)
        : api.post<Employee>('/admin/employees', { ...payload, password: form.password });
    },
    onSuccess: async (_response, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['directory'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      setUserDialogMode(null);
      setEditingUser(null);
      setCreateUserForm(emptyCreateUserForm);
      setCreateUserSuccess(variables.userId ? 'User updated successfully.' : 'User created successfully.');
      setDeleteUserSuccess('');
      if (!variables.userId && variables.form.role === 'ADMIN') setAdminPage(0);
    },
  });
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => api.delete(`/admin/employees/${userId}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['directory'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      setDeleteUserSuccess('User deactivated. Their leave balances and requests were deleted.');
    },
  });
  useEffect(() => {
    if (!query.data || query.isPlaceholderData || page < query.data.totalPages) return;
    updateParams(setSearchParams, { page: Math.max(0, query.data.totalPages - 1) }, false, true);
  }, [page, query.data, query.isPlaceholderData, setSearchParams]);
  useEffect(() => {
    if (!adminUsersQuery.data || adminUsersQuery.isPlaceholderData || adminPage < adminUsersQuery.data.totalPages) return;
    setAdminPage(Math.max(0, adminUsersQuery.data.totalPages - 1));
  }, [adminPage, adminUsersQuery.data, adminUsersQuery.isPlaceholderData]);

  if (!canView) return <Navigate to="/" replace />;
  if (!isAdministratorDirectory && query.isLoading) return <div className="page-loading">Loading {isAdminDirectory ? 'employees' : 'team members'}…</div>;
  if (!isAdministratorDirectory && query.isError) return <div className="alert alert-error">{getApiError(query.error)}</div>;

  const data = query.data;
  const heading = isAdministratorDirectory ? 'Administrators' : isAdminDirectory ? 'Employees' : 'Team Members';
  const isEditingUser = userDialogMode === 'edit';

  function closeUserDialog() {
    setUserDialogMode(null);
    setEditingUser(null);
    setCreateUserForm(emptyCreateUserForm);
    createUserMutation.reset();
  }

  function openCreateUser(role: Role) {
    setCreateUserSuccess('');
    setEditingUser(null);
    setCreateUserForm({ ...emptyCreateUserForm, role });
    createUserMutation.reset();
    setUserDialogMode('create');
  }

  function openEditUser(employee: Employee) {
    setCreateUserSuccess('');
    setEditingUser(employee);
    setCreateUserForm({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      departmentId: String(employee.departmentId ?? ''),
      role: employee.role,
      managerId: employee.managerId === null ? '' : String(employee.managerId),
      password: '',
    });
    createUserMutation.reset();
    setUserDialogMode('edit');
  }

  function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createUserMutation.mutate({ form: createUserForm, userId: editingUser?.id ?? null });
  }

  function confirmDeleteUser(employee: Employee) {
    if (employee.id === user?.id) return;
    if (window.confirm(`Deactivate ${employee.fullName}? Their leave balances and requests will be permanently deleted.`)) {
      setDeleteUserSuccess('');
      deleteUserMutation.reset();
      deleteUserMutation.mutate(employee.id);
    }
  }

  return <div className="page-stack">
    <div className="page-title-row">
      <div><div className="eyebrow">{isAdminDirectory || isAdministratorDirectory ? 'ORGANIZATION MANAGEMENT' : 'TEAM MANAGEMENT'}</div><h1>{heading}</h1><p>{isAdministratorDirectory ? 'Manage administrator accounts across the organization.' : isAdminDirectory ? 'Search and filter employees across the organization.' : 'Search and filter employees assigned to your team.'}</p></div>
      {isAdminDirectory && <button className="button button-primary" type="button" onClick={() => openCreateUser('EMPLOYEE')}><Plus size={16} /> Add user</button>}
    </div>
    {createUserSuccess && <div className="alert alert-success" role="status">{createUserSuccess}</div>}
    {deleteUserSuccess && <div className="alert alert-success" role="status">{deleteUserSuccess}</div>}
    {deleteUserMutation.isError && <div className="alert alert-error">{getApiError(deleteUserMutation.error)}</div>}
    {!isAdministratorDirectory && <section className="panel">
      <div className="panel-heading"><div><h3>{heading}</h3><p>{data?.totalElements ?? 0} people</p></div><span className="panel-icon"><Users size={18} /></span></div>
      <div className="directory-filter-grid">
        <label className="search-field" htmlFor="directory-search"><Search size={16} /><input id="directory-search" type="search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search name or email" /></label>
        <label className="filter-field" htmlFor="directory-department"><span>Department</span><select id="directory-department" className="form-input" value={department} onChange={(event) => updateParams(setSearchParams, { department: event.target.value })} disabled={departmentsQuery.isLoading || departmentsQuery.isError}>
          <option value="">{departmentsQuery.isLoading ? 'Loading departments…' : 'All departments'}</option>
          {(departmentsQuery.data ?? []).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
        </select></label>
        {isAdminDirectory && <label className="filter-field" htmlFor="directory-role"><span>Role</span>
          <select id="directory-role" className="form-input" value={roleFilter} onChange={(event) => updateParams(setSearchParams, { role: event.target.value })}>
            <option value="">All roles</option>
            <option value="EMPLOYEE">Employee</option>
            <option value="MANAGER">Manager</option>
          </select>
        </label>}
      </div>
      {departmentsQuery.isError && <div className="alert alert-error form-feedback">{getApiError(departmentsQuery.error)}</div>}
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Department</th>{isAdminDirectory && <th>Role</th>}{isAdminDirectory && <th>Manager</th>}{isAdminDirectory && <th>Actions</th>}</tr></thead>
          <tbody>
            {(data?.content ?? []).map((employee, index) => <tr key={employee.id}>
              <td>{page * size + index + 1}</td>
              <td><strong>{employee.fullName}</strong></td>
              <td>{employee.email}</td>
              <td>{employee.department || '—'}</td>
              {isAdminDirectory && <>
                <td>{employee.role.toLowerCase()}</td>
                <td>{employee.managerName || '—'}</td>
                <td className="table-actions">
                  <button className="button button-quiet button-small" type="button" onClick={() => openEditUser(employee)}><Pencil size={14} /> Edit</button>
                  <button className="button button-danger-outline button-small" type="button" onClick={() => confirmDeleteUser(employee)} disabled={employee.id === user?.id || deleteUserMutation.isPending} title={employee.id === user?.id ? 'You cannot delete your own account.' : 'Deactivate user'}><Trash2 size={14} /> Delete</button>
                </td>
              </>}
            </tr>)}
          </tbody>
        </table>
        {!data?.content.length && <div className="empty-state"><div className="empty-state-icon"><Users size={22} /></div><strong>No people found</strong><span>Try adjusting your search or filters.</span></div>}
      </div>
      <PaginationControls
        page={page}
        size={size}
        totalElements={data?.totalElements ?? 0}
        totalPages={data?.totalPages ?? 0}
        isFetching={query.isFetching}
        onPageChange={(nextPage) => updateParams(setSearchParams, { page: nextPage }, false)}
        onPageSizeChange={(nextSize) => updateParams(setSearchParams, { size: nextSize })}
      />
    </section>}
    {isAdministratorDirectory && <section className="panel">
      <div className="panel-heading">
        <div><h3>Administrators</h3><p>{adminUsersQuery.data?.totalElements ?? 0} administrators</p></div>
        <button className="button button-primary button-small" type="button" onClick={() => openCreateUser('ADMIN')}><Plus size={14} /> Add admin</button>
      </div>
      <label className="search-field admin-search-field" htmlFor="admin-user-search"><Search size={16} /><input id="admin-user-search" type="search" value={adminSearchDraft} onChange={(event) => setAdminSearchDraft(event.target.value)} placeholder="Search administrators by name or email" /></label>
      {adminUsersQuery.isLoading && <div className="page-loading admin-table-loading">Loading administrators…</div>}
      {adminUsersQuery.isError && <div className="alert alert-error">{getApiError(adminUsersQuery.error)}</div>}
      {adminUsersQuery.data && <>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Department</th><th>Actions</th></tr></thead>
            <tbody>
              {adminUsersQuery.data.content.map((admin, index) => <tr key={admin.id}>
                <td>{adminPage * adminSize + index + 1}</td>
                <td><strong>{admin.fullName}{admin.id === user?.id ? ' (you)' : ''}</strong></td>
                <td>{admin.email}</td>
                <td>{admin.department || '—'}</td>
                <td className="table-actions">
                  <button className="button button-quiet button-small" type="button" onClick={() => openEditUser(admin)}><Pencil size={14} /> Edit</button>
                  <button className="button button-danger-outline button-small" type="button" onClick={() => confirmDeleteUser(admin)} disabled={admin.id === user?.id || deleteUserMutation.isPending} title={admin.id === user?.id ? 'You cannot delete your own account.' : 'Deactivate administrator'}><Trash2 size={14} /> Delete</button>
                </td>
              </tr>)}
            </tbody>
          </table>
          {!adminUsersQuery.data.content.length && <div className="empty-state"><div className="empty-state-icon"><Users size={22} /></div><strong>No administrators found</strong><span>Try adjusting your search.</span></div>}
        </div>
        <PaginationControls
          page={adminPage}
          size={adminSize}
          totalElements={adminUsersQuery.data.totalElements}
          totalPages={adminUsersQuery.data.totalPages}
          isFetching={adminUsersQuery.isFetching}
          onPageChange={setAdminPage}
          onPageSizeChange={(nextSize) => { setAdminPage(0); setAdminSize(nextSize); }}
        />
      </>}
    </section>}
    {(isAdminDirectory || isAdministratorDirectory) && userDialogMode && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !createUserMutation.isPending) closeUserDialog(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title">
        <div className="modal-heading">
          <div><div className="eyebrow">ORGANIZATION MANAGEMENT</div><h2 id="user-dialog-title">{isEditingUser ? 'Edit user' : createUserForm.role === 'ADMIN' ? 'Add administrator' : 'Add user'}</h2></div>
          <button className="icon-button" type="button" onClick={closeUserDialog} disabled={createUserMutation.isPending} aria-label="Close">×</button>
        </div>
        <form onSubmit={submitUser}>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="user-first-name">First name</label><input id="user-first-name" className="form-input" value={createUserForm.firstName} onChange={(event) => setCreateUserForm({ ...createUserForm, firstName: event.target.value })} maxLength={80} required /></div>
            <div className="form-field"><label htmlFor="user-last-name">Last name</label><input id="user-last-name" className="form-input" value={createUserForm.lastName} onChange={(event) => setCreateUserForm({ ...createUserForm, lastName: event.target.value })} maxLength={80} required /></div>
            <div className="form-field form-field-full"><label htmlFor="user-email">Email</label><input id="user-email" className="form-input" type="email" value={createUserForm.email} onChange={(event) => setCreateUserForm({ ...createUserForm, email: event.target.value })} maxLength={180} required /></div>
            <div className="form-field"><label htmlFor="user-department">Department</label><select id="user-department" className="form-input" value={createUserForm.departmentId} onChange={(event) => setCreateUserForm({ ...createUserForm, departmentId: event.target.value })} required disabled={departmentsQuery.isLoading || departmentsQuery.isError || !departmentsQuery.data?.length}>
              <option value="">{departmentsQuery.isLoading ? 'Loading departments…' : 'Select department'}</option>
              {(departmentsQuery.data ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select></div>
            <div className="form-field"><label htmlFor="user-role">Role{isEditingUser && editingUser?.role === 'ADMIN' && <span className="muted"> (cannot be changed)</span>}</label><select id="user-role" className="form-input" value={createUserForm.role} disabled={createUserForm.role === 'ADMIN' && (!isEditingUser || editingUser?.role === 'ADMIN')} onChange={(event) => setCreateUserForm({ ...createUserForm, role: event.target.value === 'ADMIN' ? 'ADMIN' : event.target.value === 'MANAGER' ? 'MANAGER' : 'EMPLOYEE', managerId: '' })}>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              {((isEditingUser && editingUser?.role === 'ADMIN') || (!isEditingUser && createUserForm.role === 'ADMIN')) && <option value="ADMIN">Admin</option>}
            </select></div>
            {(createUserForm.role === 'EMPLOYEE' || createUserForm.role === 'MANAGER') && <div className="form-field form-field-full"><label htmlFor="user-manager">Manager <span className="muted">(optional)</span></label><select id="user-manager" className="form-input" value={createUserForm.managerId} onChange={(event) => setCreateUserForm({ ...createUserForm, managerId: event.target.value })} disabled={managersQuery.isLoading || managersQuery.isError}>
              <option value="">{managersQuery.isLoading ? 'Loading managers…' : 'No manager assigned'}</option>
              {(managersQuery.data ?? []).filter((manager) => manager.id !== editingUser?.id).map((manager) => <option key={manager.id} value={manager.id}>{manager.fullName}</option>)}
            </select></div>}
            <div className="form-field form-field-full"><label htmlFor="user-password">{isEditingUser ? 'New password (optional)' : 'Initial password'}</label><input id="user-password" className="form-input" type="password" value={createUserForm.password} onChange={(event) => setCreateUserForm({ ...createUserForm, password: event.target.value })} minLength={isEditingUser ? 0 : 8} maxLength={72} autoComplete="new-password" required={!isEditingUser} /></div>
          </div>
          {departmentsQuery.isError && <div className="alert alert-error form-feedback">{getApiError(departmentsQuery.error)}</div>}
          {departmentsQuery.data?.length === 0 && <div className="alert alert-error form-feedback">Create a department before adding users.</div>}
          {managersQuery.isError && (createUserForm.role === 'EMPLOYEE' || createUserForm.role === 'MANAGER') && <div className="alert alert-error form-feedback">{getApiError(managersQuery.error)}</div>}
          {createUserMutation.isError && <div className="alert alert-error form-feedback">{getApiError(createUserMutation.error)}</div>}
          <div className="modal-actions">
            <button className="button button-quiet" type="button" onClick={closeUserDialog} disabled={createUserMutation.isPending}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={createUserMutation.isPending || departmentsQuery.isLoading || departmentsQuery.isError || !departmentsQuery.data?.length}>{createUserMutation.isPending ? 'Saving…' : isEditingUser ? 'Save changes' : 'Create user'}</button>
          </div>
        </form>
      </section>
    </div>}
  </div>;
}
