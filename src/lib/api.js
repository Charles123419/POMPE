const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: { ...JSON_HEADERS, ...(options.headers || {}) }
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const error = new Error(data?.error || `http_${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  me: () => request('/api/me'),
  register: (email, password) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  saveProfile: (profile) => request('/api/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  stats: (today) => request(`/api/stats?today=${encodeURIComponent(today)}`),
  sessions: () => request('/api/sessions'),
  addSession: (reps, source, date) =>
    request('/api/sessions', { method: 'POST', body: JSON.stringify({ reps, source, date }) }),
  deleteSession: (id, today) =>
    request(`/api/sessions/${encodeURIComponent(id)}?today=${encodeURIComponent(today)}`, {
      method: 'DELETE'
    })
};

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ERRORS = {
  invalid_email: 'Cet email ne semble pas valide.',
  weak_password: 'Le mot de passe doit faire au moins 8 caractères.',
  email_taken: 'Un compte existe déjà avec cet email.',
  invalid_credentials: 'Email ou mot de passe incorrect.',
  too_many_requests: 'Trop de tentatives, réessaie dans quelques minutes.',
  invalid_profile: 'Il manque une réponse dans le formulaire.',
  warning_not_acknowledged: 'Tu dois confirmer avoir lu le conseil avant de continuer.',
  unauthorized: 'Ta session a expiré, reconnecte-toi.',
  invalid_reps: 'Nombre de pompes invalide.',
  server_error: 'Erreur du serveur, réessaie.'
};

export function errorMessage(err) {
  return ERRORS[err?.message] || 'Une erreur est survenue. Réessaie.';
}
