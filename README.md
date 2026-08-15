# Canteen Pre-Booking System

A real, working full-stack rebuild of the original prototype: students pre-book food from
the college canteen, staff manage incoming orders live, and everything is backed by an
actual database — not mock data.

## Stack (intentionally zero external dependencies)

- **Backend:** Node.js built-in `http` module + `node:sqlite` (built into Node 22.5+).
  No `npm install` required — nothing to fetch, nothing to break.
- **Database:** SQLite file at `data/canteen.db`, created automatically on first run.
- **Frontend:** Plain HTML/CSS/JS (fetch-based), no build step.
- **Auth:** Real signup/login with salted+hashed passwords (`scrypt`) and server-side
  session tokens — not fake `alert()` logins.

## Running it

```bash
node server/seed.js   # creates demo accounts + starter menu (safe to re-run)
node server/server.js # starts the app at http://localhost:3000
```

Requires **Node.js 22.5+** (for `node:sqlite`). No other setup.

### Demo accounts (created by the seed script)

| Role    | Email                | Password   |
|---------|-----------------------|------------|
| Student | student@canteen.edu   | student123 |
| Staff   | staff@canteen.edu     | staff123   |
| Admin   | admin@canteen.edu     | admin123   |

## What's real here

- Placing an order writes rows to `orders` and `order_items` in SQLite and generates a
  real, sequential order number (`C-YYYYMMDD-###`).
- Staff status changes (`PLACED → ACCEPTED → PREPARING → READY → COLLECTED`, or
  `REJECTED`/`CANCELLED`) are persisted and enforced server-side — the API rejects
  invalid transitions (e.g. jumping straight from `PLACED` to `READY`).
- The student's "Track order" tab polls the API and reflects the actual status staff set.
- Menu availability, price, and stock changes made by staff are immediately reflected
  for students; stock is decremented on order and restored on rejection/cancellation.
- Every non-GET endpoint checks a real session token and role — a student token gets a
  403 from staff/admin endpoints, not just a hidden button.

## Project structure

```
server/
  server.js       # HTTP server, static file serving, routing
  db.js           # SQLite schema
  auth.js         # password hashing, sessions, requireAuth()
  seed.js         # demo accounts + starter menu
  routes/
    auth.js       # signup / login / logout / me
    menu.js       # browse + manage menu items
    orders.js     # place orders, track, staff status transitions
    admin.js      # user list, basic stats
public/
  index.html, login.html, signup.html
  student.html + js/student.js   # menu, cart, checkout, tracking, history, profile
  staff.html   + js/staff.js     # order queue board, menu management
  admin.html   + js/admin.js     # stats, user list
  css/style.css                  # shared design system
  icons/                         # food icons (reused from the original repo)
```

## Data model

- **users** — name, college ID, email, phone, password hash/salt, role (student/staff/admin)
- **sessions** — auth tokens
- **menu_items** — name, description, price, category, availability, stock
- **orders** — order number, student, status, total, pickup note, timestamps
- **order_items** — snapshot of item name/price at order time (so later menu edits don't
  rewrite history)

## Known scope limits (honest notes, not hidden)

This is a working core system, not a finished commercial product. If you take it further,
worth adding:
- Password reset / email verification
- Pagination on order/user lists once volumes grow
- WebSockets/SSE instead of polling for instant status updates
- Image uploads for menu items (currently a small fixed icon set)
- Automated tests

## Rebuild notes: what changed from the original prototype

The original repo (`index.html`, `login.html`, `signup.html`, `script.js`, `style.css`)
was a static, disconnected frontend skeleton:
- Login/signup forms only ran `alert()` on submit — no backend, no accounts, no persistence.
- There was no menu, cart, ordering, order numbers, staff dashboard, or admin panel at all.
- The visual direction was neon/cyberpunk (Orbitron font, cyan/pink glow gradients), which
  the brief explicitly asked to move away from.

What was kept: the four hand-drawn food icon SVGs (burger, coffee, dosa, juice) and the
core product idea (pre-book from canteen → pickup, not delivery). Everything else —
auth, data model, API, all screens, and the visual design — was rebuilt from scratch
because there was no functional backend or working UI to preserve.
