(function () {
  const user = Api.requireRole(['admin']);
  if (!user) return;
  document.getElementById('greeting').textContent = user.name;
  document.getElementById('logoutBtn').addEventListener('click', Api.logout);

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function loadStats() {
    const grid = document.getElementById('statGrid');
    try {
      const s = await Api.get('/api/admin/stats');
      const cards = [
        ['Total orders', s.totalOrders],
        ['Students', s.totalStudents],
        ['Menu items', s.totalMenuItems],
        ['Revenue (collected)', money(s.totalRevenue)],
      ];
      grid.innerHTML = cards.map(([label, value]) => `
        <div class="stat-card"><div class="stat-card__value">${value}</div><div class="stat-card__label">${label}</div></div>
      `).join('');
    } catch (e) {
      grid.innerHTML = '<p class="muted">Could not load stats.</p>';
    }
  }

  async function loadUsers() {
    const tbody = document.querySelector('#usersTable tbody');
    try {
      const { users } = await Api.get('/api/admin/users');
      tbody.innerHTML = users.map(u => `
        <tr><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.email)}</td><td>${u.role}</td><td>${escapeHtml(u.collegeId || '—')}</td></tr>
      `).join('');
    } catch (e) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted">Could not load users.</td></tr>';
    }
  }

  loadStats();
  loadUsers();
})();
