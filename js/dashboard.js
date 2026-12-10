const logoutBtn = document.getElementById('logoutBtn');
const dashGreeting = document.getElementById('dashGreeting');
const statApprovedHours = document.getElementById('statApprovedHours');
const statAwaitingHours = document.getElementById('statAwaitingHours');
const statNotShippedHours = document.getElementById('statNotShippedHours');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);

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

function formatHours(value) {
  const num = Number(value);
  return `${(Number.isFinite(num) && num >= 0 ? num : 0).toFixed(1)}h`;
}

const loadDashboardStats = async () => {
  if (!statApprovedHours || !statAwaitingHours || !statNotShippedHours) {
    return;
  }
  try {
    const res = await fetch('/auth/dashboard', { credentials: 'same-origin' });
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    const stats = data.stats || {};
    statApprovedHours.textContent = formatHours(stats.approvedHours);
    statAwaitingHours.textContent = formatHours(stats.awaitingReviewHours);
    statNotShippedHours.textContent = formatHours(stats.notShippedHours);
  } catch {}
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
    if (!data.hackatimeConnected) {
      window.location.replace('/auth/hackatime/login');
      return;
    }
    const normalizedPath = window.location.pathname.replace(/\/+$/, '');
    if (Date.now() < LAUNCH_UTC_MS && normalizedPath !== '/dashboard' && normalizedPath !== '/dashboard.html') {
      window.location.replace('/dashboard');
      return;
    }
    if (dashGreeting) {
      const displayName = (data.user?.name || data.user?.nickname || 'Adventurer').trim();
      dashGreeting.textContent = `Hey, ${displayName}!`;
    }
    document.body.classList.add('is-authenticated');
    startCountdownLoop();
    if (Date.now() >= LAUNCH_UTC_MS) {
      await loadDashboardStats();
    }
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
