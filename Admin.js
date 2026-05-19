/**
 * admin.js — Wish Lanterns Admin Dashboard (FINAL WORKING VERSION)
 * API URL updated to working deployment
 */

/* ============================================================
   CONFIG — UPDATED WITH REAL WORKING URL
   ============================================================ */
const API_URL = 'https://script.google.com/macros/s/AKfycbxApFUw91epV-VXaP-Uo9bPBT4LEWqajnduCIbzbtoQ5F085GHBkXnD7K0iuzYe0p2b/exec';
const ADMIN_PW = '0601';

/* ============================================================
   STATE
   ============================================================ */
let allOrders = [];
let colorData = [
  { name: 'Blueberry', hex: '#4A3070', status: 'active' },
  { name: 'Red',       hex: '#C0392B', status: 'active' },
  { name: 'Pink',      hex: '#D4547A', status: 'active' },
  { name: 'Blue',      hex: '#2980B9', status: 'active' },
  { name: 'Green',     hex: '#27AE60', status: 'active' },
  { name: 'Orange',    hex: '#E67E22', status: 'active' },
];
let timeData = [
  { time:'10:00', enabled:true }, { time:'11:00', enabled:true },
  { time:'12:00', enabled:true }, { time:'13:00', enabled:true },
  { time:'14:00', enabled:true }, { time:'15:00', enabled:true },
  { time:'16:00', enabled:true }, { time:'17:00', enabled:true },
  { time:'18:00', enabled:true }, { time:'19:00', enabled:true },
  { time:'20:00', enabled:true }, { time:'21:00', enabled:false },
];

/* ============================================================
   AUTH
   ============================================================ */
function doLogin() {
  const pwInput = document.getElementById('loginPw');
  const pw = pwInput.value.trim();
  const errEl = document.getElementById('loginErr');
  const loginBtn = document.querySelector('#loginOverlay .btn-primary');

  errEl.textContent = '';
  pwInput.classList.remove('error');

  if (!pw) {
    errEl.textContent = 'Нууц үг оруулна уу.';
    pwInput.classList.add('error');
    pwInput.focus();
    return;
  }

  const originalBtnText = loginBtn.innerHTML;
  loginBtn.disabled = true;
  loginBtn.innerHTML = '<span class="btn-loader" style="display:inline-block;width:16px;height:16px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin 0.8s linear infinite;"></span> Шалгаж байна...';

  setTimeout(() => {
    if (pw === ADMIN_PW) {
      showToast('Нэвтрэлт амжилттай!', 'success');
      sessionStorage.setItem('admin_auth', '1');
      sessionStorage.setItem('admin_login_time', Date.now().toString());

      const overlay = document.getElementById('loginOverlay');
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity 0.3s ease';

      setTimeout(() => {
        overlay.style.display = 'none';
        initAdmin();
      }, 300);
    } else {
      errEl.textContent = 'Нууц үг буруу байна.';
      pwInput.classList.add('error');
      pwInput.value = '';
      pwInput.focus();
      showToast('Нууц үг буруу байна.', 'error');
    }

    loginBtn.disabled = false;
    loginBtn.innerHTML = originalBtnText;
  }, 600);
}

document.getElementById('loginPw').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});

function checkAuth() {
  const isAuth = sessionStorage.getItem('admin_auth') === '1';
  const loginTime = parseInt(sessionStorage.getItem('admin_login_time') || '0');
  const sessionTimeout = 8 * 60 * 60 * 1000;

  if (isAuth && (Date.now() - loginTime) < sessionTimeout) {
    document.getElementById('loginOverlay').style.display = 'none';
    initAdmin();
    return true;
  } else {
    sessionStorage.removeItem('admin_auth');
    sessionStorage.removeItem('admin_login_time');
    return false;
  }
}

checkAuth();

/* ============================================================
   SIDEBAR NAVIGATION
   ============================================================ */
function showPanel(name) {
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.admin-nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`panel-${name}`).classList.add('active');
  event.currentTarget.classList.add('active');

  if (name === 'orders')    loadOrders();
  if (name === 'products')  renderColorList();
  if (name === 'times')     renderTimeGrid();
  if (name === 'analytics') loadAnalytics();

  document.getElementById('adminSidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('adminSidebar').classList.toggle('open');
}

/* ============================================================
   TOAST
   ============================================================ */
function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, 4000);
}

/* ============================================================
   FORMAT HELPERS
   ============================================================ */
function formatPrice(n) { return Number(n).toLocaleString('mn-MN') + '₮'; }
function formatDate(iso) {
  try {
    const d = new Date(iso);
    return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  } catch { return iso; }
}

/* ============================================================
   COPY BUTTON
   ============================================================ */
function copyText(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 2000);
  }).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = 'Хуулах'; btn.classList.remove('copied'); }, 2000);
  });
}

/* ============================================================
   ORDERS — Load from API only, no localStorage
   ============================================================ */

async function loadOrders() {
  const body = document.getElementById('ordersBody');
  body.innerHTML = '<tr><td colspan="10"><div class="empty-state"><p>Ачааллаж байна...</p></div></td></tr>';

  console.log('=== loadOrders: Fetching from API ===');
  console.log('API_URL:', API_URL);

  try {
    const res = await fetch(`${API_URL}?action=getOrders`);
    console.log('API response status:', res.status);

    const data = await res.json();
    console.log('API response:', data);

    if (data.status === 'success') {
      allOrders = data.orders || [];
      console.log('Loaded', allOrders.length, 'orders from API');
      if (allOrders.length > 0) {
        console.log('First order ID:', allOrders[0].id);
      }
    } else {
      console.error('API error:', data.message);
      allOrders = [];
      showToast('Серверийн алдаа: ' + data.message, 'error');
    }
  } catch (e) {
    console.error('API fetch failed:', e);
    allOrders = [];
    showToast('Сервертэй холбогдох боломжгүй.', 'error');
  }

  renderOrdersTable(allOrders);
  updateOrderStats(allOrders);
}

function renderOrdersTable(orders) {
  const body = document.getElementById('ordersBody');

  if (!orders || orders.length === 0) {
    body.innerHTML = '<tr><td colspan="10"><div class="empty-state"><p>Захиалга байхгүй байна.</p></div></td></tr>';
    return;
  }

  body.innerHTML = orders.map((o, i) => {
    const orderId = o.id || '';

    return `
    <tr>
      <td style="white-space:nowrap;font-size:0.78rem;color:var(--muted);">${formatDate(o.date)}</td>
      <td>
        <div style="display:flex;align-items:center;gap:0.4rem;">
          <span style="width:12px;height:12px;border-radius:50%;background:${getColorHex(o.color)};border:1px solid rgba(255,255,255,0.1);flex-shrink:0;"></span>
          ${o.color || '—'}
        </div>
      </td>
      <td>${o.quantity || 1}</td>
      <td>
        <div style="display:flex;align-items:center;gap:0.4rem;">
          ${o.phone || '—'}
          <button class="copy-btn" onclick="copyText('${o.phone || ''}', this)">Хуулах</button>
        </div>
      </td>
      <td>
        <div style="display:flex;align-items:center;gap:0.4rem;">
          ${o.district || '—'}
          ${o.district ? `<button class="copy-btn" onclick="copyText('${o.district}', this)">Хуулах</button>` : ''}
        </div>
      </td>
      <td>
        <div style="display:flex;align-items:center;gap:0.4rem;">
          ${o.khoroo || '—'}
          ${o.khoroo ? `<button class="copy-btn" onclick="copyText('${o.khoroo}', this)">Хуулах</button>` : ''}
        </div>
      </td>
      <td style="max-width:150px;">
        <div style="display:flex;align-items:center;gap:0.4rem;">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100px;" title="${o.address || ''}">
            ${o.address || '—'}
          </span>
          ${o.address ? `<button class="copy-btn" onclick="copyText('${(o.address || '').replace(/'/g,"\'")}', this)">Хуулах</button>` : ''}
        </div>
      </td>
      <td><span class="badge badge-${(o.type || 'pickup').toLowerCase()}">${o.type === 'delivery' ? 'Хүргэлт' : 'Авах'}</span></td>
      <td style="color:var(--orange);white-space:nowrap;">${formatPrice(o.total || 0)}</td>
      <td>
        <button class="del-btn" onclick="deleteOrder(${i}, '${orderId}')">Устгах</button>
      </td>
    </tr>
  `}).join('');
}

function getColorHex(name) {
  const c = colorData.find(c => c.name === name);
  return c ? c.hex : '#666';
}

function filterOrders() {
  const q = document.getElementById('orderSearch').value.toLowerCase();
  if (!q) { renderOrdersTable(allOrders); return; }
  const filtered = allOrders.filter(o =>
    (o.phone||'').toString().includes(q) ||
    (o.district||'').toLowerCase().includes(q) ||
    (o.khoroo||'').toLowerCase().includes(q) ||
    (o.color||'').toLowerCase().includes(q) ||
    (o.address||'').toLowerCase().includes(q)
  );
  renderOrdersTable(filtered);
}

function updateOrderStats(orders) {
  const today = new Date().toDateString();
  const todayOrders    = orders.filter(o => new Date(o.date).toDateString() === today);
  const totalRevenue   = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const deliveryCount  = orders.filter(o => o.type === 'delivery').length;
  const pickupCount    = orders.length - deliveryCount;

  document.getElementById('statTotal').textContent   = orders.length;
  document.getElementById('statToday').textContent   = todayOrders.length;
  document.getElementById('statRevenue').textContent = formatPrice(totalRevenue);
  document.getElementById('statTypes').textContent   = `${deliveryCount}/${pickupCount}`;
}

/* ============================================================
   DELETE ORDER — WORKING VERSION
   ============================================================ */
async function deleteOrder(index, orderId) {
  console.log('=== deleteOrder === index:', index, 'orderId:', orderId);

  if (!confirm('Энэ захиалгыг устгах уу?')) return;

  if (!orderId) {
    console.error('No ID provided');
    showToast('Захиалгын ID олдсонгүй.', 'error');
    return;
  }

  // Remove from UI immediately
  allOrders.splice(index, 1);
  renderOrdersTable(allOrders);
  updateOrderStats(allOrders);

  // Send to server using text/plain (avoids CORS preflight)
  try {
    console.log('Sending delete for ID:', orderId);

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'deleteOrder', id: orderId })
    });

    console.log('Delete response status:', res.status);
    const data = await res.json();
    console.log('Delete response:', data);

    if (data.status === 'success') {
      showToast('Захиалга амжилттай устгагдлаа.', 'success');
    } else {
      console.warn('Server delete failed:', data.message);
      showToast('Серверт устгахад алдаа: ' + data.message, 'error');
      // Reload to sync correct state
      await loadOrders();
    }
  } catch (e) {
    console.error('Network error:', e);
    showToast('Сервертэй холбогдоход алдаа гарлаа.', 'error');
    await loadOrders();
  }
}

/* ============================================================
   DELETE OLD ORDERS
   ============================================================ */
async function deleteOldOrders() {
  if (!confirm('3 хоногоос хуучин бүх захиалгыг устгах уу?')) return;

  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ 
        action: 'deleteOldOrders', 
        cutoffDate: new Date(cutoff).toISOString() 
      })
    });

    const data = await res.json();
    console.log('Bulk delete response:', data);

    if (data.status === 'success') {
      showToast((data.removed || 0) + ' захиалга устгагдлаа.', 'success');
    } else {
      showToast('Устгахад алдаа: ' + data.message, 'error');
    }

    await loadOrders();
  } catch (e) {
    console.error('Network error:', e);
    showToast('Сервертэй холбогдоход алдаа гарлаа.', 'error');
    await loadOrders();
  }
}

/* ============================================================
   COLOR MANAGEMENT
   ============================================================ */
function renderColorList() {
  const list = document.getElementById('colorList');
  list.innerHTML = colorData.map((c, i) => `
    <div class="color-list-item">
      <div class="color-info">
        <div class="color-swatch-sm" style="background:${c.hex}"></div>
        <span>${c.name}</span>
      </div>
      <div style="display:flex;align-items:center;gap:0.8rem;">
        <label class="status-toggle">
          <span style="font-size:0.75rem;color:var(--muted);">${c.status === 'active' ? 'Идэвхтэй' : 'Дууссан'}</span>
          <div class="toggle-switch">
            <input type="checkbox" ${c.status === 'active' ? 'checked' : ''} onchange="toggleColorStatus(${i}, this.checked)" />
            <div class="toggle-slider"></div>
          </div>
        </label>
        <button class="del-btn" onclick="removeColor(${i})">Устгах</button>
      </div>
    </div>
  `).join('');
}

function toggleColorStatus(i, checked) {
  colorData[i].status = checked ? 'active' : 'sold_out';
  saveColorsToAPI();
  showToast('Өнгөний статус шинэчлэгдлээ.', 'success');
}

function removeColor(i) {
  if (!confirm(`"${colorData[i].name}" өнгийг устгах уу?`)) return;
  colorData.splice(i, 1);
  renderColorList();
  saveColorsToAPI();
  showToast('Өнгө устгагдлаа.', 'success');
}

function addColor() {
  const name = document.getElementById('newColorName').value.trim();
  const hex  = document.getElementById('newColorHex').value;
  if (!name) { showToast('Өнгөний нэр оруулна уу.', 'error'); return; }
  colorData.push({ name, hex, status: 'active' });
  renderColorList();
  saveColorsToAPI();
  document.getElementById('newColorName').value = '';
  showToast(`"${name}" өнгө нэмэгдлээ.`, 'success');
}

async function saveColorsToAPI() {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateColors', colors: colorData })
    });
  } catch (e) {
    localStorage.setItem('wl_colors', JSON.stringify(colorData));
  }
}

function savePrices() {
  const p1  = document.getElementById('price1').value;
  const p20 = document.getElementById('price20').value;
  const pd  = document.getElementById('priceDelivery').value;
  localStorage.setItem('wl_prices', JSON.stringify({ unit: p1, bulk: p20, delivery: pd }));
  showToast('Үнэ хадгалагдлаа.', 'success');
}

/* ============================================================
   PICKUP TIME MANAGEMENT
   ============================================================ */
function renderTimeGrid() {
  const grid = document.getElementById('timeGrid');
  grid.innerHTML = timeData.map((t, i) => `
    <div class="time-item ${t.enabled ? 'enabled' : ''}" id="timeItem${i}">
      <span>${t.time}</span>
      <label class="toggle-switch" style="cursor:pointer;">
        <input type="checkbox" ${t.enabled ? 'checked' : ''} onchange="toggleTime(${i}, this.checked)" />
        <div class="toggle-slider"></div>
      </label>
    </div>
  `).join('');
}

function toggleTime(i, checked) {
  timeData[i].enabled = checked;
  const item = document.getElementById(`timeItem${i}`);
  item.classList.toggle('enabled', checked);
}

async function saveTimeSettings() {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updatePickupTimes', times: timeData })
    });
    showToast('Цагийн тохиргоо хадгалагдлаа.', 'success');
  } catch (e) {
    localStorage.setItem('wl_times', JSON.stringify(timeData));
    showToast('Локалд хадгалагдлаа.', 'info');
  }
}

/* ============================================================
   ANALYTICS
   ============================================================ */
function loadAnalytics() {
  const now    = new Date();
  const today  = now.toDateString();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const monStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const todayOrders   = allOrders.filter(o => new Date(o.date).toDateString() === today);
  const weekOrders    = allOrders.filter(o => new Date(o.date).getTime() >= weekAgo);
  const monthOrders   = allOrders.filter(o => new Date(o.date).getTime() >= monStart);

  const sumRev = arr => arr.reduce((s, o) => s + Number(o.total||0), 0);

  document.getElementById('revToday').textContent = formatPrice(sumRev(todayOrders));
  document.getElementById('revWeek').textContent  = formatPrice(sumRev(weekOrders));
  document.getElementById('revMonth').textContent = formatPrice(sumRev(monthOrders));
  document.getElementById('revTotal').textContent = formatPrice(sumRev(allOrders));

  renderRevenueChart(weekOrders);
}

function renderRevenueChart(orders) {
  const bars = document.getElementById('revenueBars');
  bars.innerHTML = '';

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ label: `${d.getMonth()+1}/${d.getDate()}`, dateStr: d.toDateString(), rev: 0 });
  }

  orders.forEach(o => {
    const ds = new Date(o.date).toDateString();
    const day = days.find(d => d.dateStr === ds);
    if (day) day.rev += Number(o.total||0);
  });

  const maxRev = Math.max(...days.map(d => d.rev), 1);

  days.forEach(d => {
    const pct = (d.rev / maxRev) * 100;
    bars.innerHTML += `
      <div class="revenue-bar-wrap">
        <div class="revenue-bar-val">${d.rev > 0 ? formatPrice(d.rev) : ''}</div>
        <div class="revenue-bar" style="height:${Math.max(pct, 2)}%"></div>
        <div class="revenue-bar-label">${d.label}</div>
      </div>
    `;
  });
}

/* ============================================================
   INIT
   ============================================================ */
function initAdmin() {
  const savedColors = localStorage.getItem('wl_colors');
  if (savedColors) {
    try { colorData = JSON.parse(savedColors); } catch(e) {}
  }
  const savedTimes = localStorage.getItem('wl_times');
  if (savedTimes) {
    try { timeData = JSON.parse(savedTimes); } catch(e) {}
  }

  loadOrders();
}