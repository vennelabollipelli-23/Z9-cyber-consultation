import { useEffect, useState } from 'react';

export default function AdminPortal({ onBack }) {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  async function loadRequests() {
    const res = await fetch('/api/admin/consultations', { credentials: 'include' });
    if (res.status === 401) {
      setAuthed(false);
      return;
    }
    const data = await res.json();
    setRequests(data.consultations || []);
    setAuthed(true);
  }

  useEffect(() => {
    fetch('/api/admin/session', { credentials: 'include' })
      .then((r) => (r.ok ? loadRequests() : setAuthed(false)))
      .catch(() => setAuthed(false))
      .finally(() => setChecking(false));
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Login failed.');
      return;
    }
    setPassword('');
    await loadRequests();
  }

  async function handleDecision(id, status) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/consultations/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update request.');
        return;
      }
      setRequests((prev) =>
        prev.map((item) => (item.id === id ? data.consultation : item))
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    setAuthed(false);
    setRequests([]);
  }

  if (checking) {
    return (
      <main className="admin-wrap">
        <p>Checking admin session...</p>
      </main>
    );
  }

  if (!authed) {
    return (
      <main className="admin-wrap narrow">
        <h2>Z9 Labs Admin Login</h2>
        <p className="muted">
          Sign in to review consultation requests and update their status.
        </p>
        <form onSubmit={handleLogin} className="booking-form">
          <input
            type="email"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="error-text">{error}</p>}
          <button type="submit">Sign In</button>
          <button type="button" onClick={onBack}>
            Back to Consultation Page
          </button>
        </form>
      </main>
    );
  }

  const visible =
    filter === 'all' ? requests : requests.filter((item) => item.status === filter);

  return (
    <main className="admin-wrap">
      <div className="admin-header">
        <h2>Consultation Requests ({requests.length})</h2>
        <div className="admin-actions">
          <button type="button" onClick={loadRequests}>
            Refresh
          </button>
          <button type="button" onClick={onBack}>
            Public Site
          </button>
          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>

      <div className="admin-filters">
        {['all', 'pending', 'accepted', 'declined'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={filter === tab ? 'active' : ''}
          >
            {tab[0].toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {error && <p className="error-text">{error}</p>}

      {visible.length === 0 ? (
        <p>No consultation requests in this view.</p>
      ) : (
        visible.map((req) => (
          <article key={req.id} className="request-card">
            <div className="request-top">
              <strong>{req.name}</strong>
              <span>{String(req.status || 'pending').toUpperCase()}</span>
            </div>
            <div>
              {req.email} | {req.phone}
            </div>
            <div>
              Topic: {req.topic} | Slot: {req.slot}
            </div>
            {req.message && <p>{req.message}</p>}
            <div className="admin-actions">
              <button
                type="button"
                disabled={busyId === req.id || req.status === 'accepted'}
                onClick={() => handleDecision(req.id, 'accepted')}
              >
                Accept
              </button>
              <button
                type="button"
                disabled={busyId === req.id || req.status === 'declined'}
                onClick={() => handleDecision(req.id, 'declined')}
              >
                Decline
              </button>
            </div>
          </article>
        ))
      )}
    </main>
  );
}