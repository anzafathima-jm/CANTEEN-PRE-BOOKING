(function () {
  const user = Api.requireRole(['student']);
  if (!user) return;
  document.getElementById('greeting').textContent = 'Hi, ' + user.name.split(' ')[0];
  document.getElementById('logoutBtn').addEventListener('click', Api.logout);

  const STATUS_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED'];
  const STATUS_LABEL = { PLACED: 'Placed', ACCEPTED: 'Accepted', PREPARING: 'Preparing', READY: 'Ready for pickup', COLLECTED: 'Collected', REJECTED: 'Rejected', CANCELLED: 'Cancelled' };

  let menuItems = [];
  let cart = {}; // menuItemId -> qty
  let pollTimer = null;

  // ---------- Tabs ----------
  function showTab(name) {
    document.querySelectorAll('.tabbar button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    ['menu', 'cart', 'track', 'history', 'profile'].forEach(t => {
      document.getElementById('tab-' + t).classList.toggle('hidden', t !== name);
    });
    if (name === 'track') loadTrack();
    if (name === 'history') loadHistory();
    if (name === 'profile') loadProfile();
    if (name === 'cart') renderCart();
  }
  document.querySelectorAll('[data-tab]').forEach(el => el.addEventListener('click', () => showTab(el.dataset.tab)));

  // ---------- Menu ----------
  async function loadMenu() {
    const el = document.getElementById('menuContent');
    el.innerHTML = '<p class="muted">Loading menu…</p>';
    try {
      const { items } = await Api.get('/api/menu');
      menuItems = items;
      renderMenu();
    } catch (e) {
      el.innerHTML = '<p class="muted">Could not load the menu. Try refreshing.</p>';
    }
  }

  function renderMenu() {
    const el = document.getElementById('menuContent');
    if (!menuItems.length) { el.innerHTML = '<div class="empty-state">No menu items yet — check back soon.</div>'; return; }
    const byCategory = {};
    menuItems.forEach(i => { (byCategory[i.category] = byCategory[i.category] || []).push(i); });

    el.innerHTML = Object.keys(byCategory).map(cat => `
      <div class="menu-category">
        <h3>${cat}</h3>
        <div class="menu-grid">
          ${byCategory[cat].map(renderFoodCard).join('')}
        </div>
      </div>
    `).join('');

    el.querySelectorAll('[data-add]').forEach(btn => btn.addEventListener('click', () => changeQty(btn.dataset.add, 1)));
    el.querySelectorAll('[data-sub]').forEach(btn => btn.addEventListener('click', () => changeQty(btn.dataset.sub, -1)));
    updateFab();
  }

  function renderFoodCard(item) {
    const qty = cart[item.id] || 0;
    const outOfStock = !item.isAvailable || (item.stock != null && item.stock <= 0);
    const lowStock = item.isAvailable && item.stock != null && item.stock > 0 && item.stock <= 5;
    const icon = FOOD_ICONS[item.imageKey] || '';
    return `
      <div class="card food-card">
        <div class="food-card__img">${icon ? `<img src="${icon}" alt="">` : ''}</div>
        <div class="food-card__title">${escapeHtml(item.name)}</div>
        <div class="food-card__desc">${escapeHtml(item.description || '')}</div>
        ${outOfStock ? '<span class="badge badge--unavailable">Unavailable</span>' : (lowStock ? `<span class="badge badge--low">Only ${item.stock} left</span>` : '')}
        <div class="food-card__row">
          <span class="price">${money(item.price)}</span>
          ${outOfStock ? '' : (qty > 0
            ? `<div class="qty-control"><button data-sub="${item.id}">−</button><span>${qty}</span><button data-add="${item.id}">+</button></div>`
            : `<button class="btn btn--outline btn--sm" data-add="${item.id}">Add</button>`)}
        </div>
      </div>
    `;
  }

  function changeQty(id, delta) {
    id = Number(id);
    const item = menuItems.find(i => i.id === id);
    const current = cart[id] || 0;
    let next = current + delta;
    if (item && item.stock != null) next = Math.min(next, item.stock);
    if (next <= 0) delete cart[id]; else cart[id] = next;
    renderMenu();
  }

  function updateFab() {
    const fab = document.getElementById('cartFab');
    const count = Object.values(cart).reduce((a, b) => a + b, 0);
    if (count === 0) { fab.classList.add('hidden'); return; }
    const total = Object.entries(cart).reduce((sum, [id, qty]) => {
      const item = menuItems.find(i => i.id === Number(id));
      return sum + (item ? item.price * qty : 0);
    }, 0);
    fab.classList.remove('hidden');
    document.getElementById('cartFabText').textContent = count + (count === 1 ? ' item' : ' items') + ' · view cart';
    document.getElementById('cartFabTotal').textContent = money(total);
  }

  // ---------- Cart tab ----------
  function renderCart() {
    const el = document.getElementById('cartContent');
    const entries = Object.entries(cart);
    if (!entries.length) {
      el.innerHTML = '<div class="empty-state">Your cart is empty.<br><button class="btn btn--primary" style="margin-top:1rem;" data-tab="menu">Browse the menu</button></div>';
      el.querySelector('[data-tab]').addEventListener('click', () => showTab('menu'));
      return;
    }
    let total = 0;
    const rows = entries.map(([id, qty]) => {
      const item = menuItems.find(i => i.id === Number(id));
      if (!item) return '';
      const lineTotal = item.price * qty;
      total += lineTotal;
      return `
        <div class="cart-row">
          <div>
            <div class="cart-row__name">${escapeHtml(item.name)}</div>
            <div class="cart-row__meta">${money(item.price)} × ${qty}</div>
          </div>
          <div style="display:flex; align-items:center; gap:0.8rem;">
            <strong>${money(lineTotal)}</strong>
            <div class="qty-control"><button data-sub="${item.id}">−</button><span>${qty}</span><button data-add="${item.id}">+</button></div>
          </div>
        </div>`;
    }).join('');

    el.innerHTML = `
      <div class="card">
        ${rows}
        <div class="cart-total"><span>Total</span><span>${money(total)}</span></div>
      </div>
      <div class="field" style="margin-top:1rem;">
        <label for="pickupNote">Pickup note (optional)</label>
        <input type="text" id="pickupNote" placeholder="e.g. picking up after 1pm class">
      </div>
      <div class="form-error" id="checkoutError"></div>
      <button class="btn btn--primary btn--block" id="checkoutBtn">Confirm pre-order</button>
    `;
    el.querySelectorAll('[data-add]').forEach(btn => btn.addEventListener('click', () => { changeQty(btn.dataset.add, 1); renderCart(); }));
    el.querySelectorAll('[data-sub]').forEach(btn => btn.addEventListener('click', () => { changeQty(btn.dataset.sub, -1); renderCart(); }));
    document.getElementById('checkoutBtn').addEventListener('click', checkout);
  }

  async function checkout() {
    const btn = document.getElementById('checkoutBtn');
    const errEl = document.getElementById('checkoutError');
    errEl.textContent = '';
    btn.disabled = true; btn.textContent = 'Placing order…';
    const items = Object.entries(cart).map(([menuItemId, quantity]) => ({ menuItemId: Number(menuItemId), quantity }));
    const pickupNote = document.getElementById('pickupNote').value.trim();
    try {
      const { order } = await Api.post('/api/orders', { items, pickupNote });
      cart = {};
      toast('Order placed! #' + order.orderNumber);
      await loadMenu();
      showTab('track');
    } catch (e) {
      errEl.textContent = e.message;
      btn.disabled = false; btn.textContent = 'Confirm pre-order';
    }
  }

  // ---------- Track tab ----------
  async function loadTrack() {
    const el = document.getElementById('trackContent');
    try {
      const { orders } = await Api.get('/api/orders/mine');
      const active = orders.filter(o => !['COLLECTED', 'REJECTED', 'CANCELLED'].includes(o.status));
      if (!active.length) {
        el.innerHTML = '<div class="empty-state">No active orders right now.<br><button class="btn btn--primary" style="margin-top:1rem;" data-tab="menu">Order something</button></div>';
        el.querySelector('[data-tab]').addEventListener('click', () => showTab('menu'));
        return;
      }
      el.innerHTML = active.map(renderTrackOrder).join('');
    } catch (e) {
      el.innerHTML = '<p class="muted">Could not load your order.</p>';
    }
  }

  function renderTrackOrder(order) {
    const stepIndex = STATUS_STEPS.indexOf(order.status);
    const steps = STATUS_STEPS.map((s, i) => `
      <div class="status-step ${i < stepIndex ? 'done' : ''} ${i === stepIndex ? 'current' : ''}">
        <div class="status-step__dot"></div>
        <div class="status-step__label">${STATUS_LABEL[s]}</div>
      </div>`).join('');
    return `
      <div class="card status-hero">
        <div class="status-hero__badge st-${order.status}">${STATUS_LABEL[order.status]}</div>
        <h2 style="margin:0.3rem 0;">#${order.orderNumber}</h2>
        <p class="muted">${order.items.map(i => `${i.quantity}× ${escapeHtml(i.name)}`).join(', ')}</p>
        <div class="status-track">${steps}</div>
      </div>
    `;
  }

  // ---------- History tab ----------
  async function loadHistory() {
    const el = document.getElementById('historyContent');
    try {
      const { orders } = await Api.get('/api/orders/mine');
      const past = orders.filter(o => ['COLLECTED', 'REJECTED', 'CANCELLED'].includes(o.status));
      if (!past.length) { el.innerHTML = '<div class="empty-state">No past orders yet.</div>'; return; }
      el.innerHTML = past.map(o => `
        <div class="order-card">
          <div class="order-card__head">
            <div><div class="order-card__num">#${o.orderNumber}</div><div class="order-card__time">${timeAgo(o.createdAt)}</div></div>
            <span class="badge st-${o.status}" style="padding:0.3rem 0.7rem;">${STATUS_LABEL[o.status]}</span>
          </div>
          <div class="order-card__items">${o.items.map(i => `${i.quantity}× ${escapeHtml(i.name)}`).join(', ')}</div>
          <div class="order-card__foot"><strong>${money(o.total)}</strong></div>
        </div>
      `).join('');
    } catch (e) {
      el.innerHTML = '<p class="muted">Could not load order history.</p>';
    }
  }

  // ---------- Profile tab ----------
  function loadProfile() {
    const el = document.getElementById('profileContent');
    el.innerHTML = `
      <div class="field"><label>Name</label><div>${escapeHtml(user.name)}</div></div>
      <div class="field"><label>Email</label><div>${escapeHtml(user.email)}</div></div>
      <div class="field"><label>College ID</label><div>${escapeHtml(user.collegeId || '—')}</div></div>
      <div class="field"><label>Phone</label><div>${escapeHtml(user.phone || '—')}</div></div>
      <button class="btn btn--danger btn--block" id="profileLogout">Log out</button>
    `;
    document.getElementById('profileLogout').addEventListener('click', Api.logout);
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Poll for status changes while on the track tab (and lightly in background)
  pollTimer = setInterval(() => {
    if (!document.getElementById('tab-track').classList.contains('hidden')) loadTrack();
  }, 5000);

  loadMenu();
})();
