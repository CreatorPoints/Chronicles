const logoutBtn = document.getElementById('logoutBtn');
const worldScene = document.getElementById('worldScene');
const worldLoader = document.getElementById('worldLoader');
const worldLoaderStatus = document.getElementById('worldLoaderStatus');
const worldLoaderFill = document.getElementById('worldLoaderFill');
const worldExploreBtn = document.getElementById('worldExploreBtn');
const dashFloatNav = document.getElementById('dashFloatNav');

const WORLD_W = 9600;
const WORLD_H = 1080;
const WORLD_ASPECT = WORLD_W / WORLD_H;
const MASK_SCALE = 8;
const MASK_W = Math.floor(WORLD_W / MASK_SCALE);
const MASK_H = Math.floor(WORLD_H / MASK_SCALE);

const WORLD_ASSETS = [
  { url: '/assets/world/bg-static/sky.webp', label: 'Painting the sky...' },
  { url: '/assets/world/bg-static/cloud.webp', label: 'Drifting the clouds...' },
  { url: '/assets/world/bg-static/sea.webp', label: 'Raising the sea...' },
  { url: '/assets/world/bg-static/layer-3.webp', label: 'Layering the deep woods...' },
  { url: '/assets/world/bg-static/layer-2.webp?v=2', label: 'Sprouting the back woods...' },
  { url: '/assets/world/bg-static/layer-0.webp?v=2', label: 'Growing the distant forest...' },
  { url: '/assets/world/bg-static/layer-1.webp', label: 'Planting the trees...' },
  { url: '/assets/world/bg-static/village.webp', label: 'Building the village...' },
  { url: '/assets/world/bg-static/land.webp?v=2', label: 'Shaping the island...' },
  { url: '/assets/world/bg-static/ground-extras.webp', label: 'Growing the grass...' },
  { url: '/assets/orpheus-walk.png?v=2', label: 'Waking Orpheus...' }
];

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

function buildWalkableMask(landImg) {
  if (!landImg) return null;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(landImg, 0, 0, MASK_W, MASK_H);
  const { data } = ctx.getImageData(0, 0, MASK_W, MASK_H);
  const totalPx = MASK_W * MASK_H;
  const mask = new Uint8Array(totalPx);
  for (let i = 0; i < totalPx; i += 1) {
    const p = i * 4;
    const a = data[p + 3];
    if (a < 180) {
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

async function preloadWorldAssets() {
  const total = WORLD_ASSETS.length;
  let done = 0;
  let landImg = null;
  setLoaderProgress(WORLD_ASSETS[0].label, 0.08);
  await Promise.all(WORLD_ASSETS.map(async (asset) => {
    const loaded = await loadImageAsset(asset.url);
    if (asset.url.includes('land.webp')) {
      landImg = loaded;
    }
    done += 1;
    setLoaderProgress(asset.label, done / total);
  }));
  setLoaderProgress('Building terrain collision...', 0.98);
  const walkableMask = buildWalkableMask(landImg);
  setLoaderProgress('Explore', 1);
  return { walkableMask };
}

function initWorldController(walkableMask) {
  if (!worldScene) return;
  const rawLayers = Array.from(worldScene.querySelectorAll('[data-speed]'));
  const orpheus = worldScene.querySelector('.world-orpheus');
  const sprite = orpheus ? orpheus.querySelector('.world-orpheus-sprite') : null;
  if (!rawLayers.length || !orpheus || !sprite) return;

  const layers = rawLayers.map((el) => ({
    el,
    speed: Number(el.dataset.speed || 1),
    lastX: NaN
  }));

  let vw = window.innerWidth || 1280;
  let vh = window.innerHeight || WORLD_H;
  let scale = vh / WORLD_H;
  let maxCamX = Math.max(0, vh * WORLD_ASPECT - vw);
  let halfSpriteW = (orpheus.offsetWidth || 140) * 0.5;
  let spriteH = orpheus.offsetHeight || 168;

  const syncMetrics = () => {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || WORLD_H;
    scale = vh / WORLD_H;
    maxCamX = Math.max(0, vh * WORLD_ASPECT - vw);
    halfSpriteW = (orpheus.offsetWidth || 140) * 0.5;
    spriteH = orpheus.offsetHeight || 168;
  };

  const isTyping = (target) => {
    const tag = target?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  };

  const clampCam = (val) => (val < 0 ? 0 : val > maxCamX ? maxCamX : val);

  const isCellWalkable = (wx, wy) => {
    if (wx < 560 || wx > WORLD_W - 80 || wy < 790 || wy > WORLD_H - 16) {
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

  const keys = new Set();
  let playerX = 1280;
  let playerY = 920;
  let facing = 1;
  let isWalking = false;

  if (!isWalkable(playerX, playerY, facing)) {
    playerX = 1400;
    playerY = 940;
  }

  let targetCamX = clampCam(playerX * scale - vw * 0.5);
  let currentCamX = targetCamX;
  let manualPan = false;
  let rafId = 0;
  let resizeRafId = 0;
  let lastTs = 0;
  let lastScreenX = NaN;
  let lastScreenY = NaN;
  let lastFacing = 0;
  let lastWalking = false;
  let lastLogicX = NaN;
  let lastLogicY = NaN;

  const hasAudio = Boolean(window.worldAudio && typeof window.worldAudio.update === 'function');
  const hasGrass = Boolean(window.worldGrass && typeof window.worldGrass.update === 'function');
  const hasJoystick = Boolean(window.worldJoystick && typeof window.worldJoystick.getVector === 'function');

  const render = () => {
    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      const offsetX = Math.round(-(currentCamX * layer.speed) * 10) * 0.1;
      if (offsetX !== layer.lastX) {
        layer.lastX = offsetX;
        layer.el.style.transform = `translate3d(${offsetX}px, 0, 0)`;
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

  const tick = (ts) => {
    if (document.hidden) {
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

    const moving = dx !== 0 || dy !== 0;
    if (moving) {
      manualPan = false;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (dx < 0) facing = -1;
      else if (dx > 0) facing = 1;

      if (dx !== 0) {
        const nextX = playerX + dx * 360 * dt;
        if (isWalkable(nextX, playerY, facing)) {
          playerX = nextX;
        }
      }
      if (dy !== 0) {
        const nextY = playerY + dy * 230 * dt;
        if (isWalkable(playerX, nextY, facing)) {
          playerY = nextY;
        }
      }
    }
    isWalking = moving;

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
    if (!rafId && !document.hidden) {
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
    if (isTyping(event.target)) return;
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
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta !== 0) {
      event.preventDefault();
      moveCameraBy(delta * 1.15);
    }
  }, { passive: false });

  let dragging = false;
  let lastPointerX = 0;

  worldScene.addEventListener('pointerdown', (event) => {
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
    });
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-page-hidden', document.hidden);
    if (document.hidden) {
      keys.clear();
      stopLoop();
    }
  });

  render();
}

async function showBetaWorld(data) {
  document.body.classList.add('is-organiser');
  if (worldLoader) {
    worldLoader.classList.remove('hidden');
  }
  document.body.classList.add('is-authenticated');

  const { walkableMask } = await preloadWorldAssets();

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
    await showBetaWorld(data);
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
