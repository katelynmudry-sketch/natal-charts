'use client';

import { useState } from 'react';
import { api } from './api';

export default function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await api('/api/login', { method: 'POST', body: { password } });
    setBusy(false);
    if (r.status === 200) onDone();
    else setError('That password didn\'t work.');
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Admin sign in</h2>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="btn primary" disabled={busy || !password}>Sign in</button>
    </form>
  );
}
