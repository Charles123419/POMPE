import { useState } from 'react';
import { api, errorMessage } from '../lib/api.js';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res =
        mode === 'register' ? await api.register(email, password) : await api.login(email, password);
      onAuthenticated(res.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-inner">
        <div>
          <div className="brand" style={{ marginBottom: 22 }}>
            <div className="brand-mark">P</div>
            <div>
              <div className="brand-name">POMPE</div>
              <div className="brand-sub">compte. progresse. répète.</div>
            </div>
          </div>
          <h1 className="hero-title">
            TES POMPES,
            <br />
            COMPTÉES
            <br />
            PAR LA CAMÉRA.
          </h1>
          <p className="hero-sub">
            Tu te places devant ton téléphone, l'IA repère tes coudes et compte chaque pompe. À la
            fin de la série, ton score s'affiche et ton tableau de bord se met à jour.
          </p>
          <div className="hero-tags">
            <span className="tag">🤖 Détection de pose en direct</span>
            <span className="tag">🔥 Série de jours</span>
            <span className="tag">📈 Moyennes jour / semaine / mois / an</span>
            <span className="tag">🛡️ Conseils selon ton âge</span>
          </div>
        </div>

        <form className="card auth-card" onSubmit={submit}>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Créer un compte
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Se connecter
            </button>
          </div>

          {error && <div className="error">{error}</div>}

          <label className="field">
            <span className="field-label">Email</span>
            <input
              className="input"
              type="email"
              autoComplete="email"
              required
              placeholder="toi@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">Mot de passe</span>
            <input
              className="input"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={8}
              placeholder="8 caractères minimum"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'Un instant…' : mode === 'register' ? 'Créer mon compte' : 'Entrer'}
          </button>

          <p className="tiny" style={{ marginTop: 14 }}>
            {mode === 'register'
              ? 'Après l\'inscription, un questionnaire de 8 questions permet de régler ton objectif et de te donner des conseils adaptés à ton âge.'
              : 'Content de te revoir. Tes pompes et ta série t\'attendent.'}
          </p>
        </form>
      </div>
    </div>
  );
}
