'use client';

import { useCallback, useEffect, useState } from 'react';
import Login from '../../components/admin/Login';
import UploadReview from '../../components/admin/UploadReview';
import { api } from '../../components/admin/api';
import type { PrivateRecord } from '../../lib/records';

export default function AdminPage() {
  const [state, setState] = useState<'loading' | 'signedOut' | 'in'>('loading');
  const [records, setRecords] = useState<PrivateRecord[]>([]);

  const refresh = useCallback(async () => {
    const r = await api<PrivateRecord[]>('/api/admin/records');
    if (r.status === 200) {
      setRecords(r.data);
      setState('in');
    } else {
      setState('signedOut');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <main className="page">
      <header className="header">
        <p className="brand">ADMIN</p>
        <h1>Class charts</h1>
      </header>
      {state === 'loading' && <p className="muted center">Loading…</p>}
      {state === 'signedOut' && <Login onDone={refresh} />}
      {state === 'in' && (
        <>
          <UploadReview onSaved={refresh} />
          <p className="muted center">{records.length} saved chart{records.length === 1 ? '' : 's'}.</p>
        </>
      )}
    </main>
  );
}
