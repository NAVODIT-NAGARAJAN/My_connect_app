import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { ErrorNotice } from '../components';

export function LoginPage() {
  const { signIn } = useAuth();
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [organizationCode, setOrganizationCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(employeeId, password, organizationCode || undefined);
    } catch (caught) {
      setError(caught);
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="login-page">
    <section className="login-visual">
      <div className="brand">MY CONNECT<span>OPERATIONS PLATFORM</span></div>
      <h1>Every relationship, one clear view.</h1>
      <p>Coordinate your teams, customers and pipeline from a single operating workspace built for real business.</p>
      <div className="login-stats"><div className="login-stat"><strong>01</strong><span>WORKSPACE</span></div><div className="login-stat"><strong>24/7</strong><span>VISIBILITY</span></div><div className="login-stat"><strong>100%</strong><span>CONNECTED</span></div></div>
    </section>
    <section className="login-card-wrap"><div className="login-card">
      <span className="eyebrow">Secure access</span><h2>Welcome back</h2><p className="muted">Sign in to continue to your MY CONNECT workspace.</p>
      <ErrorNotice error={error} />
      <form onSubmit={submit}>
        <label className="field"><span>Employee ID</span><input autoComplete="username" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} placeholder="e.g. ADMIN001" required /></label>
        <label className="field"><span>Password</span><div className="password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required /><button type="button" className="show-password" onClick={() => setShowPassword((current) => !current)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
        <label className="field"><span>Organization code <small>(optional for central admin)</small></span><input value={organizationCode} onChange={(event) => setOrganizationCode(event.target.value.toUpperCase())} placeholder="e.g. MYCONNECT" /></label>
        <button className="button primary" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
      </form>
    </div></section>
  </main>;
}
