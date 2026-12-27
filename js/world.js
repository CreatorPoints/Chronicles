const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const worldScene = document.getElementById('worldScene');
const worldLoader = document.getElementById('worldLoader');
const worldLoaderStatus = document.getElementById('worldLoaderStatus');
const worldLoaderFill = document.getElementById('worldLoaderFill');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);
const ORGANISER_SLACK_IDS = new Set(['U0BQFSHAV9T', 'U06LWHNLL3B', 'U081SNW7JUA']);

const WORLD_ASSETS = [
  { url: '/assets/world/bg-static/sky.webp', label: 'Painting the sky...' },
  { url: '/assets/world/bg-static/cloud.webp', label: 'Drifting the clouds...' },
  { url: '/assets/world/bg-static/sea.webp', label: 'Raising the sea...' },
  { url: '/assets/world/bg-static/land.webp', label: 'Shaping the island...' },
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
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = resolve;
    img.src = url;
  });
}

async function preloadWorldAssets() {
  const total = WORLD_ASSETS.length;
  for (let i = 0; i < total; i += 1) {
    const asset = WORLD_ASSETS[i];
    setLoaderProgress(asset.label, i / total);
    await loadImageAsset(asset.url);
    setLoaderProgress(asset.label, (i + 1) / total);
  }
  setLoaderProgress('Welcome to Chronicles!', 1);
}

function initParallaxCamera() {
  if (!worldScene) return;
  const layers = Array.from(worldScene.querySelectorAll('[data-speed]'));
  if (!layers.length) return;

  let targetCamX = 0;
  let currentCamX = 0;
  let rafId = null;

  const getMaxCamX = () => {
    const vh = window.innerHeight || 1080;
    const vw = window.innerWidth || 1920;
    const worldWidth = vh * (9600 / 1080);
    return Math.max(0, worldWidth - vw);
  };

  const clampCam = (val) => Math.max(0, Math.min(getMaxCamX(), val));

  const renderLayers = () => {
    for (const layer of layers) {
      const speed = Number(layer.dataset.speed || 1);
      const offsetX = -(currentCamX * speed);
      layer.style.transform = `translate3d(${offsetX.toFixed(1)}px, 0, 0)`;
    }
  };

  const tick = () => {
    currentCamX += (targetCamX - currentCamX) * 0.16;
    if (Math.abs(targetCamX - currentCamX) < 0.4) {
      currentCamX = targetCamX;
      renderLayers();
      rafId = null;
      return;
    }
    renderLayers();
    rafId = window.requestAnimationFrame(tick);
  };

  const moveCameraBy = (delta) => {
    targetCamX = clampCam(targetCamX + delta);
    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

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

  window.addEventListener('keydown', (event) => {
    const tag = event.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      moveCameraBy(180);
    } else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      moveCameraBy(-180);
    }
  });

  window.addEventListener('resize', () => {
    targetCamX = clampCam(targetCamX);
    currentCamX = clampCam(currentCamX);
    renderLayers();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-page-hidden', document.hidden);
  });

  renderLayers();
}

function initOrpheusWander() {
  const orpheus = worldScene ? worldScene.querySelector('.world-orpheus') : null;
  const sprite = orpheus ? orpheus.querySelector('.world-orpheus-sprite') : null;
  if (!orpheus || !sprite) return;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentX = 240;
  let facing = 1;
  orpheus.style.transform = `translate3d(${currentX}px, 0, 0)`;
  sprite.style.transform = `scaleX(${facing})`;
  if (reducedMotion) return;

  const scheduleNextWalk = (delayMs) => {
    window.setTimeout(() => {
      if (document.hidden) {
        scheduleNextWalk(1000);
        return;
      }
      const vw = window.innerWidth || 1000;
      const spriteW = orpheus.offsetWidth || 160;
      const minX = 120;
      const maxX = Math.max(minX + 120, Math.round(vw * 1.4 - spriteW));
      let targetX = minX + Math.random() * (maxX - minX);
      if (Math.abs(targetX - currentX) < 90) {
        targetX = currentX < (minX + maxX) / 2 ? maxX : minX;
      }
      targetX = Math.round(targetX);
      const distance = Math.abs(targetX - currentX);
      const nextFacing = targetX >= currentX ? 1 : -1;
      const needsTurn = nextFacing !== facing;
      facing = nextFacing;
      const speedPxPerSec = 95;
      const durationMs = Math.max(600, Math.round((distance / speedPxPerSec) * 1000));

      const beginWalk = () => {
        orpheus.classList.add('is-walking');
        orpheus.style.transition = `transform ${durationMs}ms linear`;
        orpheus.style.transform = `translate3d(${targetX}px, 0, 0)`;
        currentX = targetX;

        window.setTimeout(() => {
          orpheus.classList.remove('is-walking');
          scheduleNextWalk(1200 + Math.random() * 2000);
        }, durationMs);
      };

      if (needsTurn) {
        sprite.style.transform = `scaleX(${facing})`;
        window.setTimeout(beginWalk, 200);
      } else {
        beginWalk();
      }
    }, delayMs);
  };

  scheduleNextWalk(900);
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

  await preloadWorldAssets();

  if (worldScene) {
    worldScene.classList.remove('hidden');
    worldScene.removeAttribute('aria-hidden');
  }
  if (dashFloatNav) {
    dashFloatNav.classList.remove('hidden');
    dashFloatNav.removeAttribute('aria-hidden');
  }
  initParallaxCamera();
  initOrpheusWander();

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
    if (isOrganiserSession(data)) {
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
