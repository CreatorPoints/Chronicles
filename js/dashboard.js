const AUTH_BASE_URL = 'https://chronicles-auth.k.hackclub.dev';
const logoutBtn = document.getElementById('logoutBtn');

const verifySession = async () => {
  try {
    const res = await fetch(`${AUTH_BASE_URL}/auth/me`, {
      credentials: 'include'
    });
    if (!res.ok) {
      window.location.replace(`${AUTH_BASE_URL}/auth/login`);
      return;
    }
    const data = await res.json();
    if (!data.authenticated) {
      window.location.replace(`${AUTH_BASE_URL}/auth/login`);
      return;
    }
    if (!data.hackatimeConnected) {
      window.location.replace(`${AUTH_BASE_URL}/auth/hackatime/login`);
      return;
    }
    document.body.classList.add('is-authenticated');
  } catch {
    window.location.replace(`${AUTH_BASE_URL}/auth/login`);
  }
};

if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    try {
      await fetch(`${AUTH_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch {}
    window.location.replace('/');
  });
}

verifySession();
