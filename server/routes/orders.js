const db = require('../db');
const { requireAuth } = require('../auth');

const VALID_TRANSITIONS = {
  PLACED: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COLLECTED'],
  COLLECTED: [],
  REJECTED: [],
  CANCELLED: [],
};

function nextOrderNumber() {
  const today = new Date();
  const datePart = today.toISOString().slice(0, 10).replace(/-/g, '');
  const countRow = db.prepare(
    `SELECT COUNT(*) as c FROM orders WHERE order_number LIKE ?`
  ).get(`C-${datePart}-%`);
  const seq = String(countRow.c + 1).padStart(3, '0');
  return `C-${datePart}-${seq}`;
}

function serializeOrder(o, items) {
  return {
    id: o.id,
    orderNumber: o.order_number,
    studentId: o.student_id,
    status: o.status,
    total: o.total,
    pickupNote: o.pickup_note,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: items.map((it) => ({
      id: it.id,
      menuItemId: it.menu_item_id,
      name: it.name_snapshot,
      price: it.price_snapshot,
      quantity: it.quantity,
    })),
  };
}

function getOrderWithItems(orderId) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return null;
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  return serializeOrder(order, items);
}

async function placeOrder(req, res, body) {
  const user = requireAuth(req, res, ['student']);
  if (!user) return;

  const { items, pickupNote } = body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const resolvedItems = [];
  let total = 0;
  for (const cartItem of items) {
    const menuItem = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(cartItem.menuItemId);
    if (!menuItem) return res.status(400).json({ error: `Item ${cartItem.menuItemId} no longer exists` });
    if (!menuItem.is_available) return res.status(400).json({ error: `${menuItem.name} is currently unavailable` });
    const qty = Math.max(1, Number(cartItem.quantity) || 1);
    if (menuItem.stock != null && menuItem.stock < qty) {
      return res.status(400).json({ error: `Not enough stock for ${menuItem.name}` });
    }
    resolvedItems.push({ menuItem, qty });
    total += menuItem.price * qty;
  }

  const orderNumber = nextOrderNumber();
  const info = db.prepare(
    `INSERT INTO orders (order_number, student_id, status, total, pickup_note) VALUES (?, ?, 'PLACED', ?, ?)`
  ).run(orderNumber, user.id, total, pickupNote || null);
  const orderId = info.lastInsertRowid;

  for (const { menuItem, qty } of resolvedItems) {
    db.prepare(
      `INSERT INTO order_items (order_id, menu_item_id, name_snapshot, price_snapshot, quantity) VALUES (?, ?, ?, ?, ?)`
    ).run(orderId, menuItem.id, menuItem.name, menuItem.price, qty);
    if (menuItem.stock != null) {
      db.prepare('UPDATE menu_items SET stock = stock - ? WHERE id = ?').run(qty, menuItem.id);
    }
  }

  res.status(201).json({ order: getOrderWithItems(orderId) });
}

async function myOrders(req, res) {
  const user = requireAuth(req, res, ['student']);
  if (!user) return;
  const orders = db.prepare('SELECT * FROM orders WHERE student_id = ? ORDER BY created_at DESC').all(user.id);
  const full = orders.map((o) => {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id);
    return serializeOrder(o, items);
  });
  res.status(200).json({ orders: full });
}

async function getOrder(req, res, body, params) {
  const user = requireAuth(req, res);
  if (!user) return;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (user.role === 'student' && order.student_id !== user.id) {
    return res.status(403).json({ error: 'Not your order' });
  }
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  res.status(200).json({ order: serializeOrder(order, items) });
}

async function listAllOrders(req, res, body, params, query) {
  const user = requireAuth(req, res, ['staff', 'admin']);
  if (!user) return;
  let orders;
  if (query.status) {
    orders = db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at ASC').all(query.status);
  } else {
    orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
  }
  const full = orders.map((o) => {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id);
    return serializeOrder(o, items);
  });
  res.status(200).json({ orders: full });
}

async function updateOrderStatus(req, res, body, params) {
  const user = requireAuth(req, res, ['staff', 'admin']);
  if (!user) return;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { status: newStatus } = body;
  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(newStatus)) {
    return res.status(400).json({ error: `Cannot move order from ${order.status} to ${newStatus}` });
  }

  db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(newStatus, order.id);

  // Restock if the order is rejected/cancelled before pickup
  if (newStatus === 'REJECTED' || newStatus === 'CANCELLED') {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    for (const it of items) {
      const mi = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(it.menu_item_id);
      if (mi && mi.stock != null) {
        db.prepare('UPDATE menu_items SET stock = stock + ? WHERE id = ?').run(it.quantity, mi.id);
      }
    }
  }

  res.status(200).json({ order: getOrderWithItems(order.id) });
}

module.exports = { placeOrder, myOrders, getOrder, listAllOrders, updateOrderStatus };
