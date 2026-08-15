const db = require('../db');
const { hashPassword, verifyPassword, createSession, requireAuth, destroySession } = require('../auth');

function publicUser(u) {
  return { id: u.id, name: u.name, collegeId: u.college_id, email: u.email, phone: u.phone, role: u.role };
}

async function signup(req, res, body) {
  const { name, collegeId, email, password, phone, role } = body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  const finalRole = role === 'staff' || role === 'admin' ? role : 'student';
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

  const { hash, salt } = hashPassword(password);
  try {
    const info = db.prepare(
      `INSERT INTO users (name, college_id, email, phone, password_hash, salt, role)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(name, collegeId || null, email, phone || null, hash, salt, finalRole);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    const token = createSession(user.id);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (e) {
    res.status(400).json({ error: 'Could not create account (college ID may already be in use)' });
  }
}

async function login(req, res, body) {
  const { email, password } = body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.salt, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = createSession(user.id);
  res.status(200).json({ token, user: publicUser(user) });
}

async function logout(req, res) {
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) destroySession(token);
  res.status(200).json({ ok: true });
}

async function me(req, res) {
  const user = requireAuth(req, res);
  if (!user) return;
  res.status(200).json({ user: publicUser(user) });
}

module.exports = { signup, login, logout, me, publicUser };
