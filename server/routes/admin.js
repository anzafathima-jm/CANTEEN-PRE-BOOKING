const db = require('../db');
const { requireAuth } = require('../auth');
const { publicUser } = require('./auth');

async function listUsers(req, res) {
  const user = requireAuth(req, res, ['admin']);
  if (!user) return;
  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  res.status(200).json({ users: users.map(publicUser) });
}

async function stats(req, res) {
  const user = requireAuth(req, res, ['admin']);
  if (!user) return;
  const totalOrders = db.prepare('SELECT COUNT(*) c FROM orders').get().c;
  const totalStudents = db.prepare("SELECT COUNT(*) c FROM users WHERE role = 'student'").get().c;
  const totalRevenue = db.prepare(
    "SELECT COALESCE(SUM(total),0) s FROM orders WHERE status = 'COLLECTED'"
  ).get().s;
  const byStatus = db.prepare('SELECT status, COUNT(*) c FROM orders GROUP BY status').all();
  const totalMenuItems = db.prepare('SELECT COUNT(*) c FROM menu_items').get().c;
  res.status(200).json({
    totalOrders,
    totalStudents,
    totalRevenue,
    totalMenuItems,
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.c])),
  });
}

module.exports = { listUsers, stats };
