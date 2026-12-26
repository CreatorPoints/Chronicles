const logoutBtn = document.getElementById('logoutBtn');
const shopBalanceValue = document.getElementById('shopBalanceValue');
const shopStatusBanner = document.getElementById('shopStatusBanner');
const shopSearchInput = document.getElementById('shopSearchInput');
const shopCategorySelect = document.getElementById('shopCategorySelect');
const shopSortSelect = document.getElementById('shopSortSelect');
const shopAffordableBtn = document.getElementById('shopAffordableBtn');
const shopShelfTop = document.getElementById('shopShelfTop');
const shopShelfBottom = document.getElementById('shopShelfBottom');
const shopEmptyNote = document.getElementById('shopEmptyNote');
const shopCounterBalanceValue = document.getElementById('shopCounterBalanceValue');
const shopPagePrev = document.getElementById('shopPagePrev');
const shopPageNext = document.getElementById('shopPageNext');
const shopPageLabel = document.getElementById('shopPageLabel');
const shopOrdersList = document.getElementById('shopOrdersList');

const orderModal = document.getElementById('orderModal');
const orderModalCategory = document.getElementById('orderModalCategory');
const orderModalPrice = document.getElementById('orderModalPrice');
const orderModalImg = document.getElementById('orderModalImg');
const orderModalTitle = document.getElementById('orderModalTitle');
const orderModalDesc = document.getElementById('orderModalDesc');
const orderModalUsd = document.getElementById('orderModalUsd');
const orderVariantWrap = document.getElementById('orderVariantWrap');
const orderVariantSelect = document.getElementById('orderVariantSelect');
const orderModalSummary = document.getElementById('orderModalSummary');
const orderForm = document.getElementById('orderForm');
const orderQuantityInput = document.getElementById('orderQuantityInput');
const orderDeliveryInput = document.getElementById('orderDeliveryInput');
const confirmOrderBtn = document.getElementById('confirmOrderBtn');
const cancelOrderBtn = document.getElementById('cancelOrderBtn');
const closeOrderModalBtn = document.getElementById('closeOrderModalBtn');

const CATEGORY_LABELS = {
  grant: 'Grant',
  stickers: 'Stickers',
  'physical-items': 'Physical Items',
  license: 'Software License',
  game: 'Game Key',
  other: 'Other'
};

let activeCategory = 'all';
let searchQuery = '';
let sortMode = 'default';
let affordableOnly = false;
let currentPage = 1;
const ITEMS_PER_PAGE = 8;
let shopState = {
  framesBalance: 0,
  yswsEligible: false,
  items: [],
  orders: []
};
let selectedOrderItem = null;
let selectedVariantId = '';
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
    return trimmed.startsWith('/assets/shop/') ? `${trimmed}?v=2` : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return parsed.toString();
    }
  } catch {}
  return '';
}

function getItemVariants(item) {
  return Array.isArray(item?.variants) && item.variants.length > 0 ? item.variants : null;
}

function getSelectedVariant() {
  const variants = getItemVariants(selectedOrderItem);
  if (!variants) {
    return null;
  }
  return variants.find((v) => v.id === selectedVariantId) || variants[0] || null;
}

function isItemAffordable(item) {
  const variants = getItemVariants(item);
  if (variants) {
    return variants.some((v) => v.is_purchasable && v.frames_price !== null && v.frames_price !== undefined && Number(v.frames_price) <= shopState.framesBalance);
  }
  return Boolean(item.is_purchasable) && item.frames_price !== null && item.frames_price !== undefined && Number(item.frames_price) <= shopState.framesBalance;
}

function getComparablePrice(item) {
  if (item.frames_price === null || item.frames_price === undefined) {
    return null;
  }
  return Number(item.frames_price);
}

function matchesSearch(item, query) {
  if (!query) {
    return true;
  }
  const fields = [item.name || '', item.description || '', CATEGORY_LABELS[item.category] || item.category || ''];
  const variants = getItemVariants(item);
  if (variants) {
    for (const v of variants) {
      fields.push(v.name || '', v.description || '');
    }
  }
  return fields.some((text) => text.toLowerCase().includes(query));
}

function buildShelfCard(item) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'shop-shelf-item';
  card.setAttribute('aria-label', `View ${item.name}`);

  const media = document.createElement('div');
  media.className = 'shop-shelf-media';
  const safeSrc = sanitizeImageSrc(item.image_url);
  if (safeSrc) {
    const img = document.createElement('img');
    img.className = 'shop-shelf-img';
    img.src = safeSrc;
    img.alt = item.name;
    img.loading = 'lazy';
    media.appendChild(img);
  }
  card.appendChild(media);

  const label = document.createElement('div');
  label.className = 'shop-shelf-label';
  const title = document.createElement('span');
  title.className = 'shop-shelf-name';
  title.textContent = item.name;

  const variants = getItemVariants(item);
  const hasPrice = item.frames_price !== null && item.frames_price !== undefined;
  const price = document.createElement('span');
  price.className = hasPrice ? 'shop-shelf-price' : 'shop-shelf-price is-na';
  if (!hasPrice) {
    price.textContent = 'N/A';
  } else if (variants) {
    price.textContent = `From ${item.frames_price}f`;
  } else {
    price.textContent = `${item.frames_price}f`;
  }

  label.appendChild(title);
  label.appendChild(price);
  card.appendChild(label);

  card.addEventListener('click', () => openOrderModal(item));
  return card;
}

function renderCatalog() {
  shopShelfTop.replaceChildren();
  shopShelfBottom.replaceChildren();
  const query = searchQuery.trim().toLowerCase();
  let visibleItems = shopState.items.filter((item) => {
    if (activeCategory !== 'all' && item.category !== activeCategory) {
      return false;
    }
    if (affordableOnly && !isItemAffordable(item)) {
      return false;
    }
    return matchesSearch(item, query);
  });

  if (sortMode === 'price-asc' || sortMode === 'price-desc') {
    const dir = sortMode === 'price-asc' ? 1 : -1;
    visibleItems = [...visibleItems].sort((a, b) => {
      const pa = getComparablePrice(a);
      const pb = getComparablePrice(b);
      if (pa === null && pb === null) {
        return 0;
      }
      if (pa === null) {
        return 1;
      }
      if (pb === null) {
        return -1;
      }
      return (pa - pb) * dir;
    });
  }

  const totalPages = Math.max(1, Math.ceil(visibleItems.length / ITEMS_PER_PAGE));
  if (currentPage > totalPages) {
    currentPage = totalPages;
  }
  if (currentPage < 1) {
    currentPage = 1;
  }
  if (shopPageLabel) {
    shopPageLabel.textContent = `${currentPage}/${totalPages}`;
  }
  if (shopPagePrev) {
    shopPagePrev.disabled = currentPage <= 1;
  }
  if (shopPageNext) {
    shopPageNext.disabled = currentPage >= totalPages;
  }

  if (!visibleItems.length) {
    shopEmptyNote.textContent = affordableOnly
      ? 'No items you can afford right now match these filters.'
      : 'No shop items match these filters.';
    shopEmptyNote.classList.remove('hidden');
    return;
  }

  shopEmptyNote.classList.add('hidden');
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = visibleItems.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  const topItems = pageItems.slice(0, 4);
  const bottomItems = pageItems.slice(4, 8);

  for (const item of topItems) {
    shopShelfTop.appendChild(buildShelfCard(item));
  }
  for (const item of bottomItems) {
    shopShelfBottom.appendChild(buildShelfCard(item));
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
  orderModalTitle.textContent = item.name;
  orderModalCategory.textContent = CATEGORY_LABELS[item.category] || item.category;

  const variants = getItemVariants(item);
  orderVariantSelect.replaceChildren();
  if (variants) {
    selectedVariantId = variants[0].id;
    for (const variant of variants) {
      const opt = document.createElement('option');
      opt.value = variant.id;
      const vp = variant.frames_price !== null && variant.frames_price !== undefined
        ? `${variant.frames_price} Frames`
        : 'N/A';
      opt.textContent = `${variant.name} — ${vp}`;
      orderVariantSelect.appendChild(opt);
    }
    orderVariantSelect.value = selectedVariantId;
    orderVariantWrap.classList.remove('hidden');
  } else {
    selectedVariantId = '';
    orderVariantWrap.classList.add('hidden');
  }

  updateOrderSummary();
  orderModal.classList.remove('hidden');
}

function closeOrderModal() {
  selectedOrderItem = null;
  selectedVariantId = '';
  orderModal.classList.add('hidden');
}

function updateOrderSummary() {
  if (!selectedOrderItem) {
    return;
  }
  const activeOption = getSelectedVariant() || selectedOrderItem;
  const hasPrice = activeOption.frames_price !== null && activeOption.frames_price !== undefined;
  const isBuyable = hasPrice && Boolean(activeOption.is_purchasable);
  const price = hasPrice ? Number(activeOption.frames_price) : null;

  orderModalPrice.textContent = hasPrice ? `${price} Frames` : 'N/A Frames';
  orderModalPrice.classList.toggle('is-na', !hasPrice);
  orderModalDesc.textContent = activeOption.description || selectedOrderItem.description || '';
  orderModalUsd.textContent = hasPrice ? `Value: ~$${(price / 10).toFixed(2)} USD` : 'Value: N/A';

  const safeSrc = sanitizeImageSrc(activeOption.image_url || selectedOrderItem.image_url);
  if (safeSrc) {
    orderModalImg.src = safeSrc;
    orderModalImg.alt = activeOption.name || selectedOrderItem.name;
    orderModalImg.classList.remove('hidden');
  } else {
    orderModalImg.removeAttribute('src');
    orderModalImg.classList.add('hidden');
  }

  const qty = Math.max(1, parseInt(orderQuantityInput.value, 10) || 1);
  if (!isBuyable) {
    orderModalSummary.textContent = 'Total: N/A — Coming Soon';
    confirmOrderBtn.disabled = true;
    confirmOrderBtn.textContent = 'N/A — Coming Soon';
    orderQuantityInput.disabled = true;
    orderDeliveryInput.disabled = true;
    return;
  }

  const total = qty * price;
  orderModalSummary.textContent = `Total: ${total} Frames ($${(total / 10).toFixed(2)} USD)`;
  orderQuantityInput.disabled = false;
  orderDeliveryInput.disabled = false;

  if (!shopState.yswsEligible) {
    confirmOrderBtn.disabled = true;
    confirmOrderBtn.textContent = 'YSWS Verification Required';
  } else if (shopState.framesBalance < total) {
    const missingFrames = total - shopState.framesBalance;
    const missingHours = (missingFrames / 50).toFixed(2);
    confirmOrderBtn.disabled = true;
    confirmOrderBtn.textContent = `Need ${missingFrames} more Frames (~${missingHours} hours)`;
  } else {
    confirmOrderBtn.disabled = false;
    confirmOrderBtn.textContent = 'Place Order';
  }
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
    if (shopCounterBalanceValue) {
      shopCounterBalanceValue.textContent = String(shopState.framesBalance);
    }

    if (selectedOrderItem) {
      const updatedSelected = shopState.items.find((item) => item.id === selectedOrderItem.id);
      if (!updatedSelected) {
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

const ORGANISER_SLACK_IDS = new Set(['U0BQFSHAV9T', 'U06LWHNLL3B', 'U081SNW7JUA']);

async function verifySessionAndLoad() {
  try {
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
    const slackId = typeof data.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
    const isOrganiser = data.role === 'admin' && ORGANISER_SLACK_IDS.has(slackId);
    if (!isOrganiser) {
      window.location.replace('/dashboard');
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

shopSearchInput.addEventListener('input', () => {
  searchQuery = shopSearchInput.value;
  currentPage = 1;
  renderCatalog();
});

shopCategorySelect.addEventListener('change', () => {
  activeCategory = shopCategorySelect.value || 'all';
  currentPage = 1;
  renderCatalog();
});

shopSortSelect.addEventListener('change', () => {
  sortMode = shopSortSelect.value || 'default';
  currentPage = 1;
  renderCatalog();
});

shopAffordableBtn.addEventListener('click', () => {
  affordableOnly = !affordableOnly;
  currentPage = 1;
  shopAffordableBtn.classList.toggle('is-active', affordableOnly);
  shopAffordableBtn.setAttribute('aria-pressed', String(affordableOnly));
  renderCatalog();
});

if (shopPagePrev) {
  shopPagePrev.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderCatalog();
    }
  });
}

if (shopPageNext) {
  shopPageNext.addEventListener('click', () => {
    currentPage += 1;
    renderCatalog();
  });
}

orderQuantityInput.addEventListener('input', updateOrderSummary);
orderVariantSelect.addEventListener('change', () => {
  selectedVariantId = orderVariantSelect.value;
  updateOrderSummary();
});
cancelOrderBtn.addEventListener('click', closeOrderModal);
if (closeOrderModalBtn) {
  closeOrderModalBtn.addEventListener('click', closeOrderModal);
}
orderModal.addEventListener('click', (event) => {
  if (event.target === orderModal) {
    closeOrderModal();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !orderModal.classList.contains('hidden')) {
    closeOrderModal();
  }
});

orderForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selectedOrderItem) {
    return;
  }
  confirmOrderBtn.disabled = true;
  clearBanner();
  try {
    const payload = {
      item_id: selectedOrderItem.id,
      quantity: Number(orderQuantityInput.value),
      delivery_info: orderDeliveryInput.value.trim()
    };
    if (selectedVariantId) {
      payload.variant_id = selectedVariantId;
    }
    const res = await fetch('/auth/shop/orders', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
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
