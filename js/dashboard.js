const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const deskMain = document.getElementById('deskMain');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');
const hackatimePill = document.getElementById('hackatimePill');
const eligibilityPill = document.getElementById('eligibilityPill');
const dashGreeting = document.getElementById('dashGreeting');
const dashFramesValue = document.getElementById('dashFramesValue');
const dashFramesUsd = document.getElementById('dashFramesUsd');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);
const ORGANISER_SLACK_ID = 'U0BQFSHAV9T';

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
  if (!countdownDays) {
    return;
  }
  renderCountdown();
  setInterval(renderCountdown, 250);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderCountdown();
    }
  });
}

function setChipState(el, label, ok) {
  if (!el) return;
  el.textContent = label;
  el.classList.toggle('desk-chip-ok', Boolean(ok));
  el.classList.toggle('desk-chip-warn', !ok);
}

function renderFrames(frames) {
  const balance = Math.max(0, Math.round(Number(frames) || 0));
  if (dashFramesValue) {
    dashFramesValue.textContent = String(balance);
  }
  if (dashFramesUsd) {
    dashFramesUsd.textContent = `$${(balance / 10).toFixed(2)} in the village`;
  }
}

const isOrganiserSession = (data) => {
  const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
  return data?.role === 'admin' && slackId === ORGANISER_SLACK_ID;
};

const showOrganiserDashboard = async (data) => {
  document.body.classList.add('is-organiser');
  if (launchMain) {
    launchMain.classList.add('hidden');
    launchMain.setAttribute('aria-hidden', 'true');
  }
  if (deskMain) {
    deskMain.classList.remove('hidden');
    deskMain.removeAttribute('aria-hidden');
  }
  if (dashFloatNav) {
    dashFloatNav.classList.remove('hidden');
    dashFloatNav.removeAttribute('aria-hidden');
  }

  const displayName = (data.user?.name || data.user?.nickname || 'Traveler').trim();
  if (dashGreeting) {
    dashGreeting.textContent = `Welcome ashore, ${displayName}`;
  }
  const kairosLabel = data.kairosLinked ? 'Kairos Linked' : (data.kairosConfigured ? 'Kairos Ready' : 'Kairos Pending Key');
  setChipState(hackatimePill, kairosLabel, Boolean(data.kairosConfigured));
  setChipState(eligibilityPill, data.user?.ysws_eligible ? 'YSWS Eligible' : 'Verification Pending', Boolean(data.user?.ysws_eligible));

  document.body.classList.add('is-authenticated');

  const shopRes = await fetch('/auth/shop', { credentials: 'same-origin' }).catch(() => null);
  if (shopRes && shopRes.ok) {
    const shopData = await shopRes.json();
    renderFrames(shopData.framesBalance ?? 0);
  } else {
    renderFrames(0);
  }
};

const verifySession = async () => {
  try {
    const res = await fetch('/auth/me', {
      credentials: 'same-origin'
    });
    if (!res.ok) {
      window.location.replace('/auth/login');
      return;
    }
    const data = await res.json();
    if (!data.authenticated) {
      window.location.replace('/auth/login');
      return;
    }
    const organiser = isOrganiserSession(data);
    const normalizedPath = window.location.pathname.replace(/\/+$/, '');
    if (!organiser && Date.now() < LAUNCH_UTC_MS && normalizedPath !== '/dashboard' && normalizedPath !== '/dashboard.html') {
      window.location.replace('/dashboard');
      return;
    }
    if (organiser && (normalizedPath === '/dashboard' || normalizedPath === '/dashboard.html')) {
      await showOrganiserDashboard(data);
      return;
    }
    document.body.classList.add('is-authenticated');
    startCountdownLoop();
  } catch {
    window.location.replace('/auth/login');
  }
};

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
