const Api = (() => {
  function token() { return localStorage.getItem('canteen_token'); }
  function setToken(t) { t ? localStorage.setItem('canteen_token', t) : localStorage.removeItem('canteen_token'); }
  function setUser(u) { u ? localStorage.setItem('canteen_user', JSON.stringify(u)) : localStorage.removeItem('canteen_user'); }
  function getUser() {
    try { return JSON.parse(localStorage.getItem('canteen_user') || 'null'); } catch { return null; }
  }

  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const t = token();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    const res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function logout() {
    setToken(null);
    setUser(null);
    window.location.href = '/login.html';
  }

  function requireRole(roles) {
    const u = getUser();
    if (!u || !token()) { window.location.href = '/login.html'; return null; }
    if (roles && !roles.includes(u.role)) {
      window.location.href = u.role === 'student' ? '/student.html' : u.role === 'staff' ? '/staff.html' : '/admin.html';
      return null;
    }
    return u;
  }

  return {
    get: (p) => request('GET', p),
    post: (p, b) => request('POST', p, b),
    put: (p, b) => request('PUT', p, b),
    patch: (p, b) => request('PATCH', p, b),
    del: (p) => request('DELETE', p),
    token, setToken, setUser, getUser, logout, requireRole,
  };
})();

function toast(message, isError) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.toggle('error', !!isError);
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function money(n) { return '₹' + Number(n).toFixed(0); }

function timeAgo(iso) {
  const d = new Date(iso.replace(' ', 'T') + 'Z');
  const diffMs = Date.now() - d.getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + ' min ago';
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs + ' hr ago';
  return d.toLocaleDateString();
}

const FOOD_ICONS = { dosa: '/icons/dosa.svg', burger: '/icons/burger.svg', coffee: '/icons/coffee.svg', juice: '/icons/juice.svg' };
