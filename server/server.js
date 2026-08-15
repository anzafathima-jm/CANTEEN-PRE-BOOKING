const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { enhanceResponse, readJsonBody, matchRoute } = require('./http-helpers');

const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PORT = process.env.PORT || 3000;

const routes = [
  { method: 'POST', path: '/api/auth/signup', handler: (req, res, body) => authRoutes.signup(req, res, body) },
  { method: 'POST', path: '/api/auth/login', handler: (req, res, body) => authRoutes.login(req, res, body) },
  { method: 'POST', path: '/api/auth/logout', handler: (req, res) => authRoutes.logout(req, res) },
  { method: 'GET', path: '/api/auth/me', handler: (req, res) => authRoutes.me(req, res) },

  { method: 'GET', path: '/api/menu', handler: (req, res) => menuRoutes.listMenu(req, res) },
  { method: 'POST', path: '/api/menu', handler: (req, res, body) => menuRoutes.createItem(req, res, body) },
  { method: 'PUT', path: '/api/menu/:id', handler: (req, res, body, params) => menuRoutes.updateItem(req, res, body, params) },
  { method: 'DELETE', path: '/api/menu/:id', handler: (req, res, body, params) => menuRoutes.deleteItem(req, res, body, params) },

  { method: 'POST', path: '/api/orders', handler: (req, res, body) => orderRoutes.placeOrder(req, res, body) },
  { method: 'GET', path: '/api/orders/mine', handler: (req, res) => orderRoutes.myOrders(req, res) },
  { method: 'GET', path: '/api/orders', handler: (req, res, body, params, query) => orderRoutes.listAllOrders(req, res, body, params, query) },
  { method: 'GET', path: '/api/orders/:id', handler: (req, res, body, params) => orderRoutes.getOrder(req, res, body, params) },
  { method: 'PATCH', path: '/api/orders/:id/status', handler: (req, res, body, params) => orderRoutes.updateOrderStatus(req, res, body, params) },

  { method: 'GET', path: '/api/admin/users', handler: (req, res) => adminRoutes.listUsers(req, res) },
  { method: 'GET', path: '/api/admin/stats', handler: (req, res) => adminRoutes.stats(req, res) },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(PUBLIC_DIR, filePath);

  // prevent path traversal
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.status(403).end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA-ish fallback for role pages without extension
      res.status(404).end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.status(200).end(data);
  });
}

const server = http.createServer(async (req, res) => {
  enhanceResponse(res);
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());

  if (pathname.startsWith('/api/')) {
    const match = matchRoute(routes, req.method, pathname);
    if (!match) {
      return res.status(404).json({ error: 'Not found' });
    }
    try {
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readJsonBody(req) : {};
      await match.handler(req, res, body, match.params, query);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: e.message || 'Server error' });
    }
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Canteen Pre-Booking server running at http://localhost:${PORT}`);
});
