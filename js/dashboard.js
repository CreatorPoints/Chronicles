const logoutBtn = document.getElementById('logoutBtn');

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
    document.body.classList.add('is-authenticated');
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
