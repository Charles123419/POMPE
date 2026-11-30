import { useState } from 'react';
import { assessGoal, reasonLabels } from '../../shared/coach.js';
import { fmt, fmtDate, fmtLongDate, daysSince, greeting, plural } from '../lib/format.js';

const RING_RADIUS = 52;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

function Ring({ progress, today, goal }) {
  const p = Math.max(0, Math.min(1, progress || 0));
  return (
    <div className="ring-wrap">
      <svg className="ring" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c9ff3d" />
            <stop offset="100%" stopColor="#38e1ff" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="#1a2436" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r={RING_RADIUS}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${p * RING_CIRC} ${RING_CIRC}`}
        />
      </svg>
      <div className="ring-center">
        <div>
          <div className="ring-pct">{Math.round(p * 100)}%</div>
          <div className="ring-label">
            {goal > 0 ? `${fmt(today)}/${fmt(goal)}` : 'objectif'}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default function Dashboard({ user, stats, sessions, onAdd, onDelete, onStartCamera }) {
  const [custom, setCustom] = useState('');
  const profile = user.profile || {};
  const coach = assessGoal(profile.age, profile.dailyGoal);
  const today = stats?.today ?? 0;
  const goal = stats?.dailyGoal ?? profile.dailyGoal ?? 0;
  const chartMax = Math.max(1, ...(stats?.last14 || []).map((d) => d.reps));
  const lastSession = sessions?.[0];

  const submitCustom = (event) => {
    event.preventDefault();
    const value = Number(custom);
    if (Number.isFinite(value) && value > 0) {
      onAdd(Math.round(value));
      setCustom('');
    }
  };

  return (
    <>
      <div className="card card-tight" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div className="hero-eyebrow">{greeting()}</div>
          <div style={{ fontWeight: 800, fontSize: 17, marginTop: 3 }}>{user.email.split('@')[0]}</div>
          <div className="tiny">
            {profile.dailyGoal} pompes / jour · {profile.daysPerWeek} j/semaine · {profile.moment === 'matin'
              ? 'le matin'
              : profile.moment === 'midi'
                ? 'le midi'
                : profile.moment === 'soir'
                  ? 'le soir'
                  : 'quand tu peux'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="stat-label">Objectif du jour</div>
          <div style={{ fontWeight: 900, fontSize: 20, color: stats?.goalReachedToday ? 'var(--lime)' : 'var(--text)' }}>
            {stats?.goalReachedToday ? 'ATTEINT ✅' : `${fmt(stats?.remainingToday ?? goal)} restantes`}
          </div>
        </div>
      </div>

      <section className="hero">
        <div>
          <div className="hero-eyebrow">Aujourd'hui</div>
          <div className="hero-num">
            {fmt(today)}
            <small>pompes</small>
          </div>
          <div className="hero-meta">
            {today === 0
              ? 'Aucune pompe encore. La première série est la plus importante.'
              : today >= goal && goal > 0
                ? `Objectif de ${fmt(goal)} atteint. Bien joué 🔥`
                : `Plus que ${fmt(Math.max(0, goal - today))} pour valider ta journée.`}
          </div>
          <div className="quick-row">
            {[5, 10, 25].map((n) => (
              <button key={n} type="button" className="quick-btn" onClick={() => onAdd(n)}>
                +{n}
              </button>
            ))}
            <form className="inline-form" onSubmit={submitCustom} style={{ marginLeft: 2 }}>
              <input
                className="input"
                style={{ width: 92, padding: '9px 11px' }}
                type="number"
                min={1}
                max={2000}
                placeholder="autre"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
              />
              <button type="submit" className="quick-btn">
                OK
              </button>
            </form>
          </div>
        </div>
        <Ring progress={stats?.goalProgress ?? 0} today={today} goal={goal} />
      </section>

      <button type="button" className="cta-camera" onClick={onStartCamera}>
        <span className="cta-icon">⦿</span>
        <span style={{ flex: 1 }}>
          <span className="cta-title">Séance caméra — l'IA compte pour toi</span>
          <span className="tiny" style={{ display: 'block', marginTop: 3 }}>
            Place ton téléphone au sol, fais tes pompes, le compteur s'incrémente à chaque remontée.
          </span>
        </span>
        <span style={{ fontSize: 22 }}>→</span>
      </button>

      <section>
        <div className="section-title">Volume</div>
        <div className="stat-grid">
          <Stat label="7 derniers jours" value={fmt(stats?.week)} sub="pompes" />
          <Stat label="Ce mois" value={fmt(stats?.month)} sub="pompes" />
          <Stat label="Cette année" value={fmt(stats?.year)} sub="pompes" />
          <Stat label="Total" value={fmt(stats?.total)} sub={`${stats?.activeDays ?? 0} jours actifs`} />
        </div>
      </section>

      <section>
        <div className="section-title">Moyennes</div>
        <div className="avg-grid">
          <div className="avg-card">
            <div className="stat-label">Par jour</div>
            <div className="avg-value">{fmt(stats?.averages?.day)}</div>
            <div className="stat-sub">depuis le début</div>
          </div>
          <div className="avg-card">
            <div className="stat-label">Par semaine</div>
            <div className="avg-value">{fmt(stats?.averages?.week)}</div>
            <div className="stat-sub">pompes / semaine</div>
          </div>
          <div className="avg-card">
            <div className="stat-label">Par mois</div>
            <div className="avg-value">{fmt(stats?.averages?.month)}</div>
            <div className="stat-sub">pompes / mois</div>
          </div>
          <div className="avg-card">
            <div className="stat-label">Par an</div>
            <div className="avg-value">{fmt(stats?.averages?.year)}</div>
            <div className="stat-sub">projection annuelle</div>
          </div>
        </div>
      </section>

      <section className="streak-card">
        <div className="stat-label">Ta série</div>
        <div className="streak-big">
          🔥 {stats?.streak ?? 0} {plural(stats?.streak ?? 0, 'jour', 'jours')}
        </div>
        <div className="tiny" style={{ color: '#f5e2c8' }}>
          {stats?.firstDate
            ? `Tu enregistres des pompes depuis ${daysSince(stats.firstDate) + 1} jours (depuis le ${fmtLongDate(
                stats.firstDate
              )}).`
            : 'Enregistre ta première séance pour démarrer ta série.'}
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <span className="tiny" style={{ color: '#f5e2c8' }}>
            Record : {stats?.bestStreak ?? 0} j · Objectif atteint {stats?.goalDays ?? 0} fois
          </span>
          <span className="tiny" style={{ color: '#f5e2c8' }}>
            Moy. / séance : {fmt(stats?.averages?.session)}
          </span>
        </div>
      </section>

      <section className="card">
        <div className="section-title">14 derniers jours</div>
        <div className="chart">
          <div className="chart-bars">
            {(stats?.last14 || []).map((day, index) => {
              const height = day.reps > 0 ? Math.max(4, (day.reps / chartMax) * 100) : 2;
              const isToday = index === (stats?.last14?.length ?? 1) - 1;
              return (
                <div
                  key={day.date}
                  className="bar"
                  title={`${fmtDate(day.date)} : ${day.reps} pompes`}
                >
                  <div
                    className={`bar-fill ${day.reps === 0 ? 'zero' : ''} ${isToday ? 'today' : ''}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="chart-labels">
            {(stats?.last14 || []).map((day) => (
              <span key={day.date}>{fmtDate(day.date).replace(' ', '\u00a0')}</span>
            ))}
          </div>
        </div>
        <div className="tiny" style={{ marginTop: 10 }}>
          Meilleure journée : {stats?.bestDay?.reps ? `${fmt(stats.bestDay.reps)} pompes le ${fmtDate(stats.bestDay.date)}` : '—'}
        </div>
      </section>

      <section className={`warn ${coach.level === 'ok' ? 'warn-ok' : coach.level === 'high' ? 'warn-high' : 'warn-extreme'}`}>
        <div className="warn-title">
          {coach.level === 'ok' ? '✅ ' : coach.level === 'high' ? '⚠️ ' : '🛑 '}
          {coach.title} · {profile.age} ans
        </div>
        <p className="warn-text">{coach.message}</p>
        <ul className="warn-list">
          {coach.advice.slice(0, 2).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="tiny">
          Pourquoi tu fais ça : {reasonLabels(profile.reasons).join(' · ') || '—'}
        </div>
      </section>

      <section className="card">
        <div className="row">
          <div className="section-title" style={{ margin: 0 }}>
            Dernières séances
          </div>
          <span className="tiny">{sessions?.length ?? 0} enregistrées</span>
        </div>
        <div className="sessions" style={{ marginTop: 12 }}>
          {(sessions || []).slice(0, 8).map((session) => (
            <div className="session-row" key={session.id}>
              <div>
                <strong>{fmt(session.reps)} pompes</strong>
                <div className="tiny">{fmtDate(session.date)}</div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <span className={`pill ${session.source}`}>
                  {session.source === 'camera' ? 'caméra' : 'manuel'}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onDelete(session.id)}
                  aria-label="Supprimer la séance"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
          {(!sessions || sessions.length === 0) && (
            <div className="empty">
              {lastSession ? 'Aucune séance' : 'Rien encore ici. Lance une séance caméra ou ajoute tes pompes à la main.'}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
