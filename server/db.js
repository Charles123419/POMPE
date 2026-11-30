import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let state = { users: [], secret: crypto.randomBytes(32).toString('hex') };

function persist() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

export function initDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      state = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        secret: parsed.secret || state.secret
      };
    } catch {
      state = { users: [], secret: crypto.randomBytes(32).toString('hex') };
    }
  }
  persist();
  return state;
}

export function getSecret() {
  return process.env.SESSION_SECRET || state.secret;
}

export function findUserByEmail(email) {
  const needle = String(email || '').trim().toLowerCase();
  return state.users.find((u) => u.email === needle) || null;
}

export function findUserById(id) {
  return state.users.find((u) => u.id === id) || null;
}

export function createUser({ email, salt, passwordHash }) {
  const user = {
    id: crypto.randomUUID(),
    email: String(email).trim().toLowerCase(),
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
    profile: null,
    sessions: []
  };
  state.users.push(user);
  persist();
  return user;
}

export function updateUser(id, patch) {
  const user = findUserById(id);
  if (!user) return null;
  Object.assign(user, patch);
  persist();
  return user;
}

export function addSession(userId, session) {
  const user = findUserById(userId);
  if (!user) return null;
  user.sessions.push(session);
  persist();
  return session;
}

export function removeSession(userId, sessionId) {
  const user = findUserById(userId);
  if (!user) return null;
  const before = user.sessions.length;
  user.sessions = user.sessions.filter((s) => s.id !== sessionId);
  persist();
  return before !== user.sessions.length;
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    profile: user.profile
  };
}
