(() => {
  const CATEGORY_LABELS = {
    grant: 'Grant',
    stickers: 'Stickers',
    'physical-items': 'Physical Items',
    license: 'Software License',
    game: 'Game Key',
    other: 'Other'
  };
  const ITEMS_PER_PAGE = 8;

  const sanitizeImageSrc = (rawUrl) => {
    if (typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (/^\/assets\/[a-zA-Z0-9_\/-]+\.(png|jpg|jpeg|webp|svg|gif)$/.test(trimmed)) {
      return trimmed.startsWith('/assets/shop/') ? `${trimmed}?v=3` : trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
        return parsed.toString();
      }
    } catch {}
    return '';
  };

  const overlay = document.getElementById('worldShopOverlay');
  const panelEl = document.getElementById('worldShopPanel');
  if (!overlay || !panelEl) return;

  const backBtn = document.getElementById('worldShopBackBtn');
  const banner = document.getElementById('worldShopBanner');
  const shelfTop = document.getElementById('worldShopShelfTop');
  const shelfBottom = document.getElementById('worldShopShelfBottom');
  const balanceVal = document.getElementById('worldShopBalance');
  const pagePrev = document.getElementById('worldShopPrev');
  const pageNext = document.getElementById('worldShopNext');
  const pageLabel = document.getElementById('worldShopPageLabel');
  const searchInput = document.getElementById('worldShopSearch');
  const catSelect = document.getElementById('worldShopCategory');
  const sortSelect = document.getElementById('worldShopSort');
  const affordBtn = document.getElementById('worldShopAffordable');
  const emptyNote = document.getElementById('worldShopEmpty');

  const modal = document.getElementById('worldShopModal');
  const modalCat = document.getElementById('worldShopModalCat');
  const modalPrice = document.getElementById('worldShopModalPrice');
  const modalClose = document.getElementById('worldShopModalClose');
  const modalImg = document.getElementById('worldShopModalImg');
  const modalTitle = document.getElementById('worldShopModalTitle');
  const modalDesc = document.getElementById('worldShopModalDesc');
  const modalVariantWrap = document.getElementById('worldShopVariantWrap');
  const modalVariantSelect = document.getElementById('worldShopVariantSelect');
  const modalSummary = document.getElementById('worldShopSummary');
  const modalQty = document.getElementById('worldShopQty');
  const modalDelivery = document.getElementById('worldShopDelivery');
  const modalForm = document.getElementById('worldShopForm');
  const modalSubmit = document.getElementById('worldShopSubmit');
  const modalCancel = document.getElementById('worldShopCancel');

  let state = { framesBalance: 0, yswsEligible: false, items: [] };
  let activeCategory = 'all';
  let searchQuery = '';
  let sortMode = 'default';
  let affordableOnly = false;
  let currentPage = 1;
  let selectedItem = null;
  let selectedVariantId = '';
  let onCloseCallback = null;
  let isOpen = false;
  let loading = false;
  let pendingReload = false;
  let shopEventSource = null;

  const getVariants = (item) => (Array.isArray(item?.variants) && item.variants.length > 0 ? item.variants : null);
  const getSelectedVariant = () => {
    const vars = getVariants(selectedItem);
    if (!vars) return null;
    return vars.find((v) => v.id === selectedVariantId) || vars[0] || null;
  };

  const showBanner = (msg, isError = false) => {
    if (!banner) return;
    banner.textContent = msg;
    banner.classList.toggle('is-error', isError);
    banner.classList.remove('hidden');
  };

  const clearBanner = () => {
    if (banner) banner.classList.add('hidden');
  };

  const isAffordable = (item) => {
    const vars = getVariants(item);
    if (vars) {
      return vars.some((v) => v.is_purchasable && v.frames_price !== null && v.frames_price !== undefined && Number(v.frames_price) <= state.framesBalance);
    }
    return Boolean(item.is_purchasable) && item.frames_price !== null && item.frames_price !== undefined && Number(item.frames_price) <= state.framesBalance;
  };

  const updateOrderSummary = () => {
    if (!selectedItem) return;
    const opt = getSelectedVariant() || selectedItem;
    const hasPrice = opt.frames_price !== null && opt.frames_price !== undefined;
    const buyable = hasPrice && Boolean(opt.is_purchasable);
    const price = hasPrice ? Number(opt.frames_price) : null;

    modalPrice.textContent = hasPrice ? `${price} Frames` : 'N/A';
    modalDesc.textContent = opt.description || selectedItem.description || '';

    const src = sanitizeImageSrc(opt.image_url || selectedItem.image_url);
    if (src) {
      modalImg.src = src;
      modalImg.alt = opt.name || selectedItem.name;
      modalImg.classList.remove('hidden');
    } else {
      modalImg.removeAttribute('src');
      modalImg.classList.add('hidden');
    }

    const qty = Math.max(1, parseInt(modalQty.value, 10) || 1);
    if (!buyable) {
      modalSummary.textContent = 'Total: N/A — Coming Soon';
      modalSubmit.disabled = true;
      modalSubmit.textContent = 'Coming Soon';
      modalQty.disabled = true;
      modalDelivery.disabled = true;
      return;
    }

    const total = qty * price;
    modalSummary.textContent = `Total: ${total} Frames ($${(total / 10).toFixed(2)} USD)`;
    modalQty.disabled = false;
    modalDelivery.disabled = false;

    if (!state.yswsEligible) {
      modalSubmit.disabled = true;
      modalSubmit.textContent = 'YSWS Required';
    } else if (state.framesBalance < total) {
      const missing = total - state.framesBalance;
      modalSubmit.disabled = true;
      modalSubmit.textContent = `Need ${missing} more Frames (~${(missing / 50).toFixed(2)}h)`;
    } else {
      modalSubmit.disabled = false;
      modalSubmit.textContent = 'Place Order';
    }
  };

  const openModal = (item) => {
    selectedItem = item;
    modalQty.value = '1';
    modalDelivery.value = '';
    modalTitle.textContent = item.name;
    modalCat.textContent = CATEGORY_LABELS[item.category] || item.category;

    const vars = getVariants(item);
    modalVariantSelect.replaceChildren();
    if (vars) {
      selectedVariantId = vars[0].id;
      for (const v of vars) {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = `${v.name} — ${v.frames_price !== null && v.frames_price !== undefined ? `${v.frames_price} Frames` : 'N/A'}`;
        modalVariantSelect.appendChild(opt);
      }
      modalVariantSelect.value = selectedVariantId;
      modalVariantWrap.classList.remove('hidden');
    } else {
      selectedVariantId = '';
      modalVariantWrap.classList.add('hidden');
    }

    updateOrderSummary();
    modal.classList.remove('hidden');
  };

  const closeModal = () => {
    selectedItem = null;
    selectedVariantId = '';
    modal.classList.add('hidden');
  };

  const buildCard = (item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'world-shop-item';
    btn.setAttribute('aria-label', `View ${item.name}`);

    const media = document.createElement('div');
    media.className = 'world-shop-media';
    const src = sanitizeImageSrc(item.image_url);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = item.name;
      img.loading = 'lazy';
      media.appendChild(img);
    }
    btn.appendChild(media);

    const label = document.createElement('div');
    label.className = 'world-shop-label';
    const name = document.createElement('span');
    name.className = 'world-shop-name';
    name.textContent = item.name;
    const price = document.createElement('span');
    const vars = getVariants(item);
    const hasPrice = item.frames_price !== null && item.frames_price !== undefined;
    price.className = hasPrice ? 'world-shop-price' : 'world-shop-price is-na';
    price.textContent = !hasPrice ? 'N/A' : vars ? `From ${item.frames_price}f` : `${item.frames_price}f`;
    label.appendChild(name);
    label.appendChild(price);
    btn.appendChild(label);

    btn.addEventListener('click', () => openModal(item));
    return btn;
  };

  const render = () => {
    shelfTop.replaceChildren();
    shelfBottom.replaceChildren();
    const q = searchQuery.trim().toLowerCase();
    let list = state.items.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (affordableOnly && !isAffordable(item)) return false;
      if (!q) return true;
      const fields = [item.name || '', item.description || '', CATEGORY_LABELS[item.category] || item.category || ''];
      const vars = getVariants(item);
      if (vars) for (const v of vars) fields.push(v.name || '', v.description || '');
      return fields.some((f) => f.toLowerCase().includes(q));
    });

    if (sortMode === 'price-asc' || sortMode === 'price-desc') {
      const dir = sortMode === 'price-asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        const pa = a.frames_price !== null && a.frames_price !== undefined ? Number(a.frames_price) : null;
        const pb = b.frames_price !== null && b.frames_price !== undefined ? Number(b.frames_price) : null;
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return (pa - pb) * dir;
      });
    }

    const totalPages = Math.max(1, Math.ceil(list.length / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;
    pageLabel.textContent = `${currentPage}/${totalPages}`;
    pagePrev.disabled = currentPage <= 1;
    pageNext.disabled = currentPage >= totalPages;

    if (!list.length) {
      emptyNote.textContent = affordableOnly ? 'No affordable items match these filters.' : 'No shop items match these filters.';
      emptyNote.classList.remove('hidden');
      return;
    }
    emptyNote.classList.add('hidden');
    const slice = list.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
    for (const item of slice.slice(0, 4)) shelfTop.appendChild(buildCard(item));
    for (const item of slice.slice(4, 8)) shelfBottom.appendChild(buildCard(item));
  };

  const loadShop = async () => {
    if (loading) {
      pendingReload = true;
      return;
    }
    loading = true;
    try {
      const res = await fetch('/auth/shop', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load shop.');
      const data = await res.json();
      state = {
        framesBalance: Number(data.framesBalance || 0),
        yswsEligible: Boolean(data.yswsEligible),
        items: Array.isArray(data.items) ? data.items : []
      };
      balanceVal.textContent = `Frames: ${state.framesBalance}`;
      render();
      if (selectedItem) {
        const refreshed = state.items.find((i) => i.id === selectedItem.id);
        if (!refreshed) closeModal();
        else {
          selectedItem = refreshed;
          updateOrderSummary();
        }
      }
    } catch (err) {
      showBanner(err.message || 'Could not load shop.', true);
    } finally {
      loading = false;
      if (pendingReload) {
        pendingReload = false;
        loadShop();
      }
    }
  };

  const startShopStream = () => {
    if (shopEventSource || typeof EventSource !== 'function') return;
    const es = new EventSource('/auth/shop/stream', { withCredentials: true });
    es.addEventListener('shop_sync', () => {
      if (isOpen) {
        loadShop();
      }
    });
    shopEventSource = es;
  };

  const stopShopStream = () => {
    if (!shopEventSource) return;
    try {
      shopEventSource.close();
    } catch {}
    shopEventSource = null;
  };

  window.addEventListener('beforeunload', stopShopStream);

  const open = (onClose) => {
    if (isOpen) return;
    isOpen = true;
    onCloseCallback = typeof onClose === 'function' ? onClose : null;
    clearBanner();
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    panelEl.classList.remove('hidden');
    panelEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-shop-open');
    window.requestAnimationFrame(() => overlay.classList.add('is-open'));
    loadShop();
    startShopStream();
  };

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    stopShopStream();
    closeModal();
    clearBanner();
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    panelEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-shop-open');
    window.setTimeout(() => {
      if (!isOpen) {
        overlay.classList.add('hidden');
        panelEl.classList.add('hidden');
      }
    }, 360);
    if (onCloseCallback) {
      const fn = onCloseCallback;
      onCloseCallback = null;
      fn();
    }
  };

  backBtn.addEventListener('click', close);
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    currentPage = 1;
    render();
  });
  catSelect.addEventListener('change', () => {
    activeCategory = catSelect.value || 'all';
    currentPage = 1;
    render();
  });
  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value || 'default';
    currentPage = 1;
    render();
  });
  affordBtn.addEventListener('click', () => {
    affordableOnly = !affordableOnly;
    currentPage = 1;
    affordBtn.classList.toggle('is-active', affordableOnly);
    affordBtn.setAttribute('aria-pressed', String(affordableOnly));
    render();
  });
  pagePrev.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      render();
    }
  });
  pageNext.addEventListener('click', () => {
    currentPage += 1;
    render();
  });

  modalQty.addEventListener('input', updateOrderSummary);
  modalVariantSelect.addEventListener('change', () => {
    selectedVariantId = modalVariantSelect.value;
    updateOrderSummary();
  });
  modalClose.addEventListener('click', closeModal);
  modalCancel.addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!modal.classList.contains('hidden')) closeModal();
    else if (isOpen) close();
  });

  modalForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!selectedItem) return;
    modalSubmit.disabled = true;
    clearBanner();
    try {
      const payload = {
        item_id: selectedItem.id,
        quantity: Number(modalQty.value),
        delivery_info: modalDelivery.value.trim()
      };
      if (selectedVariantId) payload.variant_id = selectedVariantId;
      const res = await fetch('/auth/shop/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not place order.');
      closeModal();
      showBanner(`Order #${body.order.id} placed for ${body.order.item_name}!`);
      await loadShop();
    } catch (err) {
      showBanner(err.message || 'Could not place order.', true);
    } finally {
      modalSubmit.disabled = false;
    }
  });

  window.worldShopOverlay = { open, close, isOpen: () => isOpen };
})();
