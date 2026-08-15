const db = require('./db');
const { hashPassword } = require('./auth');

function seedUser(name, email, password, role, collegeId) {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return;
  const { hash, salt } = hashPassword(password);
  db.prepare(
    `INSERT INTO users (name, college_id, email, password_hash, salt, role) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(name, collegeId, email, hash, salt, role);
  console.log(`Seeded ${role}: ${email} / ${password}`);
}

function seedMenuItem(name, description, price, category, imageKey, stock) {
  const existing = db.prepare('SELECT id FROM menu_items WHERE name = ?').get(name);
  if (existing) return;
  db.prepare(
    `INSERT INTO menu_items (name, description, price, category, image_key, stock) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(name, description, price, category, imageKey, stock);
}

seedUser('Canteen Staff', 'staff@canteen.edu', 'staff123', 'staff', null);
seedUser('Admin', 'admin@canteen.edu', 'admin123', 'admin', null);
seedUser('Demo Student', 'student@canteen.edu', 'student123', 'student', 'CSE202301');

seedMenuItem('Masala Dosa', 'Crispy rice crepe with spiced potato filling, served with sambar & chutney', 45, 'Breakfast', 'dosa', 30);
seedMenuItem('Veg Cutlet Burger', 'Grilled bun with a crisp vegetable patty, lettuce and mayo', 55, 'Snacks', 'burger', 25);
seedMenuItem('Filter Coffee', 'South Indian style hot filter coffee', 15, 'Beverages', 'coffee', 60);
seedMenuItem('Fresh Fruit Juice', 'Seasonal fruit juice, no added sugar', 30, 'Beverages', 'juice', 40);
seedMenuItem('Veg Thali', 'Rice, dal, two curries, roti and pickle', 70, 'Lunch', 'dosa', 20);
seedMenuItem('Samosa (2 pcs)', 'Crispy fried pastry with spiced potato filling', 20, 'Snacks', 'burger', 50);
seedMenuItem('Cold Coffee', 'Chilled blended coffee with ice cream', 40, 'Beverages', 'coffee', 25);
seedMenuItem('Paneer Roll', 'Whole wheat wrap with spiced paneer and veggies', 60, 'Lunch', 'burger', 20);

console.log('Seed complete.');
