import { useCallback, useEffect, useState } from 'react';
import { api, todayKey } from './lib/api.js';
import AuthScreen from './pages/AuthScreen.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Workout from './pages/Workout.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

const TABS = [
  { id: 'home', label: 'Accueil', icon: '◉' },
  { id: 'camera', label: 'Caméra', icon: '⦿' },
  { id: 'profile', label: 'Profil', icon: '☰' }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [view, setView] = useState('home');
  const [toast, setToast] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [statsRes, sessionsRes] = await Promise.all([api.stats(todayKey()), api.sessions()]);
      setStats(statsRes.stats);
      setSessions(sessionsRes.sessions);
    } catch (err) {
      if (err.status === 401) setUser(null);
    }
  }, []);

  useEffect(() => {
    api
      .me()
      .then(({ user: me }) => setUser(me))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user?.profile) refresh();
  }, [user?.profile, refresh]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const handleAdd = async (reps, source = 'manual') => {
    try {
      const res = await api.addSession(reps, source, todayKey());
      setStats(res.stats);
      setSessions((prev) => [res.session, ...prev].slice(0, 60));
      setToast(`+${reps} pompes enregistrées 💪`);
    } catch (err) {
      setToast(err.status === 401 ? 'Session expirée, reconnecte-toi.' : 'Impossible d\'enregistrer, réessaie.');
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await api.deleteSession(id, todayKey());
      setStats(res.stats);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      setToast('Séance supprimée');
    } catch {
      setToast('Suppression impossible');
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setStats(null);
    setSessions([]);
    setView('home');
  };

  if (loading) {
    return (
      <div className="splash">
        <div className="brand-mark">P</div>
        <p className="muted">Chargement de POMPE…</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={(me) => setUser(me)} />;
  }

  if (!user.profile) {
    return (
      <Onboarding
        email={user.email}
        onDone={(updated) => setUser(updated)}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div>
            <div className="brand-name">POMPE</div>
            <div className="brand-sub">compte. progresse. répète.</div>
          </div>
        </div>
        <div className="streak-badge" title="Jours consécutifs">
          <span className="flame">🔥</span>
          <span>{stats?.streak ?? 0} j</span>
        </div>
      </header>

      <main className="app-main">
        {view === 'home' && (
          <Dashboard
            user={user}
            stats={stats}
            sessions={sessions}
            onAdd={handleAdd}
            onDelete={handleDelete}
            onStartCamera={() => setView('camera')}
          />
        )}
        {view === 'camera' && (
          <Workout
            user={user}
            todayTotal={stats?.today ?? 0}
            onSaved={async (reps) => {
              await handleAdd(reps, 'camera');
              await refresh();
            }}
            onBack={() => setView('home')}
          />
        )}
        {view === 'profile' && (
          <ProfilePage
            user={user}
            stats={stats}
            onUser={(updated) => setUser(updated)}
            onLogout={handleLogout}
          />
        )}
      </main>

      <nav className="bottom-nav">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-btn ${view === tab.id ? 'active' : ''}`}
            onClick={() => setView(tab.id)}
          >
            <span className="nav-icon">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
