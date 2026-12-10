const logoutBtn = document.getElementById('logoutBtn');
const shopBalanceValue = document.getElementById('shopBalanceValue');
const shopEligibilityNote = document.getElementById('shopEligibilityNote');
const shopStatusBanner = document.getElementById('shopStatusBanner');
const shopFilters = document.getElementById('shopFilters');
const shopCatalogGrid = document.getElementById('shopCatalogGrid');
const shopOrdersList = document.getElementById('shopOrdersList');

const orderModal = document.getElementById('orderModal');
const orderModalTitle = document.getElementById('orderModalTitle');
const orderModalSummary = document.getElementById('orderModalSummary');
const orderForm = document.getElementById('orderForm');
const orderQuantityInput = document.getElementById('orderQuantityInput');
const orderDeliveryInput = document.getElementById('orderDeliveryInput');
const confirmOrderBtn = document.getElementById('confirmOrderBtn');
const cancelOrderBtn = document.getElementById('cancelOrderBtn');

const CATEGORY_LABELS = {
  grant: 'Grant',
  stickers: 'Stickers',
  'item-ship-local': 'Item Ship (Local)',
  license: 'Software License',
  game: 'Game Key',
  other: 'Other'
};

let activeCategory = 'all';
let shopState = {
  framesBalance: 0,
  yswsEligible: false,
  items: [],
  orders: []
};
let selectedOrderItem = null;
let currentShopVersion = 0;
let shopLoadInFlight = false;
let shopReloadQueued = false;
let shopStream = null;
let fallbackPollTimer = null;

function showBanner(message, isError = false) {
  shopStatusBanner.textContent = message;
  shopStatusBanner.classList.toggle('is-error', isError);
  shopStatusBanner.classList.remove('hidden');
}

function clearBanner() {
  shopStatusBanner.classList.add('hidden');
}

function sanitizeImageSrc(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return '';
  }
  const trimmed = rawUrl.trim();
  if (/^\/assets\/[a-zA-Z0-9_\/-]+\.(png|jpg|jpeg|webp|svg|gif)$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return parsed.toString();
    }
  } catch {}
  return '';
}

function renderCatalog() {
  shopCatalogGrid.replaceChildren();
  const visibleItems = activeCategory === 'all'
    ? shopState.items
    : shopState.items.filter((item) => item.category === activeCategory);

  if (!visibleItems.length) {
    const empty = document.createElement('p');
    empty.className = 'shop-empty-note';
    empty.textContent = 'No shop items in this category yet.';
    shopCatalogGrid.appendChild(empty);
    return;
  }

  for (const item of visibleItems) {
    const card = document.createElement('article');
    card.className = 'chronicles-shop-card';

    const top = document.createElement('div');
    top.className = 'chronicles-shop-card-top';
    const catPill = document.createElement('span');
    catPill.className = 'chronicles-shop-cat';
    catPill.textContent = CATEGORY_LABELS[item.category] || item.category;

    const pricePill = document.createElement('span');
    pricePill.className = 'chronicles-shop-price';
    const hasPrice = item.frames_price !== null && item.frames_price !== undefined;
    if (!hasPrice) {
      pricePill.classList.add('is-na');
      pricePill.textContent = 'N/A Frames';
    } else {
      pricePill.textContent = `${item.frames_price} Frames`;
    }
    top.appendChild(catPill);
    top.appendChild(pricePill);
    card.appendChild(top);

    const media = document.createElement('div');
    media.className = 'chronicles-shop-media';
    const safeSrc = sanitizeImageSrc(item.image_url);
    if (safeSrc) {
      const img = document.createElement('img');
      img.className = 'chronicles-shop-img';
      img.src = safeSrc;
      img.alt = item.name;
      img.loading = 'lazy';
      media.appendChild(img);
    }
    card.appendChild(media);

    const body = document.createElement('div');
    body.className = 'chronicles-shop-body';
    const title = document.createElement('h3');
    title.className = 'chronicles-shop-title';
    title.textContent = item.name;
    const desc = document.createElement('p');
    desc.className = 'chronicles-shop-desc';
    desc.textContent = item.description || '';
    const usd = document.createElement('div');
    usd.className = 'chronicles-shop-usd';
    usd.textContent = hasPrice ? `Value: ~$${(Number(item.frames_price) / 10).toFixed(2)} USD` : 'Value: N/A';
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(usd);
    card.appendChild(body);

    const footer = document.createElement('div');
    footer.className = 'chronicles-shop-footer';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chronicles-shop-btn';

    if (!hasPrice || !item.is_purchasable) {
      btn.disabled = true;
      btn.textContent = 'N/A — Coming Soon';
    } else if (!shopState.yswsEligible) {
      btn.disabled = true;
      btn.textContent = 'YSWS Verification Required';
    } else if (shopState.framesBalance < item.frames_price) {
      btn.disabled = true;
      btn.textContent = `Need ${item.frames_price - shopState.framesBalance} more Frames`;
    } else {
      btn.textContent = 'Buy Now';
      btn.addEventListener('click', () => openOrderModal(item));
    }

    footer.appendChild(btn);
    card.appendChild(footer);
    shopCatalogGrid.appendChild(card);
  }
}

function renderOrders() {
  shopOrdersList.replaceChildren();
  if (!shopState.orders.length) {
    const empty = document.createElement('p');
    empty.className = 'shop-empty-note';
    empty.textContent = 'No orders placed yet.';
    shopOrdersList.appendChild(empty);
    return;
  }

  for (const order of shopState.orders) {
    const row = document.createElement('div');
    row.className = 'shop-order-row';

    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${order.item_name} × ${order.quantity}`;
    const meta = document.createElement('div');
    meta.className = 'shop-order-meta';
    meta.textContent = `${CATEGORY_LABELS[order.category] || order.category} · ${order.frames_cost} Frames · ${order.created_at}`;
    left.appendChild(title);
    left.appendChild(meta);
    if (order.admin_notes) {
      const notes = document.createElement('div');
      notes.className = 'shop-order-meta';
      notes.textContent = `Note: ${order.admin_notes}`;
      left.appendChild(notes);
    }

    const statusBadge = document.createElement('span');
    statusBadge.className = 'chronicles-shop-cat';
    statusBadge.textContent = order.status;

    row.appendChild(left);
    row.appendChild(statusBadge);
    shopOrdersList.appendChild(row);
  }
}

function openOrderModal(item) {
  selectedOrderItem = item;
  orderQuantityInput.value = '1';
  orderDeliveryInput.value = '';
  orderModalTitle.textContent = `Order ${item.name}`;
  updateOrderSummary();
  orderModal.classList.remove('hidden');
}

function closeOrderModal() {
  selectedOrderItem = null;
  orderModal.classList.add('hidden');
}

function updateOrderSummary() {
  if (!selectedOrderItem) {
    return;
  }
  const qty = Math.max(1, parseInt(orderQuantityInput.value, 10) || 1);
  const total = qty * selectedOrderItem.frames_price;
  orderModalSummary.textContent = `Total: ${total} Frames ($${(total / 10).toFixed(2)} USD)`;
}

async function loadShop() {
  if (shopLoadInFlight) {
    shopReloadQueued = true;
    return;
  }
  shopLoadInFlight = true;
  try {
    const res = await fetch('/auth/shop', { credentials: 'same-origin' });
    if (res.status === 401) {
      window.location.replace('/auth/login');
      return;
    }
    if (res.status === 403) {
      window.location.replace('/auth/hackatime/login');
      return;
    }
    if (!res.ok) {
      throw new Error('Failed to load shop.');
    }
    const data = await res.json();
    currentShopVersion = Number(data.version || currentShopVersion);
    shopState = {
      framesBalance: Number(data.framesBalance || 0),
      yswsEligible: Boolean(data.yswsEligible),
      items: Array.isArray(data.items) ? data.items : [],
      orders: Array.isArray(data.orders) ? data.orders : []
    };
    shopBalanceValue.textContent = `${shopState.framesBalance} Frames`;
    shopEligibilityNote.textContent = shopState.yswsEligible
      ? 'YSWS Eligible'
      : `YSWS verification required (${data.verificationStatus || 'unknown'})`;

    if (selectedOrderItem) {
      const updatedSelected = shopState.items.find((item) => item.id === selectedOrderItem.id);
      if (!updatedSelected || updatedSelected.frames_price === null || !updatedSelected.is_purchasable) {
        closeOrderModal();
        showBanner('This item is no longer available.', true);
      } else {
        selectedOrderItem = updatedSelected;
        updateOrderSummary();
      }
    }

    renderCatalog();
    renderOrders();
  } finally {
    shopLoadInFlight = false;
    if (shopReloadQueued) {
      shopReloadQueued = false;
      loadShop().catch(() => {});
    }
  }
}

function stopFallbackPoll() {
  if (fallbackPollTimer) {
    clearInterval(fallbackPollTimer);
    fallbackPollTimer = null;
  }
}

function startFallbackPoll() {
  if (fallbackPollTimer) {
    return;
  }
  fallbackPollTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      loadShop().catch(() => {});
    }
  }, 8000);
}

function connectShopStream() {
  if (shopStream || typeof window.EventSource !== 'function') {
    if (typeof window.EventSource !== 'function') {
      startFallbackPoll();
    }
    return;
  }
  shopStream = new EventSource('/auth/shop/stream', { withCredentials: true });
  shopStream.addEventListener('open', () => {
    stopFallbackPoll();
  });
  shopStream.addEventListener('shop_sync', (event) => {
    try {
      const payload = JSON.parse(event.data || '{}');
      const nextVersion = Number(payload.version || 0);
      if (nextVersion && nextVersion !== currentShopVersion) {
        loadShop().catch(() => {});
      }
    } catch {}
  });
  shopStream.addEventListener('error', () => {
    startFallbackPoll();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && document.body.classList.contains('is-authenticated')) {
    loadShop().catch(() => {});
  }
});

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);

async function verifySessionAndLoad() {
  try {
    if (Date.now() < LAUNCH_UTC_MS) {
      window.location.replace('/dashboard');
      return;
    }
    const res = await fetch('/auth/me', { credentials: 'same-origin' });
    if (!res.ok) {
      window.location.replace('/auth/login');
      return;
    }
    const data = await res.json();
    if (!data.authenticated) {
      window.location.replace('/auth/login');
      return;
    }
    if (!data.hackatimeConnected) {
      window.location.replace('/auth/hackatime/login');
      return;
    }
    document.body.classList.add('is-authenticated');
    await loadShop();
    connectShopStream();
  } catch (err) {
    if (document.body.classList.contains('is-authenticated')) {
      showBanner(err.message || 'Failed to load shop.', true);
    } else {
      window.location.replace('/auth/login');
    }
  }
}

for (const btn of shopFilters.querySelectorAll('.shop-filter-btn')) {
  btn.addEventListener('click', () => {
    activeCategory = btn.dataset.category || 'all';
    for (const other of shopFilters.querySelectorAll('.shop-filter-btn')) {
      other.classList.toggle('is-active', other === btn);
    }
    renderCatalog();
  });
}

orderQuantityInput.addEventListener('input', updateOrderSummary);
cancelOrderBtn.addEventListener('click', closeOrderModal);

orderForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selectedOrderItem) {
    return;
  }
  confirmOrderBtn.disabled = true;
  clearBanner();
  try {
    const res = await fetch('/auth/shop/orders', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item_id: selectedOrderItem.id,
        quantity: Number(orderQuantityInput.value),
        delivery_info: orderDeliveryInput.value.trim()
      })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || 'Could not place order.');
    }
    closeOrderModal();
    showBanner(`Order #${body.order.id} placed for ${body.order.item_name}!`);
    await loadShop();
  } catch (err) {
    showBanner(err.message || 'Could not place order.', true);
  } finally {
    confirmOrderBtn.disabled = false;
  }
});

if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    try {
      await fetch('/auth/logout', {
        method: 'POST',
        credentials: 'same-origin'
      });
    } catch {}
    window.location.replace('/');
  });
}

verifySessionAndLoad();
