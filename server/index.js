import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  initDb,
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  addSession,
  removeSession,
  publicUser
} from './db.js';
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  userIdFromRequest
} from './auth.js';
import { computeStats, isValidDateKey, toDateKey } from './stats.js';
import { assessGoal, recommendedDailyMax, REASONS, EXPERIENCE_LEVELS, MOMENTS, INJURIES } from '../shared/coach.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3000;

initDb();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));

// --- limiteur simple en mémoire (anti brute-force sur l'authentification) ---
const attempts = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + windowMs;
  }
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count <= max;
}

// --- helpers ---
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function requireAuth(req, res, next) {
  const userId = userIdFromRequest(req);
  const user = userId ? findUserById(userId) : null;
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  req.user = user;
  next();
}

function clampInt(value, min, max) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return n;
}

const allowed = (list) => new Set(list.map((i) => i.value));

function validateProfile(body) {
  const errors = [];
  const age = clampInt(body.age, 8, 99);
  if (age === null) errors.push('age');

  const maxPushups = clampInt(body.maxPushups, 0, 500);
  if (maxPushups === null) errors.push('maxPushups');

  const dailyGoal = clampInt(body.dailyGoal, 1, 1000);
  if (dailyGoal === null) errors.push('dailyGoal');

  const reasons = Array.isArray(body.reasons) ? body.reasons.filter((r) => allowed(REASONS).has(r)) : [];
  if (reasons.length === 0) errors.push('reasons');

  const daysPerWeek = clampInt(body.daysPerWeek, 1, 7);
  if (daysPerWeek === null) errors.push('daysPerWeek');

  const experience = allowed(EXPERIENCE_LEVELS).has(body.experience) ? body.experience : null;
  if (!experience) errors.push('experience');

  const moment = allowed(MOMENTS).has(body.moment) ? body.moment : null;
  if (!moment) errors.push('moment');

  const injuries = allowed(INJURIES).has(body.injuries) ? body.injuries : null;
  if (!injuries) errors.push('injuries');

  if (errors.length) return { errors };

  return {
    profile: {
      age,
      maxPushups,
      dailyGoal,
      reasons: [...new Set(reasons)],
      daysPerWeek,
      experience,
      moment,
      injuries,
      injuriesNote: typeof body.injuriesNote === 'string' ? body.injuriesNote.slice(0, 300) : '',
      warningAcknowledged: Boolean(body.warningAcknowledged),
      recommendedMax: recommendedDailyMax(age),
      updatedAt: new Date().toISOString()
    }
  };
}

// --- API ---
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'pompe', time: new Date().toISOString() });
});

app.post('/api/auth/register', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!rateLimit(`reg:${ip}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'too_many_requests' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!emailRe.test(email)) return res.status(400).json({ error: 'invalid_email' });
  if (password.length < 8) return res.status(400).json({ error: 'weak_password' });
  if (findUserByEmail(email)) return res.status(409).json({ error: 'email_taken' });

  const { salt, passwordHash } = hashPassword(password);
  const user = createUser({ email, salt, passwordHash });
  setSessionCookie(res, user.id);
  res.status(201).json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!rateLimit(`login:${ip}`, 30, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'too_many_requests' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = findUserByEmail(email);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  setSessionCookie(res, user.id);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const { profile, errors } = validateProfile(req.body || {});
  if (errors) return res.status(400).json({ error: 'invalid_profile', fields: errors });

  const coach = assessGoal(profile.age, profile.dailyGoal);
  if (coach.level !== 'ok' && !profile.warningAcknowledged) {
    return res.status(400).json({
      error: 'warning_not_acknowledged',
      coach,
      fields: ['warningAcknowledged']
    });
  }
  const user = updateUser(req.user.id, { profile: { ...profile, coachLevel: coach.level } });
  res.json({ user: publicUser(user), coach });
});

app.get('/api/stats', requireAuth, (req, res) => {
  const today = isValidDateKey(req.query.today) ? req.query.today : toDateKey(new Date());
  res.json({ stats: computeStats(req.user.sessions, today, req.user.profile || {}) });
});

app.get('/api/sessions', requireAuth, (req, res) => {
  const sessions = [...req.user.sessions]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 60);
  res.json({ sessions });
});

app.post('/api/sessions', requireAuth, (req, res) => {
  const reps = clampInt(req.body?.reps, 1, 2000);
  if (reps === null) return res.status(400).json({ error: 'invalid_reps' });
  const date = isValidDateKey(req.body?.date) ? req.body.date : toDateKey(new Date());
  const source = req.body?.source === 'camera' ? 'camera' : 'manual';

  const session = {
    id: crypto.randomUUID(),
    date,
    reps,
    source,
    createdAt: new Date().toISOString()
  };
  addSession(req.user.id, session);
  const fresh = findUserById(req.user.id);
  // "Aujourd'hui" reste le jour courant (ou la date du client), jamais la date antidatée de la séance.
  const today = isValidDateKey(req.query.today)
    ? req.query.today
    : isValidDateKey(req.body?.today)
      ? req.body.today
      : toDateKey(new Date());
  res.status(201).json({
    session,
    stats: computeStats(fresh.sessions, today, fresh.profile || {})
  });
});

app.delete('/api/sessions/:id', requireAuth, (req, res) => {
  const removed = removeSession(req.user.id, req.params.id);
  if (!removed) return res.status(404).json({ error: 'not_found' });
  const fresh = findUserById(req.user.id);
  const today = isValidDateKey(req.query.today) ? req.query.today : toDateKey(new Date());
  res.json({ ok: true, stats: computeStats(fresh.sessions, today, fresh.profile || {}) });
});

// --- ressources du modèle de vision ---
const wasmDir = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
if (fs.existsSync(wasmDir)) {
  app.use('/wasm', express.static(wasmDir, { maxAge: '365d', immutable: true }));
}
app.use('/models', express.static(path.join(__dirname, 'assets'), { maxAge: '365d', immutable: true }));

// --- client statique ---
app.use(express.static(DIST, { index: false, maxAge: '1h' }));
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'not_found' });
  const indexFile = path.join(DIST, 'index.html');
  if (!fs.existsSync(indexFile)) return res.status(503).send('Client non compilé. Lancez npm run build.');
  res.sendFile(indexFile);
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'server_error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`POMPE server listening on http://0.0.0.0:${PORT}`);
});
