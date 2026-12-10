const logoutBtn = document.getElementById('logoutBtn');
const dashGreeting = document.getElementById('dashGreeting');
const statApprovedHours = document.getElementById('statApprovedHours');
const statAwaitingHours = document.getElementById('statAwaitingHours');
const statNotShippedHours = document.getElementById('statNotShippedHours');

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
    if (dashGreeting) {
      const displayName = (data.user?.name || data.user?.nickname || 'Adventurer').trim();
      dashGreeting.textContent = `Hey, ${displayName}!`;
    }
    document.body.classList.add('is-authenticated');
    await loadDashboardStats();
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
