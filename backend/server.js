import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || 'z9labs-dev-secret-change-in-prod';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@z9labs.net').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@12345';
const COOKIE_NAME = 'z9_admin_token';

const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'z9labs.db');

const db = new DatabaseSync(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS consultations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    topic TEXT NOT NULL,
    slot TEXT NOT NULL,
    message TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

const app = express();

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

function signAdminToken() {
  return jwt.sign({ role: 'admin', email: ADMIN_EMAIL }, JWT_SECRET, {
    expiresIn: '12h',
  });
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
}

function requireAdmin(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'z9-labs-backend' });
});

// Public consultation booking endpoint
app.post('/api/consultations', (req, res) => {
  const { name, email, phone, topic, slot, message = '' } = req.body || {};

  if (!name?.trim() || !email?.trim() || !phone?.trim() || !topic?.trim() || !slot?.trim()) {
    return res.status(400).json({ error: 'Name, email, phone, topic, and slot are required.' });
  }

  const stmt = db.prepare(`
    INSERT INTO consultations (name, email, phone, topic, slot, message, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `);
  const info = stmt.run(
    name.trim(),
    email.trim(),
    phone.trim(),
    topic.trim(),
    slot.trim(),
    String(message).trim()
  );

  const created = db
    .prepare('SELECT * FROM consultations WHERE id = ?')
    .get(info.lastInsertRowid);

  return res.status(201).json({ consultation: created });
});

// Admin auth routes
app.post('/api/admin/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!timingSafeEqualStr(email, ADMIN_EMAIL) || !timingSafeEqualStr(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  const token = signAdminToken();
  setAuthCookie(res, token);
  return res.json({ authenticated: true, email: ADMIN_EMAIL });
});

app.get('/api/admin/session', requireAdmin, (req, res) => {
  return res.json({ authenticated: true, email: req.admin.email });
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  return res.json({ authenticated: false });
});

// Admin consultation management routes
app.get('/api/admin/consultations', requireAdmin, (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM consultations ORDER BY datetime(created_at) DESC, id DESC')
    .all();
  return res.json({ consultations: rows });
});

app.patch('/api/admin/consultations/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').toLowerCase();

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid consultation ID.' });
  }
  if (!['pending', 'accepted', 'declined'].includes(status)) {
    return res.status(400).json({ error: 'Status must be pending, accepted, or declined.' });
  }

  const existing = db.prepare('SELECT * FROM consultations WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Consultation not found.' });
  }

  db.prepare(`
    UPDATE consultations
    SET status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, id);

  const updated = db.prepare('SELECT * FROM consultations WHERE id = ?').get(id);
  return res.json({ consultation: updated });
});

app.listen(PORT, () => {
  console.log(`Z9 Labs backend running on http://localhost:${PORT}`);
  console.log(`SQLite database: ${dbPath}`);
});