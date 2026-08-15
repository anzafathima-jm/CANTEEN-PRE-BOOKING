(function () {
  const user = Api.requireRole(['staff', 'admin']);
  if (!user) return;
  document.getElementById('greeting').textContent = user.name;
  document.getElementById('logoutBtn').addEventListener('click', Api.logout);

  const COLUMNS = [
    { status: 'PLACED', title: 'New orders', actions: [{ to: 'ACCEPTED', label: 'Accept', cls: 'btn--primary' }, { to: 'REJECTED', label: 'Reject', cls: 'btn--danger' }] },
    { status: 'ACCEPTED', title: 'Accepted', actions: [{ to: 'PREPARING', label: 'Start preparing', cls: 'btn--primary' }, { to: 'CANCELLED', label: 'Cancel', cls: 'btn--danger' }] },
    { status: 'PREPARING', title: 'Preparing', actions: [{ to: 'READY', label: 'Mark ready', cls: 'btn--primary' }, { to: 'CANCELLED', label: 'Cancel', cls: 'btn--danger' }] },
    { status: 'READY', title: 'Ready for pickup', actions: [{ to: 'COLLECTED', label: 'Mark collected', cls: 'btn--primary' }] },
  ];

  function showTab(name) {
    document.querySelectorAll('.tabbar button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    ['orders', 'menu'].forEach(t => document.getElementById('tab-' + t).classList.toggle('hidden', t !== name));
    if (name === 'orders') loadOrders();
    if (name === 'menu') loadMenuManage();
  }
  document.querySelectorAll('[data-tab]').forEach(el => el.addEventListener('click', () => showTab(el.dataset.tab)));

  // ---------- Orders board ----------
  async function loadOrders() {
    const board = document.getElementById('ordersBoard');
    try {
      const { orders } = await Api.get('/api/orders');
      board.innerHTML = COLUMNS.map(col => {
        const colOrders = orders.filter(o => o.status === col.status).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return `
          <div class="staff-col">
            <h3>${col.title} (${colOrders.length})</h3>
            ${colOrders.length ? colOrders.map(o => renderOrderCard(o, col.actions)).join('') : '<p class="muted" style="font-size:0.85rem;">Nothing here</p>'}
          </div>`;
      }).join('');
      board.querySelectorAll('[data-order-action]').forEach(btn => {
        btn.addEventListener('click', () => updateStatus(btn.dataset.orderId, btn.dataset.orderAction, btn));
      });
    } catch (e) {
      board.innerHTML = '<p class="muted">Could not load orders.</p>';
    }
  }

  function renderOrderCard(order, actions) {
    return `
      <div class="order-card">
        <div class="order-card__head">
          <div><div class="order-card__num">#${order.orderNumber}</div><div class="order-card__time">${timeAgo(order.createdAt)}</div></div>
          <strong>${money(order.total)}</strong>
        </div>
        <div class="order-card__items">${order.items.map(i => `${i.quantity}× ${escapeHtml(i.name)}`).join(', ')}</div>
        ${order.pickupNote ? `<div class="order-card__items">Note: ${escapeHtml(order.pickupNote)}</div>` : ''}
        <div class="order-actions">
          ${actions.map(a => `<button class="btn btn--sm ${a.cls}" data-order-action="${a.to}" data-order-id="${order.id}">${a.label}</button>`).join('')}
        </div>
      </div>`;
  }

  async function updateStatus(orderId, status, btn) {
    btn.disabled = true;
    try {
      await Api.patch(`/api/orders/${orderId}/status`, { status });
      toast('Order updated');
      loadOrders();
    } catch (e) {
      toast(e.message, true);
      btn.disabled = false;
    }
  }

  // ---------- Menu management ----------
  let menuItems = [];
  let editingId = null;

  async function loadMenuManage() {
    const el = document.getElementById('menuManageContent');
    try {
      const { items } = await Api.get('/api/menu');
      menuItems = items;
      el.innerHTML = `
        <table>
          <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td>${escapeHtml(i.name)}</td>
                <td>${escapeHtml(i.category)}</td>
                <td>${money(i.price)}</td>
                <td>${i.stock == null ? '∞' : i.stock}</td>
                <td>
                  <button class="btn btn--sm ${i.isAvailable ? 'btn--outline' : 'btn--ghost'}" data-toggle="${i.id}">
                    ${i.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                </td>
                <td><button class="btn btn--sm btn--ghost" data-edit="${i.id}">Edit</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      el.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => toggleAvailability(b.dataset.toggle)));
      el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openItemForm(b.dataset.edit)));
    } catch (e) {
      el.innerHTML = '<p class="muted">Could not load menu.</p>';
    }
  }

  async function toggleAvailability(id) {
    const item = menuItems.find(i => i.id === Number(id));
    try {
      await Api.put(`/api/menu/${id}`, { isAvailable: !item.isAvailable });
      loadMenuManage();
    } catch (e) { toast(e.message, true); }
  }

  function openItemForm(id) {
    editingId = id || null;
    const item = id ? menuItems.find(i => i.id === Number(id)) : null;
    document.getElementById('itemFormTitle').textContent = item ? 'Edit menu item' : 'Add menu item';
    document.getElementById('itemFormError').textContent = '';
    document.getElementById('itemName').value = item ? item.name : '';
    document.getElementById('itemDesc').value = item ? (item.description || '') : '';
    document.getElementById('itemCategory').value = item ? item.category : '';
    document.getElementById('itemPrice').value = item ? item.price : '';
    document.getElementById('itemStock').value = item && item.stock != null ? item.stock : '';
    document.getElementById('itemFormOverlay').classList.remove('hidden');
  }
  document.getElementById('addItemBtn').addEventListener('click', () => openItemForm(null));
  document.getElementById('itemFormCancel').addEventListener('click', () => document.getElementById('itemFormOverlay').classList.add('hidden'));

  document.getElementById('itemFormSave').addEventListener('click', async () => {
    const errEl = document.getElementById('itemFormError');
    const name = document.getElementById('itemName').value.trim();
    const description = document.getElementById('itemDesc').value.trim();
    const category = document.getElementById('itemCategory').value.trim();
    const price = document.getElementById('itemPrice').value;
    const stockRaw = document.getElementById('itemStock').value;
    if (!name || !category || price === '') { errEl.textContent = 'Name, category and price are required'; return; }
    const body = { name, description, category, price: Number(price), stock: stockRaw === '' ? null : Number(stockRaw) };
    try {
      if (editingId) await Api.put(`/api/menu/${editingId}`, body);
      else await Api.post('/api/menu', body);
      document.getElementById('itemFormOverlay').classList.add('hidden');
      toast('Menu updated');
      loadMenuManage();
    } catch (e) {
      errEl.textContent = e.message;
    }
  });

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  setInterval(() => {
    if (!document.getElementById('tab-orders').classList.contains('hidden')) loadOrders();
  }, 5000);

  loadOrders();
})();
