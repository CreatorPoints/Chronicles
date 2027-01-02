const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const worldScene = document.getElementById('worldScene');
const worldCamera = document.getElementById('worldCamera') || worldScene;
const worldLoader = document.getElementById('worldLoader');
const worldLoaderStatus = document.getElementById('worldLoaderStatus');
const worldLoaderFill = document.getElementById('worldLoaderFill');
const worldExploreBtn = document.getElementById('worldExploreBtn');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);
const ORGANISER_SLACK_IDS = new Set(['U0BQFSHAV9T', 'U06LWHNLL3B', 'U081SNW7JUA']);
const WORLD_W = 9600;
const WORLD_H = 1080;
const TILE_W = 1920;
const TILE_COUNT = 5;
const TILE_CULL_PAD = 160;
const MASK_SCALE = 8;
const MASK_W = Math.floor(WORLD_W / MASK_SCALE);
const MASK_H = Math.floor(WORLD_H / MASK_SCALE);
const MASK_TILE_W = Math.floor(TILE_W / MASK_SCALE);

const TILE_MANIFEST = {
  sky: [0, 1, 2, 3, 4],
  cloud: [0, 1, 2, 3, 4],
  sea: [0],
  'layer-3': [1, 2, 3, 4],
  'layer-2': [1, 2, 3, 4],
  'layer-1': [0, 1, 2, 3],
  'layer-0': [1, 2, 3, 4],
  'village-v2': [3, 4],
  land: [0, 1, 2, 3, 4]
};

const LAYER_LABELS = {
  sky: 'Painting the sky...',
  cloud: 'Drifting the clouds...',
  sea: 'Raising the sea...',
  'layer-3': 'Layering the deep woods...',
  'layer-2': 'Sprouting the back woods...',
  'layer-1': 'Planting the trees...',
  'layer-0': 'Growing the distant forest...',
  'village-v2': 'Building the village...',
  land: 'Shaping the island...'
};

function padTwo(value) {
  return String(value).padStart(2, '0');
}

function computeIstCountdown(nowMs) {
  const remainingMs = Math.max(0, LAUNCH_UTC_MS - nowMs);
  return {
    days: Math.floor(remainingMs / 86400000),
    hours: Math.floor((remainingMs % 86400000) / 3600000),
    minutes: Math.floor((remainingMs % 3600000) / 60000),
    seconds: Math.floor((remainingMs % 60000) / 1000)
  };
}

function renderCountdown() {
  if (!countdownDays || !countdownHours || !countdownMinutes || !countdownSeconds) {
    return;
  }
  const parts = computeIstCountdown(Date.now());
  countdownDays.textContent = String(parts.days);
  countdownHours.textContent = padTwo(parts.hours);
  countdownMinutes.textContent = padTwo(parts.minutes);
  countdownSeconds.textContent = padTwo(parts.seconds);
}

function startCountdownLoop() {
  renderCountdown();
  setInterval(renderCountdown, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderCountdown();
    }
  });
}

function setLoaderProgress(text, fraction) {
  if (worldLoaderStatus) {
    worldLoaderStatus.textContent = text;
  }
  if (worldLoaderFill) {
    const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
    worldLoaderFill.style.width = `${pct}%`;
  }
}

function loadImageAsset(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function buildWalkableMaskFromTiles(landTiles) {
  if (!landTiles.length) return null;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  for (let i = 0; i < landTiles.length; i += 1) {
    const entry = landTiles[i];
    if (entry && entry.img) {
      ctx.drawImage(entry.img, entry.index * MASK_TILE_W, 0, MASK_TILE_W, MASK_H);
    }
  }
  const { data } = ctx.getImageData(0, 0, MASK_W, MASK_H);
  const totalPx = MASK_W * MASK_H;
  const mask = new Uint8Array(totalPx);
  for (let i = 0; i < totalPx; i += 1) {
    const p = i * 4;
    if (data[p + 3] < 180) {
      mask[i] = 0;
      continue;
    }
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    mask[i] = (b > 130 && b > r + 40 && g > r + 30) ? 0 : 1;
  }
  canvas.width = 0;
  canvas.height = 0;
  return mask;
}

async function preloadWorldTiles() {
  const jobs = [];
  for (const [layer, indices] of Object.entries(TILE_MANIFEST)) {
    for (const index of indices) {
      jobs.push({ layer, index, url: `/assets/world/tiles/${layer}/${index}.webp`, label: LAYER_LABELS[layer] || 'Loading world...' });
    }
  }
  jobs.push({ layer: '_extra', index: 0, url: '/assets/world/bg-static/ground-extras.webp', label: 'Growing the grass...' });
  jobs.push({ layer: '_extra', index: 1, url: '/assets/orpheus-walk-v4.webp?v=1', label: 'Waking Orpheus...' });
  jobs.push({ layer: '_extra', index: 2, url: '/assets/world/bg-static/world-shop.webp', label: 'Opening the shop...' });
  jobs.push({ layer: '_extra', index: 3, url: '/assets/world/bg-static/palm-tree-sway.webp', label: 'Stirring the sea breeze...' });

  const total = jobs.length;
  let done = 0;
  const landTiles = [];
  setLoaderProgress('Loading world tiles...', 0.06);

  await Promise.all(jobs.map(async (job) => {
    const img = await loadImageAsset(job.url);
    if (job.layer === 'land' && img) {
      landTiles.push({ index: job.index, img });
    }
    done += 1;
    setLoaderProgress(job.label, done / total);
  }));

  setLoaderProgress('Building terrain collision...', 0.98);
  const walkableMask = buildWalkableMaskFromTiles(landTiles);
  setLoaderProgress('Explore', 1);
  return { walkableMask };
}

function mountTileLayers(scene) {
  const hosts = scene.querySelectorAll('[data-tile-layer]');
  const tiledLayers = [];
  for (const host of hosts) {
    const name = host.dataset.tileLayer;
    const indices = TILE_MANIFEST[name] || [];
    const frag = document.createDocumentFragment();
    const tiles = [];
    for (const idx of indices) {
      const img = document.createElement('img');
      img.src = `/assets/world/tiles/${name}/${idx}.webp`;
      img.alt = '';
      img.decoding = 'async';
      img.className = 'world-tile-img';
      frag.appendChild(img);
      tiles.push({ el: img, idx, visible: true });
    }
    host.appendChild(frag);
    tiledLayers.push({ el: host, name, speed: Number(host.dataset.speed || 1), lastX: NaN, tiles });
  }
  return tiledLayers;
}

function initWorldController(walkableMask) {
  if (!worldScene) return;
  const tiledLayers = mountTileLayers(worldScene);
  const extraLayers = Array.from(worldScene.querySelectorAll('[data-speed]:not([data-tile-layer])')).map((el) => ({
    el,
    speed: Number(el.dataset.speed || 1),
    lastX: NaN,
    tiles: null
  }));
  const layers = tiledLayers.concat(extraLayers);
  const orpheus = worldScene.querySelector('.world-orpheus');
  const sprite = orpheus ? orpheus.querySelector('.world-orpheus-sprite') : null;
  if (!layers.length || !orpheus || !sprite) return;

  let vw = window.innerWidth || 1280;
  let vh = window.innerHeight || WORLD_H;
  let tilePxW = Math.max(1, Math.round(vh * (TILE_W / WORLD_H)));
  let totalLayerPxW = tilePxW * TILE_COUNT;
  let scale = tilePxW / TILE_W;
  let maxCamX = Math.max(0, totalLayerPxW - vw);
  let halfSpriteW = (orpheus.offsetWidth || 140) * 0.5;
  let spriteH = orpheus.offsetHeight || 168;

  const syncTileGeometry = () => {
    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      layer.el.style.width = `${totalLayerPxW}px`;
      if (layer.tiles) {
        const overlap = layer.name === 'cloud' ? 0 : 1;
        for (let j = 0; j < layer.tiles.length; j += 1) {
          const tile = layer.tiles[j];
          tile.el.style.left = `${tile.idx * tilePxW}px`;
          tile.el.style.width = `${tile.idx < TILE_COUNT - 1 ? tilePxW + overlap : tilePxW}px`;
        }
      }
    }
  };

  const syncMetrics = () => {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || WORLD_H;
    tilePxW = Math.max(1, Math.round(vh * (TILE_W / WORLD_H)));
    totalLayerPxW = tilePxW * TILE_COUNT;
    scale = tilePxW / TILE_W;
    maxCamX = Math.max(0, totalLayerPxW - vw);
    halfSpriteW = (orpheus.offsetWidth || 140) * 0.5;
    spriteH = orpheus.offsetHeight || 168;
    syncTileGeometry();
  };

  syncTileGeometry();

  const isTyping = (target) => {
    const tag = target?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  };

  const clampCam = (val) => (val < 0 ? 0 : val > maxCamX ? maxCamX : val);

  const isCellWalkable = (wx, wy) => {
    if (wx < 560 || wx > WORLD_W - 80 || wy < 790 || wy > WORLD_H - 16) {
      return false;
    }
    if (wx >= 6825 && wx <= 7655 && wy <= 872) {
      return false;
    }
    if (!walkableMask) return true;
    const mx = (wx / MASK_SCALE) | 0;
    const my = (wy / MASK_SCALE) | 0;
    if (mx < 0 || mx >= MASK_W || my < 0 || my >= MASK_H) {
      return false;
    }
    return walkableMask[my * MASK_W + mx] === 1;
  };

  const isWalkable = (wx, wy, dir) => {
    const footCenterX = wx + dir * 22;
    return (
      isCellWalkable(footCenterX - 64, wy) &&
      isCellWalkable(footCenterX, wy) &&
      isCellWalkable(footCenterX + 64, wy) &&
      isCellWalkable(footCenterX - 64, wy - 20) &&
      isCellWalkable(footCenterX + 64, wy - 20)
    );
  };

  const isIntroActive = () => document.body.classList.contains('is-intro-active');
  const isShopOpen = () => document.body.classList.contains('is-shop-open');
  const isWorldLocked = () => isIntroActive() || isShopOpen();

  const keys = new Set();
  let playerX = 1280;
  let playerY = 920;
  let facing = 1;
  let isWalking = false;
  let walkSpeedX = 360;
  let visibilityX = WORLD_W;
  let teleportEnabled = false;
  let cheatPopup = null;

  const visibilityTrack = document.createElement('div');
  visibilityTrack.className = 'world-pano-layer hidden';
  visibilityTrack.dataset.speed = '1.00';
  const visibilityShadow = document.createElement('div');
  visibilityShadow.className = 'world-visibility-shadow';
  visibilityTrack.appendChild(visibilityShadow);
  worldCamera.appendChild(visibilityTrack);
  layers.push({ el: visibilityTrack, speed: 1, lastX: NaN, tiles: null });

  const applyVisibilityX = (val) => {
    visibilityX = Math.max(0, Math.min(WORLD_W, Math.round(val)));
    if (visibilityX >= WORLD_W) {
      visibilityTrack.classList.add('hidden');
      return;
    }
    visibilityTrack.classList.remove('hidden');
    const leftPct = (visibilityX / WORLD_W) * 100;
    visibilityShadow.style.left = `${leftPct.toFixed(4)}%`;
  };

  if (!isWalkable(playerX, playerY, facing)) {
    playerX = 1400;
    playerY = 940;
  }

  let targetCamX = clampCam(playerX * scale - vw * 0.5);
  let currentCamX = targetCamX;
  let manualPan = false;
  let dragging = false;
  let lastPointerX = 0;
  let rafId = 0;
  let resizeRafId = 0;
  let lastTs = 0;
  let lastScreenX = NaN;
  let lastScreenY = NaN;
  let lastFacing = 0;
  let lastWalking = false;
  let lastLogicX = NaN;
  let lastLogicY = NaN;

  const SHOP_X = 6815;
  const SHOP_Y = 354;
  const SHOP_WORLD_W = 849;
  const SHOP_WORLD_H = 513;
  const SHOP_TARGET_X = SHOP_X + SHOP_WORLD_W * 0.5;
  const SHOP_TARGET_Y = SHOP_Y + SHOP_WORLD_H * 0.5;
  const SHOP_SPEED = 1.00;
  const SHOP_ARRIVE_HALF_W = SHOP_WORLD_W * 0.42;
  const SHOP_RESET_HALF_W = SHOP_WORLD_W * 0.65;
  const SHOP_TRIGGER_MAX_Y = 920;
  let shopDismissed = false;
  const shopPanelEl = document.getElementById('worldShopPanel');

  const layoutVillageShop = () => {
    const shopOffsetX = Math.round(-(currentCamX * SHOP_SPEED));
    const shopScreenX = shopOffsetX + SHOP_TARGET_X * scale;
    const shopScreenY = SHOP_TARGET_Y * scale;
    const zoomScale = Math.max(1.15, Math.min(2.4, Math.min((vw * 0.88) / (SHOP_WORLD_W * scale), (vh * 0.80) / (SHOP_WORLD_H * scale))));
    const desiredCenterX = vw * 0.5;
    const desiredCenterY = vh * 0.53;
    const minTx = vw - vw * zoomScale;
    const minTy = vh - vh * zoomScale;
    const tx = Math.min(0, Math.max(minTx, desiredCenterX - shopScreenX * zoomScale));
    const ty = Math.min(0, Math.max(minTy, desiredCenterY - shopScreenY * zoomScale));
    if (shopPanelEl) {
      shopPanelEl.style.left = `${shopOffsetX + SHOP_X * scale}px`;
      shopPanelEl.style.top = `${SHOP_Y * scale}px`;
      shopPanelEl.style.width = `${SHOP_WORLD_W * scale}px`;
      shopPanelEl.style.height = `${SHOP_WORLD_H * scale}px`;
    }
    worldCamera.style.transformOrigin = '0 0';
    worldCamera.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${zoomScale.toFixed(4)})`;
  };

  const SHOP_PATH_WAYPOINTS = [
    [2200, 862], [2400, 865], [2600, 871], [2800, 870], [3000, 862],
    [3200, 860], [3400, 872], [3600, 904], [3800, 951], [4000, 956],
    [4200, 933], [4400, 919], [4600, 901], [4800, 882], [5000, 883],
    [5200, 871], [5400, 877], [5600, 888], [5800, 891], [6000, 920],
    [6200, 922], [6400, 928], [6600, 935], [6800, 936], [7000, 948],
    [7200, 957], [7240, 898]
  ];

  const pathGuideLayer = document.createElement('div');
  pathGuideLayer.className = 'world-pano-layer world-path-guide hidden';
  pathGuideLayer.dataset.speed = '1.00';
  const landLayerEl = worldCamera.querySelector('[data-tile-layer="land"]');
  if (landLayerEl && landLayerEl.nextSibling) {
    worldCamera.insertBefore(pathGuideLayer, landLayerEl.nextSibling);
  } else {
    worldCamera.appendChild(pathGuideLayer);
  }
  layers.push({ el: pathGuideLayer, speed: 1, lastX: NaN, tiles: null });

  let shopGuideActive = false;
  let lastGuideIdx = -1;
  const ARROW_SPACING = 95;

  const sampleShopPath = (px, py) => {
    const startPts = [];
    if (px < SHOP_PATH_WAYPOINTS[0][0]) {
      startPts.push([px, py], [SHOP_PATH_WAYPOINTS[0][0], SHOP_PATH_WAYPOINTS[0][1]]);
      for (let i = 1; i < SHOP_PATH_WAYPOINTS.length; i += 1) {
        startPts.push(SHOP_PATH_WAYPOINTS[i]);
      }
    } else if (px <= SHOP_TARGET_X) {
      let idx = 0;
      let best = Infinity;
      for (let i = 0; i < SHOP_PATH_WAYPOINTS.length; i += 1) {
        const d = Math.abs(SHOP_PATH_WAYPOINTS[i][0] - px);
        if (d < best) {
          best = d;
          idx = i;
        }
      }
      startPts.push([px, py]);
      for (let i = idx; i < SHOP_PATH_WAYPOINTS.length; i += 1) {
        if (SHOP_PATH_WAYPOINTS[i][0] >= px - 20) {
          startPts.push(SHOP_PATH_WAYPOINTS[i]);
        }
      }
    } else {
      startPts.push([px, py], [SHOP_TARGET_X, 950], [SHOP_TARGET_X, 898]);
    }
    return startPts;
  };

  const renderPathArrows = (px, py) => {
    pathGuideLayer.replaceChildren();
    const pts = sampleShopPath(px, py);
    if (pts.length < 2) return;
    const frag = document.createDocumentFragment();
    let carry = ARROW_SPACING * 0.6;
    let arrowIdx = 0;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1) continue;
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 45;
      let dist = carry;
      while (dist <= segLen) {
        const t = dist / segLen;
        const ax = x1 + dx * t;
        const ay = y1 + dy * t;
        const el = document.createElement('div');
        el.className = 'world-path-arrow';
        el.style.left = `${((ax / WORLD_W) * 100).toFixed(4)}%`;
        el.style.top = `${((ay / WORLD_H) * 100).toFixed(4)}%`;
        el.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
        el.style.animationDelay = `${((arrowIdx % 10) * 0.14).toFixed(2)}s`;
        frag.appendChild(el);
        arrowIdx += 1;
        dist += ARROW_SPACING;
      }
      carry = dist - segLen;
    }
    pathGuideLayer.appendChild(frag);
  };

  const hideShopGuide = () => {
    shopGuideActive = false;
    lastGuideIdx = -1;
    pathGuideLayer.classList.add('hidden');
    pathGuideLayer.replaceChildren();
  };

  const openVillageShop = () => {
    if (!window.worldShopOverlay || typeof window.worldShopOverlay.open !== 'function') return;
    if (isShopOpen() || isIntroActive()) return;
    hideShopGuide();
    keys.clear();
    isWalking = false;
    manualPan = false;
    dragging = false;
    worldScene.classList.remove('is-dragging');
    targetCamX = clampCam(SHOP_TARGET_X * scale - vw * 0.5);
    currentCamX = targetCamX;
    if (playerX >= SHOP_X - 80) {
      playerX = SHOP_X - 110;
      facing = 1;
    }
    for (let i = 0; i < layers.length; i += 1) {
      layers[i].lastX = NaN;
    }
    lastScreenX = NaN;
    lastScreenY = NaN;
    render();
    layoutVillageShop();
    window.worldShopOverlay.open(() => {
      shopDismissed = true;
      worldCamera.style.transform = '';
    });
  };

  const getShopScreenDeltaX = (px) => {
    return (SHOP_TARGET_X - px) * scale;
  };

  const updateShopGuide = (px, py = playerY) => {
    const deltaX = getShopScreenDeltaX(px);
    const absWorldDist = Math.abs(deltaX) / Math.max(0.01, scale);
    if (absWorldDist > SHOP_RESET_HALF_W || py > SHOP_TRIGGER_MAX_Y + 40) {
      shopDismissed = false;
    }
    if (absWorldDist <= SHOP_ARRIVE_HALF_W && py <= SHOP_TRIGGER_MAX_Y) {
      hideShopGuide();
      if (!shopDismissed && !isShopOpen() && !isIntroActive()) {
        openVillageShop();
      }
      return;
    }
    if (!shopGuideActive) return;
    const guideBucket = Math.floor(px / 70) * 100 + Math.floor(py / 40);
    if (guideBucket !== lastGuideIdx) {
      lastGuideIdx = guideBucket;
      renderPathArrows(px, py);
    }
    pathGuideLayer.classList.remove('hidden');
  };

  window.worldShopGuide = {
    show: () => {
      const absWorldDist = Math.abs(getShopScreenDeltaX(playerX)) / Math.max(0.01, scale);
      if (absWorldDist <= SHOP_ARRIVE_HALF_W && playerY <= SHOP_TRIGGER_MAX_Y) {
        shopDismissed = false;
        openVillageShop();
        return;
      }
      shopGuideActive = true;
      lastGuideIdx = -1;
      for (let i = 0; i < layers.length; i += 1) {
        layers[i].lastX = NaN;
      }
      render();
      updateShopGuide(playerX, playerY);
    },
    hide: hideShopGuide
  };

  const hasAudio = Boolean(window.worldAudio && typeof window.worldAudio.update === 'function');
  const hasGrass = Boolean(window.worldGrass && typeof window.worldGrass.update === 'function');
  const hasJoystick = Boolean(window.worldJoystick && typeof window.worldJoystick.getVector === 'function');

  const updateTileVisibility = (layer, offsetX) => {
    const tiles = layer.tiles;
    if (!tiles) return;
    const minVisible = -TILE_CULL_PAD;
    const maxVisible = vw + TILE_CULL_PAD;
    for (let j = 0; j < tiles.length; j += 1) {
      const tile = tiles[j];
      const left = offsetX + tile.idx * tilePxW;
      const right = left + tilePxW;
      const show = right >= minVisible && left <= maxVisible;
      if (show !== tile.visible) {
        tile.visible = show;
        tile.el.style.display = show ? '' : 'none';
      }
    }
  };

  const render = () => {
    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      const offsetX = Math.round(-(currentCamX * layer.speed));
      if (offsetX !== layer.lastX) {
        layer.lastX = offsetX;
        layer.el.style.transform = `translate3d(${offsetX}px, 0, 0)`;
        updateTileVisibility(layer, offsetX);
      }
    }
    const screenX = Math.round((playerX * scale - halfSpriteW) * 10) * 0.1;
    const screenY = Math.round((playerY * scale - spriteH) * 10) * 0.1;
    if (screenX !== lastScreenX || screenY !== lastScreenY) {
      lastScreenX = screenX;
      lastScreenY = screenY;
      orpheus.style.transform = `translate3d(${screenX}px, ${screenY}px, 0)`;
    }
    if (facing !== lastFacing) {
      lastFacing = facing;
      sprite.style.transform = `scaleX(${facing})`;
    }
    if (isWalking !== lastWalking) {
      lastWalking = isWalking;
      orpheus.classList.toggle('is-walking', isWalking);
    }
    if (playerX !== lastLogicX || playerY !== lastLogicY) {
      const xChanged = playerX !== lastLogicX;
      lastLogicX = playerX;
      lastLogicY = playerY;
      if (xChanged && hasAudio) {
        window.worldAudio.update(playerX);
      }
      updateShopGuide(playerX, playerY);
      if (hasGrass) {
        window.worldGrass.update(playerX, playerY);
      }
    }
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  };

  const updateIntroZoomOrigin = () => {
    const focusX = Math.max(0, Math.min(vw, currentCamX * -1 + playerX * scale));
    const focusY = Math.max(0, Math.min(vh, playerY * scale - spriteH * 0.55));
    worldCamera.style.transformOrigin = `${Math.round(focusX)}px ${Math.round(focusY)}px`;
  };

  let wasIntroActive = false;

  const applyIntroState = () => {
    const active = isIntroActive();
    if (active === wasIntroActive) return;
    wasIntroActive = active;
    if (active) {
      keys.clear();
      isWalking = false;
      manualPan = false;
      dragging = false;
      worldScene.classList.remove('is-dragging');
      facing = -1;
      if (isWalkable(820, 920, -1)) {
        playerX = 820;
        playerY = 920;
      }
      targetCamX = clampCam(playerX * scale - vw * 0.5);
      currentCamX = targetCamX;
      lastScreenX = NaN;
      lastScreenY = NaN;
      render();
      updateIntroZoomOrigin();
    } else if (!isShopOpen()) {
      updateIntroZoomOrigin();
    }
  };

  const tick = (ts) => {
    if (document.hidden || isWorldLocked()) {
      stopLoop();
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) * 0.001);
    lastTs = ts;

    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (hasJoystick) {
      const joy = window.worldJoystick.getVector();
      if (joy.x !== 0 || joy.y !== 0) {
        dx += joy.x;
        dy += joy.y;
      }
    }

    let actuallyMoved = false;
    const moving = dx !== 0 || dy !== 0;
    if (moving) {
      manualPan = false;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (dx < 0) facing = -1;
      else if (dx > 0) facing = 1;

      if (dx !== 0) {
        const nextX = playerX + dx * walkSpeedX * dt;
        if (isWalkable(nextX, playerY, facing)) {
          playerX = nextX;
          actuallyMoved = true;
        }
      }
      if (dy !== 0) {
        const nextY = playerY + dy * (walkSpeedX * (230 / 360)) * dt;
        if (isWalkable(playerX, nextY, facing)) {
          playerY = nextY;
          actuallyMoved = true;
        }
      }
    }
    isWalking = actuallyMoved;

    if (!manualPan) {
      targetCamX = clampCam(playerX * scale - vw * 0.5);
    }

    currentCamX += (targetCamX - currentCamX) * 0.16;
    const camSettled = Math.abs(targetCamX - currentCamX) < 0.4;
    if (camSettled) {
      currentCamX = targetCamX;
    }

    render();

    if (moving || !camSettled) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      lastTs = 0;
      rafId = 0;
    }
  };

  const ensureLoop = () => {
    if (!rafId && !document.hidden && !isWorldLocked()) {
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  };

  if (window.worldJoystick && typeof window.worldJoystick.setChangeHandler === 'function') {
    window.worldJoystick.setChangeHandler(ensureLoop);
  }

  const moveCameraBy = (delta) => {
    manualPan = true;
    targetCamX = clampCam(targetCamX + delta);
    ensureLoop();
  };

  window.addEventListener('keydown', (event) => {
    if (isWorldLocked() || isTyping(event.target)) return;
    if (event.code === 'KeyW' || event.code === 'KeyA' || event.code === 'KeyS' || event.code === 'KeyD' || event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      if (!keys.has(event.code)) {
        keys.add(event.code);
        ensureLoop();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });

  worldScene.addEventListener('wheel', (event) => {
    if (isWorldLocked()) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta !== 0) {
      event.preventDefault();
      moveCameraBy(delta * 1.15);
    }
  }, { passive: false });

  worldScene.addEventListener('pointerdown', (event) => {
    if (isWorldLocked()) return;
    if (teleportEnabled && event.button === 0) {
      const rect = worldScene.getBoundingClientRect();
      const clickWx = (event.clientX - rect.left + currentCamX) / scale;
      const clickWy = (event.clientY - rect.top) / scale;
      if (isCellWalkable(clickWx, clickWy) && isWalkable(clickWx, clickWy, facing)) {
        playerX = clickWx;
        playerY = clickWy;
        lastScreenX = NaN;
        lastScreenY = NaN;
        render();
        ensureLoop();
      }
      return;
    }
    if (window.worldJoystick && window.worldJoystick.isJoystickPointer(event.pointerId)) return;
    if (event.pointerType === 'touch' && event.clientX <= vw * 0.5) return;
    dragging = true;
    lastPointerX = event.clientX;
    worldScene.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = lastPointerX - event.clientX;
    lastPointerX = event.clientX;
    moveCameraBy(dx * 1.25);
  }, { passive: true });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    worldScene.classList.remove('is-dragging');
  };

  window.addEventListener('pointerup', endDrag, { passive: true });
  window.addEventListener('pointercancel', endDrag, { passive: true });

  window.addEventListener('resize', () => {
    if (resizeRafId) return;
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = 0;
      syncMetrics();
      targetCamX = clampCam(targetCamX);
      currentCamX = clampCam(currentCamX);
      for (let i = 0; i < layers.length; i += 1) {
        layers[i].lastX = NaN;
      }
      lastScreenX = NaN;
      lastScreenY = NaN;
      render();
      if (isIntroActive()) {
        updateIntroZoomOrigin();
      } else if (isShopOpen()) {
        layoutVillageShop();
      }
    });
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-page-hidden', document.hidden);
    if (document.hidden) {
      keys.clear();
      stopLoop();
    }
  });

  if (typeof MutationObserver === 'function') {
    const introObserver = new MutationObserver(() => {
      applyIntroState();
    });
    introObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  render();
  if (isIntroActive()) {
    applyIntroState();
  }

  let cheatBuffer = '';
  const openCheatPopup = () => {
    if (cheatPopup && !cheatPopup.closed) {
      cheatPopup.focus();
      return;
    }
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - 340) * 0.5));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - 360) * 0.5));
    cheatPopup = window.open(
      '/admin-cheat',
      'chronicles_admin_panel',
      `width=340,height=360,left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes`
    );
  };

  window.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length === 1 && /^[a-z]$/i.test(event.key)) {
      cheatBuffer = (cheatBuffer + event.key.toLowerCase()).slice(-5);
      if (cheatBuffer === 'admin') {
        cheatBuffer = '';
        openCheatPopup();
      }
    }
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    if (!cheatPopup || event.source !== cheatPopup) return;
    const msg = event.data;
    if (!msg || msg.type !== 'chronicles_admin_cheat') return;
    if (typeof msg.visibilityX === 'number') {
      applyVisibilityX(msg.visibilityX);
    }
    if (typeof msg.walkSpeed === 'number') {
      walkSpeedX = Math.max(100, Math.min(1200, msg.walkSpeed));
    }
    if (typeof msg.teleportEnabled === 'boolean') {
      teleportEnabled = msg.teleportEnabled;
    }
    if (msg.requestState) {
      cheatPopup.postMessage({
        type: 'chronicles_admin_cheat_state',
        visibilityX,
        walkSpeed: walkSpeedX,
        teleportEnabled
      }, window.location.origin);
    }
  });
}

function isOrganiserSession(data) {
  const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
  return data?.role === 'admin' && ORGANISER_SLACK_IDS.has(slackId);
}

async function showOrganiserWorld(data) {
  document.body.classList.add('is-organiser');
  if (launchMain) {
    launchMain.classList.add('hidden');
    launchMain.setAttribute('aria-hidden', 'true');
  }
  if (worldLoader) {
    worldLoader.classList.remove('hidden');
  }
  document.body.classList.add('is-authenticated');

  const { walkableMask } = await preloadWorldTiles();

  if (worldScene) {
    worldScene.classList.remove('hidden');
    worldScene.removeAttribute('aria-hidden');
  }
  if (dashFloatNav) {
    dashFloatNav.classList.remove('hidden');
    dashFloatNav.removeAttribute('aria-hidden');
  }
  initWorldController(walkableMask);

  if (worldLoaderStatus) {
    worldLoaderStatus.classList.add('hidden');
  }
  if (worldLoaderFill && worldLoaderFill.parentElement) {
    worldLoaderFill.parentElement.classList.add('hidden');
  }
  if (worldExploreBtn) {
    worldExploreBtn.classList.remove('hidden');
    await new Promise((resolve) => {
      worldExploreBtn.addEventListener('click', resolve, { once: true });
    });
  }

  if (worldLoader) {
    worldLoader.classList.add('is-fading');
    window.setTimeout(() => {
      worldLoader.classList.add('hidden');
    }, 320);
  }

  const hcaName = (data.user?.name || data.user?.nickname || 'Traveler').trim();
  const currentDisplayName = (data.user?.display_name || '').trim();
  if (typeof window.startStorytellerIntro === 'function') {
    window.startStorytellerIntro({
      force: false,
      hcaName,
      displayName: currentDisplayName,
      onNameSaved: () => {}
    });
  }
}

async function verifySession() {
  try {
    setLoaderProgress('Checking session...', 0.05);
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
    const forceParticipantView = new URLSearchParams(window.location.search).get('view') === 'participant';
    if (isOrganiserSession(data) && !forceParticipantView) {
      await showOrganiserWorld(data);
      return;
    }
    document.body.classList.add('is-authenticated');
    startCountdownLoop();
  } catch {
    window.location.replace('/auth/login');
  }
}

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

verifySession();
