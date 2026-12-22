import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CalendarCheck, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Users, UserRound, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getApiError } from '../api/client';

const demoAccounts = [
  { role: 'Employee', email: 'employee@leaveflow.local', icon: UserRound },
  { role: 'Manager', email: 'manager@leaveflow.local', icon: Users },
  { role: 'Admin', email: 'admin@leaveflow.local', icon: ShieldCheck },
];

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('employee@leaveflow.local');
  const [password, setPassword] = useState('LeaveFlow123!');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showBackendNotice, setShowBackendNotice] = useState(true);

  if (isAuthenticated && user) return <Navigate to="/" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand"><div className="brand-mark brand-mark-light"><CalendarCheck size={23} /></div><span>LeaveFlow</span></div>
        <div className="login-brand-copy">
          <div className="eyebrow eyebrow-light">A BETTER WAY TO MANAGE TIME OFF</div>
          <h1>Make time off<br />work better.</h1>
          <p>A simple, transparent leave management experience for employees, managers, and HR teams.</p>
          <div className="login-feature"><ShieldCheck size={18} /><span>Role-based access and secure approvals</span></div>
          <div className="login-feature"><CalendarCheck size={18} /><span>Clear leave balances and request history</span></div>
          <div className="login-feature"><Users size={18} /><span>Team visibility without the admin bottleneck</span></div>
        </div>
        <div className="login-brand-footer">© 2026 LeaveFlow · Leave Management System</div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-brand"><div className="brand-mark"><CalendarCheck size={20} /></div><strong>LeaveFlow</strong></div>
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to your account</h2>
          <p className="muted login-intro">Enter your work email and password to continue.</p>

          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="email">Email address</label>
            <div className="input-with-icon"><Mail size={18} /><input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <label htmlFor="password">Password</label>
            <div className="input-with-icon"><LockKeyhole size={18} /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            {error && <div className="alert alert-error">{error}</div>}
            <button className="button button-primary button-full" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
          </form>

          <div className="demo-login-box">
            <div className="demo-login-heading"><strong>Quick demo access</strong><span>Local sample accounts</span></div>
            <div className="demo-account-list">
              {demoAccounts.map(({ role, email: accountEmail, icon: Icon }) => (
                <button key={role} type="button" className="demo-account" onClick={() => { setEmail(accountEmail); setPassword('LeaveFlow123!'); setError(''); }}>
                  <Icon size={17} /><span>{role}</span><small>{accountEmail}</small>
                </button>
              ))}
            </div>
            <div className="demo-password">Demo password: <code>LeaveFlow123!</code></div>
          </div>
          <p className="login-disclaimer">Connect to the LeaveFlow API running at <code>localhost:8080</code>.</p>
          <p className="login-credit">Test version 1.0 · Made by <a href="https://github.com/cyqatester" target="_blank" rel="noopener noreferrer">cyqatester on GitHub</a></p>
        </div>
      </section>
      {showBackendNotice && <div className="modal-backdrop login-notice-backdrop" role="presentation">
        <section className="modal-card login-notice-card" role="dialog" aria-modal="true" aria-labelledby="backend-notice-title" aria-describedby="backend-notice-message">
          <button className="login-notice-close" type="button" aria-label="Close" onClick={() => setShowBackendNotice(false)}><X size={22} /></button>
          <div className="login-notice-icon" aria-hidden="true"><ShieldCheck size={38} /></div>
          <h2 id="backend-notice-title">Before you log in</h2>
          <p className="login-notice-copy" id="backend-notice-message"><strong>Note:</strong> The backend runs on Render's free tier and may take up to 2 minutes to wake up after inactivity. Please wait while the service starts before trying to log in again. Thank you for your patience!</p>
          <div className="login-notice-actions">
            <button className="button button-primary" type="button" autoFocus onClick={() => setShowBackendNotice(false)}>Got it</button>
          </div>
        </section>
      </div>}
    </div>
  );
}
