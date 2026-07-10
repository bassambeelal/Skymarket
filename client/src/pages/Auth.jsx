import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Auth() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function set(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="container narrow auth-page">
      <div className="auth-card">
        <h1>{mode === 'login' ? 'Welcome back 👋' : 'Join SkyMarket 🎓'}</h1>
        <p className="muted">
          {mode === 'login'
            ? 'Log in to post items and manage your listings.'
            : 'Create an account with your details to start buying and selling.'}
        </p>

        <form className="form" onSubmit={submit}>
          {mode === 'register' && (
            <label>
              Full name
              <input value={form.name} onChange={set('name')} placeholder="Aisha Bello" required />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={set('email')}
              placeholder="you@sun.edu.ng"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={set('password')}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
              required
            />
          </label>

          {mode === 'register' && (
            <label>
              WhatsApp / phone number
              <input value={form.phone} onChange={set('phone')} placeholder="08012345678" required />
            </label>
          )}

          {error && <p className="form-error">{error}</p>}

          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'login' ? (
            <>New here? <button onClick={() => { setMode('register'); setError(''); }}>Create an account</button></>
          ) : (
            <>Already have an account? <button onClick={() => { setMode('login'); setError(''); }}>Log in</button></>
          )}
        </p>
      </div>
    </div>
  );
}
