import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4300 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pompe-test-'));

const server = spawn(process.execPath, ['server/index.js'], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, SESSION_SECRET: 'test-secret' },
  stdio: ['ignore', 'pipe', 'pipe']
});

let serverLog = '';
server.stdout.on('data', (d) => {
  serverLog += d.toString();
});
server.stderr.on('data', (d) => {
  serverLog += d.toString();
});

let cookie = '';

async function call(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(options.headers || {})
    }
  });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) cookie = setCookies[0].split(';')[0];
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

function dateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Serveur non démarré. Logs:\n${serverLog}`);
}

const checks = [];
function check(name, fn) {
  checks.push({ name, fn });
}

const EMAIL = `test${Date.now()}@pompe.app`;

check('health', async () => {
  const { status, body } = await call('/api/health');
  assert.equal(status, 200);
  assert.equal(body.ok, true);
});

check('me sans session => 401', async () => {
  const { status } = await call('/api/me');
  assert.equal(status, 401);
});

check('inscription: mot de passe trop court => 400', async () => {
  const { status, body } = await call('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: 'court@pompe.app', password: '123' })
  });
  assert.equal(status, 400);
  assert.equal(body.error, 'weak_password');
});

check('inscription valide => 201 + session', async () => {
  const { status, body } = await call('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'motdepasse123' })
  });
  assert.equal(status, 201);
  assert.equal(body.user.email, EMAIL);
  assert.equal(body.user.profile, null);
});

check('email déjà pris => 409', async () => {
  const { status, body } = await call('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'motdepasse123' })
  });
  assert.equal(status, 409);
  assert.equal(body.error, 'email_taken');
});

check('profil: 12 ans / 300 par jour sans confirmation => 400 + avertissement croissance', async () => {
  const { status, body } = await call('/api/profile', {
    method: 'PUT',
    body: JSON.stringify({
      age: 12,
      maxPushups: 8,
      dailyGoal: 300,
      reasons: ['defi'],
      daysPerWeek: 6,
      experience: 'debutant',
      moment: 'soir',
      injuries: 'aucune',
      warningAcknowledged: false
    })
  });
  assert.equal(status, 400);
  assert.equal(body.error, 'warning_not_acknowledged');
  assert.equal(body.coach.level, 'extreme');
  assert.match(body.coach.message, /croissance/i);
});

check('profil: confirmation => 200 et recommandation enregistrée', async () => {
  const { status, body } = await call('/api/profile', {
    method: 'PUT',
    body: JSON.stringify({
      age: 12,
      maxPushups: 8,
      dailyGoal: 300,
      reasons: ['defi', 'muscle'],
      daysPerWeek: 6,
      experience: 'debutant',
      moment: 'soir',
      injuries: 'aucune',
      warningAcknowledged: true
    })
  });
  assert.equal(status, 200);
  assert.equal(body.user.profile.age, 12);
  assert.equal(body.user.profile.dailyGoal, 300);
  assert.equal(body.user.profile.recommendedMax, 40);
  assert.equal(body.coach.level, 'extreme');
});

check('séances: ajout aujourd\'hui et hier', async () => {
  const first = await call('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ reps: 25, date: dateKey(0), source: 'camera' })
  });
  assert.equal(first.status, 201);
  assert.equal(first.body.stats.today, 25);

  const second = await call('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ reps: 10, date: dateKey(0), source: 'manual' })
  });
  assert.equal(second.status, 201);

  const third = await call('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ reps: 5, date: dateKey(-1), source: 'manual' })
  });
  assert.equal(third.status, 201);
  assert.equal(third.body.stats.total, 40);
  assert.equal(third.body.stats.streak, 2);
});

check('séance invalide => 400', async () => {
  const { status, body } = await call('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ reps: 0, date: dateKey(0) })
  });
  assert.equal(status, 400);
  assert.equal(body.error, 'invalid_reps');
});

check('stats: agrégats jour / semaine / mois / année', async () => {
  const { status, body } = await call(`/api/stats?today=${dateKey(0)}`);
  assert.equal(status, 200);
  const s = body.stats;
  assert.equal(s.today, 35);
  assert.equal(s.week, 40);
  assert.equal(s.month >= 40, true);
  assert.equal(s.year, 40);
  assert.equal(s.total, 40);
  assert.equal(s.streak, 2);
  assert.equal(s.activeDays, 2);
  assert.equal(s.averages.day, 20);
  assert.equal(s.last14.length, 14);
  assert.equal(s.last14[13].reps, 35);
});

check('sessions: liste', async () => {
  const { status, body } = await call('/api/sessions');
  assert.equal(status, 200);
  assert.equal(body.sessions.length, 3);
});

check('suppression d\'une séance', async () => {
  const list = await call('/api/sessions');
  const manual = list.body.sessions.find((s) => s.reps === 10);
  const { status, body } = await call(`/api/sessions/${manual.id}?today=${dateKey(0)}`, {
    method: 'DELETE'
  });
  assert.equal(status, 200);
  assert.equal(body.stats.today, 25);
  assert.equal(body.stats.total, 30);
});

check('déconnexion => /api/me 401', async () => {
  const out = await call('/api/auth/logout', { method: 'POST' });
  assert.equal(out.status, 200);
  const me = await call('/api/me');
  assert.equal(me.status, 401);
});

check('connexion: mauvais mot de passe => 401', async () => {
  const { status } = await call('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'mauvais-mot-de-passe' })
  });
  assert.equal(status, 401);
});

check('connexion: succès => profil conservé', async () => {
  const { status, body } = await call('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'motdepasse123' })
  });
  assert.equal(status, 200);
  assert.equal(body.user.profile.dailyGoal, 300);
});

check('données persistées sur disque', async () => {
  const raw = fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8');
  const db = JSON.parse(raw);
  assert.equal(db.users.length, 1);
  assert.equal(db.users[0].sessions.length, 2);
  assert.equal(typeof db.users[0].passwordHash, 'string');
  assert.equal(db.users[0].password, undefined);
});

async function main() {
  try {
    await waitForServer();
    let failed = 0;
    for (const { name, fn } of checks) {
      try {
        await fn();
        console.log(`  ✓ ${name}`);
      } catch (err) {
        failed += 1;
        console.error(`  ✗ ${name}\n    ${err.message}`);
      }
    }
    console.log(`\n${checks.length - failed}/${checks.length} vérifications API réussies`);
    if (failed) process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

main();
