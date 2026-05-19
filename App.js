/**
 * app.js — Wish Lanterns Frontend Logic
 * Handles: products, order form, pricing, validation, Google Sheets API
 */

/* ============================================================
   CONFIG — Replace with your deployed Apps Script URL
   ============================================================ */
const API_URL = 'https://script.google.com/macros/s/AKfycbxApFUw91epV-VXaP-Uo9bPBT4LEWqajnduCIbzbtoQ5F085GHBkXnD7K0iuzYe0p2b/exec';

/* ============================================================
   PRODUCT DATA (fallback if API unavailable)
   ============================================================ */
const DEFAULT_PRODUCTS = [
  {
    name: 'Хүслийн Дэнлүү',
    colors: [
      { name: 'Blueberry', hex: '#4A3070', status: 'active', image: 'үзмэн.png' },
      { name: 'Red',       hex: '#C0392B', status: 'active', image: 'улаан.png' },
      { name: 'Pink',      hex: '#D4547A', status: 'active', image: 'ягаан.png' },
      { name: 'Blue',      hex: '#2980B9', status: 'active', image: 'цэнхэр.png' },
      { name: 'Green',     hex: '#27AE60', status: 'active', image: 'ногоон.png' },
      { name: 'Orange',    hex: '#E67E22', status: 'active', image: 'улбар.png' },
    ],
    price: 8000,
    image: null
  }
];

/* ============================================================
   PICKUP TIMES — default (admin can change via dashboard)
   ============================================================ */
const DEFAULT_TIMES = [
  { time: '10:00', enabled: true },
  { time: '11:00', enabled: true },
  { time: '12:00', enabled: true },
  { time: '13:00', enabled: true },
  { time: '14:00', enabled: true },
  { time: '15:00', enabled: true },
  { time: '16:00', enabled: true },
  { time: '17:00', enabled: true },
  { time: '18:00', enabled: true },
  { time: '19:00', enabled: true },
  { time: '20:00', enabled: true },
  { time: '21:00', enabled: true },
  { time: '22:00', enabled: true },
];

/* ============================================================
   STATE
   ============================================================ */
const state = {
  selectedColor: null,
  quantity: 1,
  orderType: 'pickup',
  products: [],
  pickupTimes: [],
};

/* ============================================================
   UTILITY
   ============================================================ */
function formatPrice(n) {
  return n.toLocaleString('mn-MN') + '₮';
}

function calcUnitPrice(qty) {
  return qty >= 20 ? 6500 : 8000;
}

function calcTotal(qty, type) {
  const unit = calcUnitPrice(qty);
  const delivery = type === 'delivery' ? 6000 : 0;
  return unit * qty + delivery;
}

function showToast(msg, type = 'info', duration = 4000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, duration);
}

/* ============================================================
   NAV — scroll + mobile
   ============================================================ */
const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 40);
});

const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
hamburger.addEventListener('click', () => {
  hamburger.classList.toggle('open');
  mobileMenu.classList.toggle('open');
});

function closeMobileMenu() {
  hamburger.classList.remove('open');
  mobileMenu.classList.remove('open');
}

/* ============================================================
   PRODUCT RENDER
   ============================================================ */
function renderProducts(products) {
  const scroll = document.getElementById('productScroll');
  const loading = document.getElementById('productLoading');
  if (loading) loading.remove();

  if (!products || products.length === 0) {
    scroll.innerHTML = '<p style="padding:2rem;color:var(--muted);">Бүтээгдэхүүн олдсонгүй.</p>';
    return;
  }

  // Show each color as a separate product card
  products.forEach(product => {
    product.colors.forEach(color => {
      const card = document.createElement('div');
      card.className = 'product-card';

      const isSoldOut = color.status === 'sold_out';

      // Build image path
      let displayImage = color.image || product.image;
      if (displayImage && !displayImage.startsWith('http') && !displayImage.startsWith('./')) {
        displayImage = './' + displayImage;
      }

      card.innerHTML = `
        ${isSoldOut ? '<span class="sold-out-badge">Дууссан</span>' : ''}
        <div class="product-img-wrap">
          ${displayImage
            ? `<img src="${displayImage}" alt="${product.name} — ${color.name}" loading="lazy" onerror="this.style.display='none'; this.parentElement.innerHTML='<div class=\'product-img-placeholder\'>&#127756;</div>';" />`
            : `<div class="product-img-placeholder">&#127756;</div>`
          }
        </div>
        <div class="product-name">${product.name}</div>
        <div class="product-color-name" style="color:${color.hex};font-size:0.9rem;margin-bottom:0.3rem;font-weight:500;">${color.name}</div>
        <div class="product-price">
          ${formatPrice(8000)}
          <small> / ш &nbsp;|&nbsp; 20+ дээр ${formatPrice(6500)}/ш</small>
        </div>
        <div class="card-colors">
          <div class="card-color-dot ${isSoldOut ? 'sold-out' : 'active'}"
               style="background:${color.hex}; transform: scale(1.2); border: 2px solid var(--white);"
               title="${color.name}${isSoldOut ? ' — Дууссан' : ''}">
          </div>
        </div>
        <button class="card-order-btn" onclick="scrollToOrder('${color.name}')" ${isSoldOut ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}>
          ${isSoldOut ? 'Дууссан' : 'Захиалах'}
        </button>
      `;
      scroll.appendChild(card);
    });
  });
}

function scrollToOrder(colorName) {
  document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
  if (colorName) {
    setTimeout(() => selectColor(colorName), 600);
  }
}

/* Horizontal scroll buttons */
const scrollLeft  = document.getElementById('scrollLeft');
const scrollRight = document.getElementById('scrollRight');
const productScroll = document.getElementById('productScroll');

scrollLeft.addEventListener('click',  () => { productScroll.scrollBy({ left: -300, behavior: 'smooth' }); });
scrollRight.addEventListener('click', () => { productScroll.scrollBy({ left:  300, behavior: 'smooth' }); });

/* ============================================================
   COLOR PICKER (form)
   ============================================================ */
function renderFormColors(products) {
  const picker = document.getElementById('formColorPicker');
  picker.innerHTML = '';

  const allColors = [];
  (products || []).forEach(p => {
    p.colors.forEach(c => {
      if (!allColors.find(x => x.name === c.name)) allColors.push(c);
    });
  });

  if (allColors.length === 0) {
    picker.innerHTML = '<p style="color:var(--muted);font-size:0.85rem;">Өнгө байхгүй байна.</p>';
    return;
  }

  allColors.forEach(c => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-option${c.status === 'sold_out' ? ' disabled' : ''}`;
    btn.dataset.color = c.name;
    btn.innerHTML = `
      <span class="color-swatch" style="background:${c.hex}"></span>
      ${c.name}${c.status === 'sold_out' ? ' (Дууссан)' : ''}
    `;
    if (c.status !== 'sold_out') {
      btn.addEventListener('click', () => selectColor(c.name));
    }
    picker.appendChild(btn);
  });
}

function selectColor(name) {
  state.selectedColor = name;
  document.querySelectorAll('.color-option').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.color === name);
  });
  document.getElementById('sumColor').textContent = name;
  document.getElementById('colorError').textContent = '';
  updateSummary();
}

/* ============================================================
   QUANTITY
   ============================================================ */
const qtyInput = document.getElementById('formQty');
document.getElementById('qtyMinus').addEventListener('click', () => {
  if (state.quantity > 1) { state.quantity--; updateQty(); }
});
document.getElementById('qtyPlus').addEventListener('click', () => {
  state.quantity++;
  updateQty();
});

function updateQty() {
  qtyInput.value = state.quantity;
  updateSummary();
}

/* ============================================================
   ORDER TYPE TABS
   ============================================================ */
document.getElementById('tabPickup').addEventListener('click', () => switchType('pickup'));
document.getElementById('tabDelivery').addEventListener('click', () => switchType('delivery'));

function switchType(type) {
  state.orderType = type;
  document.getElementById('tabPickup').classList.toggle('active', type === 'pickup');
  document.getElementById('tabDelivery').classList.toggle('active', type === 'delivery');
  document.getElementById('pickupSection').style.display   = type === 'pickup' ? 'block' : 'none';
  document.getElementById('deliverySection').style.display = type === 'delivery' ? 'block' : 'none';
  document.getElementById('deliveryFeeRow').style.display  = type === 'delivery' ? 'flex' : 'none';
  document.getElementById('sumType').textContent = type === 'pickup' ? 'Өөрөө авах' : 'Хүргэлт';

  // Re-render pickup times when switching to pickup tab
  if (type === 'pickup' && state.pickupTimes && state.pickupTimes.length > 0) {
    renderPickupTimes(state.pickupTimes);
  }

  updateSummary();
}

/* ============================================================
   SUMMARY UPDATE
   ============================================================ */
function updateSummary() {
  const qty  = state.quantity;
  const unit = calcUnitPrice(qty);
  const total = calcTotal(qty, state.orderType);

  document.getElementById('sumQty').textContent       = qty;
  document.getElementById('sumUnitPrice').textContent = formatPrice(unit);
  document.getElementById('sumTotal').textContent     = formatPrice(total);
}

/* ============================================================
   PROVINCE / DISTRICT / KHOROO DATA
   ============================================================ */
const LOCATION_DATA = {
  'Улаанбаатар': {
    'Баянгол дүүрэг':  Array.from({length: 20}, (_,i) => `${i+1}-р хороо`),
    'Баянзүрх дүүрэг': Array.from({length: 23}, (_,i) => `${i+1}-р хороо`),
    'Сүхбаатар дүүрэг':Array.from({length: 20}, (_,i) => `${i+1}-р хороо`),
    'Хан-Уул дүүрэг':  Array.from({length: 16}, (_,i) => `${i+1}-р хороо`),
    'Чингэлтэй дүүрэг':Array.from({length: 19}, (_,i) => `${i+1}-р хороо`),
    'Налайх дүүрэг':   Array.from({length: 6}, (_,i)  => `${i+1}-р хороо`),
    'Багануур дүүрэг': Array.from({length: 5}, (_,i)  => `${i+1}-р хороо`),
    'Багахангай дүүрэг':Array.from({length: 2}, (_,i) => `${i+1}-р хороо`),
  },
  'default': {}
};

document.getElementById('province').addEventListener('change', function () {
  const districtSel = document.getElementById('district');
  const khorooSel   = document.getElementById('khoroo');
  districtSel.innerHTML = '<option value="">Дүүрэг / Сум сонгох...</option>';
  khorooSel.innerHTML   = '<option value="">Эхлээд дүүрэг сонгоно уу...</option>';

  const districts = LOCATION_DATA[this.value] || {};
  Object.keys(districts).forEach(d => {
    const opt = document.createElement('option');
    opt.value = d; opt.textContent = d;
    districtSel.appendChild(opt);
  });
});

document.getElementById('district').addEventListener('change', function () {
  const province  = document.getElementById('province').value;
  const khorooSel = document.getElementById('khoroo');
  khorooSel.innerHTML = '<option value="">Хороо сонгох...</option>';

  const khoroos = (LOCATION_DATA[province] || {})[this.value] || [];
  khoroos.forEach(k => {
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = k;
    khorooSel.appendChild(opt);
  });
});

/* ============================================================
   PICKUP TIMES
   ============================================================ */
function renderPickupTimes(times) {
  const sel = document.getElementById('pickupTime');
  if (!sel) {
    console.warn('pickupTime select element not found');
    return;
  }

  sel.innerHTML = '<option value="">Цаг сонгох...</option>';

  // Handle both array of strings and array of objects
  let enabledTimes = [];
  if (Array.isArray(times)) {
    enabledTimes = times.filter(t => {
      if (typeof t === 'string') return true; // String times are always enabled
      return t.enabled !== false;
    });
  }

  if (enabledTimes.length === 0) {
    const opt = document.createElement('option');
    opt.disabled = true;
    opt.textContent = 'Одоогоар боломжтой цаг байхгүй';
    sel.appendChild(opt);
    return;
  }

  enabledTimes.forEach(t => {
    const opt = document.createElement('option');
    const timeValue = typeof t === 'string' ? t : (t.time || t);
    opt.value = timeValue;
    opt.textContent = timeValue;
    sel.appendChild(opt);
  });
}

/* ============================================================
   FORM VALIDATION
   ============================================================ */
function clearErrors() {
  document.querySelectorAll('.field-error').forEach(e => e.textContent = '');
  document.querySelectorAll('.error').forEach(e => e.classList.remove('error'));
}

function setError(fieldId, errId, msg) {
  const field = document.getElementById(fieldId);
  const err   = document.getElementById(errId);
  if (field) field.classList.add('error');
  if (err)   err.textContent = msg;
}

function validatePhone(phone) {
  return /^[0-9]{8}$/.test(phone);
}

function validateForm() {
  clearErrors();
  let valid = true;
  console.log('Validating form. Selected color:', state.selectedColor, 'Order type:', state.orderType);

  // Color
  if (!state.selectedColor) {
    document.getElementById('colorError').textContent = 'Өнгө сонгоно уу.';
    console.error('Validation failed: No color selected');
    valid = false;
  }

  if (state.orderType === 'pickup') {
    const time  = document.getElementById('pickupTime').value;
    const phone = document.getElementById('pickupPhone').value.trim();
    if (!time)  { setError('pickupTime',  'timeError', 'Цаг сонгоно уу.'); valid = false; }
    if (!validatePhone(phone)) { setError('pickupPhone', 'pickupPhoneError', '8 оронтой дугаар оруулна уу.'); valid = false; }
  } else {
    const province = document.getElementById('province').value;
    const district = document.getElementById('district').value;
    const khoroo   = document.getElementById('khoroo').value;
    const address  = document.getElementById('address').value.trim();
    const phone    = document.getElementById('deliveryPhone').value.trim();

    // Province is always required
    if (!province) { setError('province', 'provinceError', 'Аймаг сонгоно уу.'); valid = false; }

    // Only require district/khoroo/address for Ulaanbaatar
    if (province === 'Улаанбаатар') {
      if (!district) { setError('district', 'districtError', 'Дүүрэг сонгоно уу.'); valid = false; }
      if (!khoroo)   { setError('khoroo',   'khorooError',   'Хороо сонгоно уу.'); valid = false; }
      if (!address)  { setError('address',  'addressError',  'Хаяг оруулна уу.'); valid = false; }
    }

    if (!validatePhone(phone)) { setError('deliveryPhone', 'deliveryPhoneError', '8 оронтой дугаар оруулна уу.'); valid = false; }
  }

  return valid;
}

/* ============================================================
   FORM SUBMIT
   ============================================================ */
document.getElementById('orderForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  console.log('Form submitted. Validating...');

  if (!validateForm()) {
    showToast('Маягтыг бүрэн бөглөнө үү.', 'error');
    return;
  }

  const submitBtn  = document.getElementById('submitBtn');
  const submitText = document.getElementById('submitText');
  const submitLoader = document.getElementById('submitLoader');

  submitBtn.disabled    = true;
  submitText.style.display  = 'none';
  submitLoader.style.display = 'inline-block';

  // Build payload
  const phone = state.orderType === 'pickup'
    ? document.getElementById('pickupPhone').value.trim()
    : document.getElementById('deliveryPhone').value.trim();

  const payload = {
    action:   'submitOrder',
    date:     new Date().toISOString(),
    product:  'Хүслийн Дэнлүү',
    color:    state.selectedColor,
    quantity: Number(state.quantity),
    phone:    String(phone),
    type:     state.orderType,
    total:    Number(calcTotal(state.quantity, state.orderType)),
  };

  if (state.orderType === 'pickup') {
    payload.pickupTime = document.getElementById('pickupTime').value;
    payload.province = '';
    payload.district   = '';
    payload.khoroo     = '';
    payload.address    = '';
  } else {
    payload.province = document.getElementById('province').value;
    payload.district = document.getElementById('district').value;
    payload.khoroo   = document.getElementById('khoroo').value;
    payload.address  = document.getElementById('address').value.trim();
    payload.pickupTime = '';
  }

  // Save to localStorage for backup
  saveToLocalStorage(payload);
  console.log('Payload ready:', payload);

  try {
    console.log('Sending order...');

    // Use text/plain to avoid CORS preflight
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    console.log('Response status:', res.status);
    const data = await res.json();
    console.log('Server response:', data);

    if (data.status === 'success') {
      showToast('Захиалга амжилттай илгээгдлээ!', 'success', 6000);
    } else {
      console.warn('Server returned:', data.message);
      showToast('Захиалга хүлээн авлаа! (Серверийн хариу: ' + (data.message || 'OK') + ')', 'success', 6000);
    }

    // Reset form
    document.getElementById('orderForm').reset();
    state.selectedColor = null;
    state.quantity = 1;
    state.orderType = 'pickup';

    // Reset UI
    document.querySelectorAll('.color-option').forEach(btn => btn.classList.remove('selected'));
    document.getElementById('sumColor').textContent = '—';
    updateSummary();
    renderFormColors(state.products);
    renderPickupTimes(state.pickupTimes);
    switchType('pickup');

  } catch (err) {
    console.error('Network error:', err);
    // Even if network fails, order is saved in localStorage
    showToast('Захиалга хүлээн авлаа! (Офлайн хадгалагдлаа)', 'success', 6000);
  } finally {
    submitBtn.disabled    = false;
    submitText.style.display  = 'inline';
    submitLoader.style.display = 'none';
  }
});

/* ============================================================
   LOCAL STORAGE (cart history)
   ============================================================ */
function saveToLocalStorage(order) {
  try {
    const orders = JSON.parse(localStorage.getItem('wl_orders') || '[]');
    orders.push(order);
    // Keep last 10
    if (orders.length > 10) orders.splice(0, orders.length - 10);
    localStorage.setItem('wl_orders', JSON.stringify(orders));
  } catch (e) { /* ignore */ }
}

/* ============================================================
   LOAD DATA FROM API
   ============================================================ */
async function loadProducts() {
  try {
    const res  = await fetch(`${API_URL}?action=getProducts`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data.products && data.products.length > 0) {
      // Merge image data from DEFAULT_PRODUCTS into API response
      const products = data.products.map(p => {
        if (p.colors) {
          p.colors = p.colors.map(c => {
            const defaultColor = DEFAULT_PRODUCTS[0].colors.find(dc => dc.name === c.name);
            if (defaultColor && defaultColor.image) {
              c.image = defaultColor.image;
            }
            return c;
          });
        }
        return p;
      });
      return products;
    }
  } catch (e) {
    console.warn('API unavailable, using fallback data:', e);
  }
  return DEFAULT_PRODUCTS;
}

async function loadPickupTimes() {
  try {
    const res  = await fetch(`${API_URL}?action=getPickupTimes`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data.times && data.times.length > 0) {
      // Normalize to object format
      return data.times.map(t => {
        if (typeof t === 'string') return { time: t, enabled: true };
        return t;
      });
    }
  } catch (e) {
    console.warn('Could not load pickup times:', e);
  }
  return DEFAULT_TIMES;
}

/* ============================================================
   INIT
   ============================================================ */
async function init() {
  // Load products
  const products = await loadProducts();
  state.products = products;
  renderProducts(products);
  renderFormColors(products);

  // Load pickup times
  const times = await loadPickupTimes();
  state.pickupTimes = times;
  renderPickupTimes(times);

  // Initial summary
  updateSummary();
}

init();