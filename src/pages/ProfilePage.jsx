import { useState } from 'react';
import { api, errorMessage } from '../lib/api.js';
import {
  assessGoal,
  REASONS,
  EXPERIENCE_LEVELS,
  MOMENTS,
  INJURIES
} from '../../shared/coach.js';
import { fmt, fmtLongDate, daysSince } from '../lib/format.js';

export default function ProfilePage({ user, stats, onUser, onLogout }) {
  const profile = user.profile || {};
  const [form, setForm] = useState({
    age: profile.age ?? '',
    maxPushups: profile.maxPushups ?? '',
    dailyGoal: profile.dailyGoal ?? '',
    reasons: profile.reasons ?? [],
    daysPerWeek: profile.daysPerWeek ?? 5,
    experience: profile.experience ?? '',
    moment: profile.moment ?? '',
    injuries: profile.injuries ?? '',
    injuriesNote: profile.injuriesNote ?? ''
  });
  const [ack, setAck] = useState(Boolean(profile.warningAcknowledged));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const coach = assessGoal(form.age, form.dailyGoal);
  const needsAck = coach.level !== 'ok';
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const toggleReason = (value) => {
    set({
      reasons: form.reasons.includes(value)
        ? form.reasons.filter((r) => r !== value)
        : [...form.reasons, value]
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.saveProfile({
        age: Number(form.age),
        maxPushups: Number(form.maxPushups),
        dailyGoal: Number(form.dailyGoal),
        reasons: form.reasons,
        daysPerWeek: Number(form.daysPerWeek),
        experience: form.experience,
        moment: form.moment,
        injuries: form.injuries,
        injuriesNote: form.injuriesNote,
        warningAcknowledged: needsAck ? ack : true
      });
      onUser(res.user);
      setMessage('Profil mis à jour.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="card">
        <div className="row">
          <div>
            <div className="stat-label">Compte</div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{user.email}</div>
            <div className="tiny">
              Membre depuis {daysSince(user.createdAt?.slice(0, 10))} jours
            </div>
          </div>
          <button type="button" className="btn btn-danger" onClick={onLogout}>
            Déconnexion
          </button>
        </div>
      </section>

      <section className="streak-card">
        <div className="stat-label">Bilan</div>
        <div className="streak-big">🔥 {stats?.streak ?? 0} jours de série</div>
        <div className="tiny" style={{ color: '#f5e2c8' }}>
          {fmt(stats?.total ?? 0)} pompes au total · objectif atteint {stats?.goalDays ?? 0} fois ·
          record {stats?.bestStreak ?? 0} jours
        </div>
        {stats?.firstDate && (
          <div className="tiny" style={{ color: '#f5e2c8' }}>
            Premier enregistrement le {fmtLongDate(stats.firstDate)}
          </div>
        )}
      </section>

      <form className="card" onSubmit={save}>
        <div className="section-title">Mon profil</div>

        {error && <div className="error">{error}</div>}
        {message && <div className="tiny" style={{ color: 'var(--lime)', marginBottom: 10 }}>{message}</div>}

        <div className="stat-grid" style={{ marginBottom: 14 }}>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Âge</span>
            <input
              className="input"
              type="number"
              min={8}
              max={99}
              value={form.age}
              onChange={(e) => set({ age: e.target.value })}
            />
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Max d'affilée</span>
            <input
              className="input"
              type="number"
              min={0}
              max={500}
              value={form.maxPushups}
              onChange={(e) => set({ maxPushups: e.target.value })}
            />
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Objectif / jour</span>
            <input
              className="input"
              type="number"
              min={1}
              max={1000}
              value={form.dailyGoal}
              onChange={(e) => set({ dailyGoal: e.target.value })}
            />
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Jours / semaine</span>
            <input
              className="input"
              type="number"
              min={1}
              max={7}
              value={form.daysPerWeek}
              onChange={(e) => set({ daysPerWeek: e.target.value })}
            />
          </label>
        </div>

        <div className="field">
          <span className="field-label">Pourquoi je fais des pompes</span>
          <div className="chips">
            {REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                className={`chip ${form.reasons.includes(r.value) ? 'active' : ''}`}
                onClick={() => toggleReason(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field-label">Expérience</span>
          <select
            className="input"
            value={form.experience}
            onChange={(e) => set({ experience: e.target.value })}
          >
            <option value="">Choisir…</option>
            {EXPERIENCE_LEVELS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <div className="stat-grid" style={{ marginBottom: 12 }}>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Moment préféré</span>
            <select className="input" value={form.moment} onChange={(e) => set({ moment: e.target.value })}>
              <option value="">Choisir…</option>
              {MOMENTS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span className="field-label">Douleurs</span>
            <select className="input" value={form.injuries} onChange={(e) => set({ injuries: e.target.value })}>
              <option value="">Choisir…</option>
              {INJURIES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={`warn ${coach.level === 'ok' ? 'warn-ok' : coach.level === 'high' ? 'warn-high' : 'warn-extreme'}`} style={{ marginBottom: 14 }}>
          <div className="warn-title">
            {coach.level === 'ok' ? '✅ ' : coach.level === 'high' ? '⚠️ ' : '🛑 '}
            {coach.title}
          </div>
          <p className="warn-text">{coach.message}</p>
        </div>

        {needsAck && (
          <label className="check-row" style={{ marginBottom: 14 }}>
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>J'ai lu le conseil et j'en comprends les risques.</span>
          </label>
        )}

        <button className="btn btn-primary" type="submit" disabled={busy || (needsAck && !ack)}>
          {busy ? 'Enregistrement…' : 'Enregistrer mon profil'}
        </button>
      </form>
    </>
  );
}
