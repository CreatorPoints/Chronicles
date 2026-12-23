const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const deskMain = document.getElementById('deskMain');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');
const dashGreeting = document.getElementById('dashGreeting');
const replayIntroBtn = document.getElementById('replayIntroBtn');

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
  if (!countdownDays) {
    return;
  }
  renderCountdown();
  setInterval(renderCountdown, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderCountdown();
    }
  });
}

const isOrganiserSession = (data) => {
  const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
  return data?.role === 'admin' && ORGANISER_SLACK_IDS.has(slackId);
};

const showOrganiserDashboard = (data) => {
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

  const hcaName = (data.user?.name || data.user?.nickname || 'Traveler').trim();
  let currentDisplayName = (data.user?.display_name || '').trim();
  const applyGreeting = (name) => {
    if (dashGreeting) {
      dashGreeting.textContent = `Welcome ashore, ${name || hcaName}`;
    }
  };
  applyGreeting(currentDisplayName || hcaName);

  document.body.classList.add('is-authenticated');

  const introConfig = (force) => ({
    force,
    hcaName,
    displayName: currentDisplayName,
    onNameSaved: (saved) => {
      currentDisplayName = saved;
      applyGreeting(saved);
    }
  });

  if (typeof window.startStorytellerIntro === 'function') {
    window.startStorytellerIntro(introConfig(false));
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
    const isSimulationsPage = normalizedPath === '/simulations' || normalizedPath === '/simulations.html';
    if (!organiser && (isSimulationsPage || (Date.now() < LAUNCH_UTC_MS && normalizedPath !== '/dashboard' && normalizedPath !== '/dashboard.html'))) {
      window.location.replace('/dashboard');
      return;
    }
    if (organiser) {
      document.body.classList.add('is-organiser');
      if (normalizedPath === '/dashboard' || normalizedPath === '/dashboard.html') {
        showOrganiserDashboard(data);
        return;
      }
      document.body.classList.add('is-authenticated');
      return;
    }
    document.body.classList.add('is-authenticated');
    startCountdownLoop();
  } catch {
    window.location.replace('/auth/login');
  }
};

if (replayIntroBtn) {
  replayIntroBtn.addEventListener('click', () => {
    try {
      localStorage.removeItem('chronicles_intro_seen');
    } catch {}
    window.location.assign('/dashboard');
  });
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
