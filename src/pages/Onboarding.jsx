import { useState } from 'react';
import { api, errorMessage } from '../lib/api.js';
import {
  assessGoal,
  REASONS,
  EXPERIENCE_LEVELS,
  MOMENTS,
  INJURIES,
  reasonLabels
} from '../../shared/coach.js';

const TOTAL = 8;

const AGE_CHIPS = [10, 12, 14, 16, 18, 25, 35, 45];
const MAX_CHIPS = [0, 5, 10, 20, 30, 50];
const GOAL_CHIPS = [20, 50, 100, 200, 300];

function WarningCard({ coach, compact = false }) {
  const level = coach.level === 'ok' ? 'warn-ok' : coach.level === 'high' ? 'warn-high' : 'warn-extreme';
  return (
    <div className={`warn ${level}`}>
      <div className="warn-title">
        {coach.level === 'ok' ? '✅ ' : coach.level === 'high' ? '⚠️ ' : '🛑 '}
        {coach.title}
      </div>
      <p className="warn-text">{coach.message}</p>
      {!compact && (
        <ul className="warn-list">
          {coach.advice.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Onboarding({ email, onDone, onLogout }) {
  const [step, setStep] = useState(1);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState({
    age: '',
    maxPushups: '',
    dailyGoal: '',
    reasons: [],
    daysPerWeek: 5,
    experience: '',
    moment: '',
    injuries: '',
    injuriesNote: ''
  });

  const set = (patch) => setAnswers((prev) => ({ ...prev, ...patch }));
  const coach = assessGoal(answers.age, answers.dailyGoal);
  const needsAck = coach.level !== 'ok';

  const canNext = () => {
    switch (step) {
      case 1:
        return Number(answers.age) >= 8 && Number(answers.age) <= 99;
      case 2:
        return answers.maxPushups !== '' && Number(answers.maxPushups) >= 0;
      case 3:
        return Number(answers.dailyGoal) >= 1;
      case 4:
        return answers.reasons.length > 0;
      case 5:
        return answers.daysPerWeek >= 1;
      case 6:
        return Boolean(answers.experience);
      case 7:
        return Boolean(answers.moment);
      case 8:
        return Boolean(answers.injuries);
      default:
        return true;
    }
  };

  const toggleReason = (value) => {
    set({
      reasons: answers.reasons.includes(value)
        ? answers.reasons.filter((r) => r !== value)
        : [...answers.reasons, value]
    });
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.saveProfile({
        age: Number(answers.age),
        maxPushups: Number(answers.maxPushups),
        dailyGoal: Number(answers.dailyGoal),
        reasons: answers.reasons,
        daysPerWeek: Number(answers.daysPerWeek),
        experience: answers.experience,
        moment: answers.moment,
        injuries: answers.injuries,
        injuriesNote: answers.injuriesNote,
        warningAcknowledged: needsAck ? ack : true
      });
      onDone(res.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setError('');
    if (step < TOTAL) setStep(step + 1);
  };
  const back = () => {
    setError('');
    if (step > 1) setStep(step - 1);
  };

  return (
    <div className="onb-wrap">
      <div className="onb-card">
        <div className="onb-progress">
          <div className="brand" style={{ gap: 9 }}>
            <div className="brand-mark" style={{ width: 34, height: 34, fontSize: 16 }}>
              P
            </div>
            <span className="brand-name">POMPE</span>
          </div>
          <div className="onb-track">
            <div className="onb-fill" style={{ width: `${(step / (TOTAL + 1)) * 100}%` }} />
          </div>
          <span className="tiny" style={{ whiteSpace: 'nowrap' }}>
            {step}/{TOTAL}
          </span>
        </div>

        {error && <div className="error">{error}</div>}

        {step === 1 && (
          <div className="stack">
            <h2 className="question">Quel âge as-tu ?</h2>
            <p className="hint">
              L'âge sert à adapter l'objectif : un corps de 12 ans et un corps de 30 ans ne
              récupèrent pas pareil.
            </p>
            <div className="big-number">
              <input
                type="number"
                inputMode="numeric"
                min={8}
                max={99}
                placeholder="16"
                value={answers.age}
                onChange={(e) => set({ age: e.target.value })}
              />
            </div>
            <div className="chips">
              {AGE_CHIPS.map((age) => (
                <button
                  key={age}
                  type="button"
                  className={`chip ${Number(answers.age) === age ? 'active' : ''}`}
                  onClick={() => set({ age: String(age) })}
                >
                  {age} ans
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <h2 className="question">Combien de pompes sais-tu faire d'affilée ?</h2>
            <p className="hint">Ton maximum actuel, sans t'arrêter. Sois honnête, ça sert à doser.</p>
            <div className="big-number">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={500}
                placeholder="10"
                value={answers.maxPushups}
                onChange={(e) => set({ maxPushups: e.target.value })}
              />
            </div>
            <div className="chips">
              {MAX_CHIPS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${Number(answers.maxPushups) === n ? 'active' : ''}`}
                  onClick={() => set({ maxPushups: String(n) })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <h2 className="question">Combien de pompes veux-tu faire par jour ?</h2>
            <p className="hint">Ton objectif quotidien. On te dira franchement si c'est raisonnable.</p>
            <div className="big-number">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                placeholder="50"
                value={answers.dailyGoal}
                onChange={(e) => set({ dailyGoal: e.target.value })}
              />
            </div>
            <div className="chips">
              {GOAL_CHIPS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${Number(answers.dailyGoal) === n ? 'active' : ''}`}
                  onClick={() => set({ dailyGoal: String(n) })}
                >
                  {n}/jour
                </button>
              ))}
            </div>
            {Number(answers.dailyGoal) > 0 && <WarningCard coach={coach} />}
          </div>
        )}

        {step === 4 && (
          <div className="stack">
            <h2 className="question">Pourquoi veux-tu faire des pompes ?</h2>
            <p className="hint">Tu peux choisir plusieurs raisons.</p>
            <div className="chips">
              {REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  className={`chip ${answers.reasons.includes(r.value) ? 'active' : ''}`}
                  onClick={() => toggleReason(r.value)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="stack">
            <h2 className="question">Combien de jours par semaine ?</h2>
            <p className="hint">La régularité bat l'intensité. 4 à 5 jours par semaine suffisent.</p>
            <div className="chips">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${answers.daysPerWeek === n ? 'active' : ''}`}
                  onClick={() => set({ daysPerWeek: n })}
                >
                  {n} j
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="stack">
            <h2 className="question">Depuis combien de temps tu t'entraînes ?</h2>
            <div className="option-list">
              {EXPERIENCE_LEVELS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`option ${answers.experience === opt.value ? 'active' : ''}`}
                  onClick={() => set({ experience: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="stack">
            <h2 className="question">À quel moment de la journée ?</h2>
            <p className="hint">L'app te le rappellera sur ton tableau de bord.</p>
            <div className="option-list">
              {MOMENTS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`option ${answers.moment === opt.value ? 'active' : ''}`}
                  onClick={() => set({ moment: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="stack">
            <h2 className="question">Des douleurs ou blessures à signaler ?</h2>
            <p className="hint">Poignets, épaules, dos : c'est utile pour adapter les conseils.</p>
            <div className="option-list">
              {INJURIES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`option ${answers.injuries === opt.value ? 'active' : ''}`}
                  onClick={() => set({ injuries: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="field" style={{ marginTop: 4 }}>
              <span className="field-label">Précise si besoin (optionnel)</span>
              <input
                className="input"
                maxLength={300}
                placeholder="Ex : douleur au poignet droit depuis 2 semaines"
                value={answers.injuriesNote}
                onChange={(e) => set({ injuriesNote: e.target.value })}
              />
            </label>
          </div>
        )}

        {step === TOTAL + 1 && (
          <div className="stack">
            <h2 className="question">Ton plan est prêt</h2>
            <div className="card card-tight" style={{ background: '#0b1220' }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <span className="stat-label">Objectif</span>
                <strong>{answers.dailyGoal} pompes / jour</strong>
              </div>
              <div className="row" style={{ marginBottom: 8 }}>
                <span className="stat-label">Rythme</span>
                <strong>{answers.daysPerWeek} jours / semaine</strong>
              </div>
              <div className="row" style={{ marginBottom: 8 }}>
                <span className="stat-label">Max actuel</span>
                <strong>{answers.maxPushups} d'affilée</strong>
              </div>
              <div className="row">
                <span className="stat-label">Pourquoi</span>
                <strong style={{ textAlign: 'right' }}>
                  {reasonLabels(answers.reasons).join(' · ') || '—'}
                </strong>
              </div>
            </div>

            <WarningCard coach={coach} />

            {needsAck && (
              <label className="check-row">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                <span>
                  J'ai lu le conseil et je comprends les risques d'un volume trop élevé pour mon âge.
                </span>
              </label>
            )}
          </div>
        )}

        <div className="onb-nav">
          {step > 1 ? (
            <button type="button" className="btn btn-ghost" onClick={back}>
              Retour
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onLogout}>
              Déconnexion
            </button>
          )}
          {step <= TOTAL ? (
            <button type="button" className="btn btn-primary" onClick={next} disabled={!canNext()}>
              Continuer
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={submit}
              disabled={busy || (needsAck && !ack)}
            >
              {busy ? 'Enregistrement…' : 'Entrer dans POMPE'}
            </button>
          )}
        </div>

        <p className="tiny" style={{ textAlign: 'center' }}>
          Compte : {email}
        </p>
      </div>
    </div>
  );
}
