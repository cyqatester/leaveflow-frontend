import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api, getApiError } from '../api/client';
import type { Department } from '../types';

export function DepartmentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [dialogMode, setDialogMode] = useState<'create' | 'edit' | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [departmentName, setDepartmentName] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: async ({ signal }) => (await api.get<Department[]>('/admin/departments', { signal })).data,
    enabled: user?.role === 'ADMIN',
    staleTime: 5 * 60_000,
  });
  const saveDepartmentMutation = useMutation({
    mutationFn: async ({ departmentId, name }: { departmentId: number | null; name: string }) => (
      departmentId
        ? api.put<Department>(`/admin/departments/${departmentId}`, { name: name.trim() })
        : api.post<Department>('/admin/departments', { name: name.trim() })
    ),
    onSuccess: async (_response, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['departments'] }),
        queryClient.invalidateQueries({ queryKey: ['directory'] }),
      ]);
      setDialogMode(null);
      setEditingDepartment(null);
      setDepartmentName('');
      setSuccessMessage(variables.departmentId ? 'Department updated successfully.' : 'Department created successfully.');
    },
  });
  const deleteDepartmentMutation = useMutation({
    mutationFn: async (departmentId: number) => api.delete(`/admin/departments/${departmentId}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['departments'] }),
        queryClient.invalidateQueries({ queryKey: ['directory'] }),
      ]);
      setSuccessMessage('Department deleted.');
    },
  });

  if (user?.role !== 'ADMIN') return <Navigate to="/" replace />;

  function openCreateDepartment() {
    setSuccessMessage('');
    setEditingDepartment(null);
    setDepartmentName('');
    saveDepartmentMutation.reset();
    setDialogMode('create');
  }

  function openEditDepartment(department: Department) {
    setSuccessMessage('');
    setEditingDepartment(department);
    setDepartmentName(department.name);
    saveDepartmentMutation.reset();
    setDialogMode('edit');
  }

  function submitDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveDepartmentMutation.mutate({
      departmentId: editingDepartment?.id ?? null,
      name: departmentName,
    });
  }

  function deleteDepartment(department: Department) {
    if (!window.confirm(`Delete the department "${department.name}"? Departments with assigned users cannot be deleted.`)) return;
    setSuccessMessage('');
    deleteDepartmentMutation.reset();
    deleteDepartmentMutation.mutate(department.id);
  }

  return <div className="page-stack">
    <div className="page-title-row">
      <div>
        <div className="eyebrow">ORGANIZATION MANAGEMENT</div>
        <h1>Departments</h1>
        <p>Manage organization departments. Departments with assigned users must be kept.</p>
      </div>
      <button className="button button-primary" type="button" onClick={openCreateDepartment}>
        <Plus size={16} /> Add department
      </button>
    </div>
    {successMessage && <div className="alert alert-success" role="status">{successMessage}</div>}
    {deleteDepartmentMutation.isError && <div className="alert alert-error">{getApiError(deleteDepartmentMutation.error)}</div>}
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Departments</h3>
          <p>{departmentsQuery.data?.length ?? 0} departments</p>
        </div>
        <span className="panel-icon"><Users size={18} /></span>
      </div>
      {departmentsQuery.isLoading && <div className="page-loading admin-table-loading">Loading departments…</div>}
      {departmentsQuery.isError && <div className="alert alert-error">{getApiError(departmentsQuery.error)}</div>}
      {departmentsQuery.data && <>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>#</th><th>Department</th><th>Actions</th></tr></thead>
            <tbody>
              {departmentsQuery.data.map((department, index) => <tr key={department.id}>
                <td>{index + 1}</td>
                <td><strong>{department.name}</strong></td>
                <td className="table-actions">
                  <button className="button button-quiet button-small" type="button" onClick={() => openEditDepartment(department)}><Pencil size={14} /> Edit</button>
                  <button className="button button-danger-outline button-small" type="button" onClick={() => deleteDepartment(department)} disabled={deleteDepartmentMutation.isPending}><Trash2 size={14} /> Delete</button>
                </td>
              </tr>)}
            </tbody>
          </table>
          {!departmentsQuery.data.length && <div className="empty-state"><div className="empty-state-icon"><Users size={22} /></div><strong>No departments found</strong><span>Add a department to assign it to users.</span></div>}
        </div>
      </>}
    </section>
    {dialogMode && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saveDepartmentMutation.isPending) setDialogMode(null); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="department-dialog-title">
        <div className="modal-heading">
          <div><div className="eyebrow">ORGANIZATION MANAGEMENT</div><h2 id="department-dialog-title">{dialogMode === 'edit' ? 'Edit department' : 'Add department'}</h2></div>
          <button className="icon-button" type="button" onClick={() => setDialogMode(null)} disabled={saveDepartmentMutation.isPending} aria-label="Close">×</button>
        </div>
        <form onSubmit={submitDepartment}>
          <div className="form-field">
            <label htmlFor="department-name">Department name</label>
            <input id="department-name" className="form-input" value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} maxLength={100} required />
          </div>
          {saveDepartmentMutation.isError && <div className="alert alert-error form-feedback">{getApiError(saveDepartmentMutation.error)}</div>}
          <div className="modal-actions">
            <button className="button button-quiet" type="button" onClick={() => setDialogMode(null)} disabled={saveDepartmentMutation.isPending}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={saveDepartmentMutation.isPending}>{saveDepartmentMutation.isPending ? 'Saving…' : dialogMode === 'edit' ? 'Save changes' : 'Add department'}</button>
          </div>
        </form>
      </section>
    </div>}
  </div>;
}
