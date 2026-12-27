const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const worldScene = document.getElementById('worldScene');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);
const ORGANISER_SLACK_IDS = new Set(['U0BQFSHAV9T', 'U06LWHNLL3B', 'U081SNW7JUA']);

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

function initParallax() {
  if (!worldScene) return;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  if (reducedMotion || isTouch) return;

  const layers = Array.from(worldScene.querySelectorAll('[data-depth]'));
  if (!layers.length) return;

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let rafId = null;

  const step = () => {
    currentX += (targetX - currentX) * 0.14;
    currentY += (targetY - currentY) * 0.14;
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth || 0);
      const tx = (-currentX * depth * 80).toFixed(1);
      const ty = (-currentY * depth * 80).toFixed(1);
      layer.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    }
    if (Math.abs(targetX - currentX) > 0.008 || Math.abs(targetY - currentY) > 0.008) {
      rafId = window.requestAnimationFrame(step);
    } else {
      rafId = null;
    }
  };

  window.addEventListener('pointermove', (event) => {
    if (document.hidden) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    targetX = (event.clientX / w - 0.5) * 2;
    targetY = (event.clientY / h - 0.5) * 2;
    if (!rafId) {
      rafId = window.requestAnimationFrame(step);
    }
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-page-hidden', document.hidden);
  });
}

function isOrganiserSession(data) {
  const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
  return data?.role === 'admin' && ORGANISER_SLACK_IDS.has(slackId);
}

function initOrpheusWander() {
  const orpheus = worldScene ? worldScene.querySelector('.world-orpheus') : null;
  const sprite = orpheus ? orpheus.querySelector('.world-orpheus-sprite') : null;
  if (!orpheus || !sprite) return;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentX = Math.round((window.innerWidth || 1000) * 0.14);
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
      const minX = Math.round(vw * 0.06);
      const maxX = Math.max(minX + 60, Math.round(vw * 0.84 - spriteW));
      let targetX = minX + Math.random() * (maxX - minX);
      if (Math.abs(targetX - currentX) < 70) {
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

function showOrganiserWorld(data) {
  document.body.classList.add('is-organiser');
  if (launchMain) {
    launchMain.classList.add('hidden');
    launchMain.setAttribute('aria-hidden', 'true');
  }
  if (worldScene) {
    worldScene.classList.remove('hidden');
    worldScene.removeAttribute('aria-hidden');
  }
  if (dashFloatNav) {
    dashFloatNav.classList.remove('hidden');
    dashFloatNav.removeAttribute('aria-hidden');
  }
  document.body.classList.add('is-authenticated');
  initParallax();
  initOrpheusWander();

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
      showOrganiserWorld(data);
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
