const db = require('../db');
const { requireAuth } = require('../auth');

function serializeItem(i) {
  return {
    id: i.id,
    name: i.name,
    description: i.description,
    price: i.price,
    category: i.category,
    imageKey: i.image_key,
    isAvailable: !!i.is_available,
    stock: i.stock,
  };
}

async function listMenu(req, res) {
  const items = db.prepare('SELECT * FROM menu_items ORDER BY category, name').all();
  res.status(200).json({ items: items.map(serializeItem) });
}

async function createItem(req, res, body) {
  const user = requireAuth(req, res, ['staff', 'admin']);
  if (!user) return;
  const { name, description, price, category, imageKey, stock } = body;
  if (!name || price == null || !category) {
    return res.status(400).json({ error: 'Name, price and category are required' });
  }
  const info = db.prepare(
    `INSERT INTO menu_items (name, description, price, category, image_key, stock) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(name, description || '', Number(price), category, imageKey || null, stock == null ? null : Number(stock));
  const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ item: serializeItem(item) });
}

async function updateItem(req, res, body, params) {
  const user = requireAuth(req, res, ['staff', 'admin']);
  if (!user) return;
  const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(params.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found' });

  const name = body.name ?? item.name;
  const description = body.description ?? item.description;
  const price = body.price != null ? Number(body.price) : item.price;
  const category = body.category ?? item.category;
  const isAvailable = body.isAvailable != null ? (body.isAvailable ? 1 : 0) : item.is_available;
  const stock = body.stock !== undefined ? (body.stock == null ? null : Number(body.stock)) : item.stock;

  db.prepare(
    `UPDATE menu_items SET name=?, description=?, price=?, category=?, is_available=?, stock=? WHERE id=?`
  ).run(name, description, price, category, isAvailable, stock, params.id);

  const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(params.id);
  res.status(200).json({ item: serializeItem(updated) });
}

async function deleteItem(req, res, body, params) {
  const user = requireAuth(req, res, ['admin']);
  if (!user) return;
  db.prepare('DELETE FROM menu_items WHERE id = ?').run(params.id);
  res.status(200).json({ ok: true });
}

module.exports = { listMenu, createItem, updateItem, deleteItem, serializeItem };
