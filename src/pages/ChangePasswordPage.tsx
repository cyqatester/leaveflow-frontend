import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api, getApiError } from '../api/client';

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const emptyPasswordForm: PasswordForm = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export function ChangePasswordPage() {
  const { user } = useAuth();
  const [form, setForm] = useState<PasswordForm>(emptyPasswordForm);
  const [validationError, setValidationError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const mutation = useMutation({
    mutationFn: async (passwords: Pick<PasswordForm, 'currentPassword' | 'newPassword'>) => (
      api.put('/auth/password', passwords)
    ),
    onSuccess: () => {
      setForm(emptyPasswordForm);
      setSuccessMessage('Password updated successfully.');
      setValidationError('');
    },
  });

  if (user?.role !== 'EMPLOYEE' && user?.role !== 'MANAGER') return <Navigate to="/" replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage('');
    setValidationError('');
    if (form.newPassword !== form.confirmPassword) {
      setValidationError('The new passwords do not match.');
      return;
    }
    mutation.mutate({
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    });
  }

  return <div className="page-stack">
    <div className="page-title-row">
      <div>
        <div className="eyebrow">ACCOUNT SETTINGS</div>
        <h1>Change password</h1>
        <p>Update your account password.</p>
      </div>
    </div>
    <section className="panel password-panel">
      <div className="panel-heading">
        <div><h3>Password</h3><p>Choose a password with at least 8 characters.</p></div>
        <span className="panel-icon"><KeyRound size={18} /></span>
      </div>
      <form className="password-form" onSubmit={submit}>
        <div className="form-field">
          <label htmlFor="current-password">Current password</label>
          <input id="current-password" className="form-input" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} maxLength={72} required />
        </div>
        <div className="form-field">
          <label htmlFor="new-password">New password</label>
          <input id="new-password" className="form-input" type="password" autoComplete="new-password" value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} minLength={8} maxLength={72} required />
        </div>
        <div className="form-field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <input id="confirm-password" className="form-input" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} minLength={8} maxLength={72} required />
        </div>
        {validationError && <div className="alert alert-error" role="alert">{validationError}</div>}
        {mutation.isError && <div className="alert alert-error" role="alert">{getApiError(mutation.error)}</div>}
        {successMessage && <div className="alert alert-success" role="status">{successMessage}</div>}
        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </form>
    </section>
  </div>;
}
