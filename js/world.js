const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const worldScene = document.getElementById('worldScene');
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

function buildWalkableMask(landImg) {
  if (!landImg) return null;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(landImg, 0, 0, MASK_W, MASK_H);
  const { data } = ctx.getImageData(0, 0, MASK_W, MASK_H);
  const mask = new Uint8Array(MASK_W * MASK_H);
  for (let i = 0; i < MASK_W * MASK_H; i += 1) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const a = data[i * 4 + 3];
    if (a < 180) {
      mask[i] = 0;
      continue;
    }
    const isPondWater = b > 130 && b > r + 40 && g > r + 30;
    mask[i] = isPondWater ? 0 : 1;
  }
  return mask;
}

async function preloadWorldAssets() {
  const total = WORLD_ASSETS.length;
  let landImg = null;
  for (let i = 0; i < total; i += 1) {
    const asset = WORLD_ASSETS[i];
    setLoaderProgress(asset.label, i / total);
    const loaded = await loadImageAsset(asset.url);
    if (asset.url.includes('land.webp')) {
      landImg = loaded;
    }
    setLoaderProgress(asset.label, (i + 1) / total);
  }
  setLoaderProgress('Building terrain collision...', 0.98);
  const walkableMask = buildWalkableMask(landImg);
  setLoaderProgress('Explore', 1);
  return { walkableMask };
}

function initWorldController(walkableMask) {
  if (!worldScene) return;
  const layers = Array.from(worldScene.querySelectorAll('[data-speed]'));
  const orpheus = worldScene.querySelector('.world-orpheus');
  const sprite = orpheus ? orpheus.querySelector('.world-orpheus-sprite') : null;
  if (!layers.length || !orpheus || !sprite) return;

  const isTyping = (target) => {
    const tag = target?.tagName?.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  };

  const getScale = () => (window.innerHeight || WORLD_H) / WORLD_H;

  const getMaxCamX = () => {
    const vh = window.innerHeight || WORLD_H;
    const vw = window.innerWidth || 1920;
    return Math.max(0, vh * (WORLD_W / WORLD_H) - vw);
  };

  const clampCam = (val) => Math.max(0, Math.min(getMaxCamX(), val));

  const isCellWalkable = (wx, wy) => {
    if (wx < 560 || wx > WORLD_W - 80 || wy < 790 || wy > WORLD_H - 16) {
      return false;
    }
    if (!walkableMask) return true;
    const mx = Math.floor(wx / MASK_SCALE);
    const my = Math.floor(wy / MASK_SCALE);
    if (mx < 0 || mx >= MASK_W || my < 0 || my >= MASK_H) {
      return false;
    }
    return walkableMask[my * MASK_W + mx] === 1;
  };

  const isWalkable = (wx, wy, dir = facing) => {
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

  if (!isWalkable(playerX, playerY)) {
    playerX = 1400;
    playerY = 940;
  }

  let targetCamX = clampCam(playerX * getScale() - (window.innerWidth || 1280) * 0.5);
  let currentCamX = targetCamX;
  let manualPan = false;
  let rafId = null;
  let lastTs = 0;

  const render = () => {
    const scale = getScale();
    for (const layer of layers) {
      const speed = Number(layer.dataset.speed || 1);
      const offsetX = -(currentCamX * speed);
      layer.style.transform = `translate3d(${offsetX.toFixed(1)}px, 0, 0)`;
    }
    const spriteW = orpheus.offsetWidth || 140;
    const spriteH = orpheus.offsetHeight || 168;
    const screenX = playerX * scale - spriteW / 2;
    const screenY = playerY * scale - spriteH;
    orpheus.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
    sprite.style.transform = `scaleX(${facing})`;
    orpheus.classList.toggle('is-walking', isWalking);
    if (window.worldAudio && typeof window.worldAudio.update === 'function') {
      window.worldAudio.update(playerX);
    }
    if (window.worldGrass && typeof window.worldGrass.update === 'function') {
      window.worldGrass.update(playerX, playerY);
    }
  };

  const tick = (ts) => {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    const joy = window.worldJoystick ? window.worldJoystick.getVector() : { x: 0, y: 0 };
    if (joy.x !== 0 || joy.y !== 0) {
      dx += joy.x;
      dy += joy.y;
    }

    const moving = dx !== 0 || dy !== 0;
    if (moving) {
      manualPan = false;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      if (dx < 0) facing = -1;
      else if (dx > 0) facing = 1;

      const speedX = 360;
      const speedY = 230;
      const nextX = playerX + dx * speedX * dt;
      const nextY = playerY + dy * speedY * dt;

      if (isWalkable(nextX, playerY)) {
        playerX = nextX;
      }
      if (isWalkable(playerX, nextY)) {
        playerY = nextY;
      }
    }
    isWalking = moving;

    if (!manualPan) {
      const vw = window.innerWidth || 1280;
      targetCamX = clampCam(playerX * getScale() - vw * 0.5);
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
      rafId = null;
    }
  };

  const ensureLoop = () => {
    if (!rafId) {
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
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
      ensureLoop();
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
    if (event.pointerType === 'touch' && event.clientX <= window.innerWidth * 0.5) return;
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

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  window.addEventListener('resize', () => {
    targetCamX = clampCam(targetCamX);
    currentCamX = clampCam(currentCamX);
    render();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-page-hidden', document.hidden);
    if (document.hidden) {
      keys.clear();
    }
  });

  render();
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
