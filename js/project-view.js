const msgEl = document.getElementById('projectPresenceMsg');

async function verifyProject() {
  const match = window.location.pathname.match(/^\/projects\/([a-f0-9]{16})\/?$/i);
  if (!match) {
    window.location.replace('/dashboard');
    return;
  }
  const uid = match[1].toLowerCase();
  try {
    const res = await fetch(`/auth/projects/${encodeURIComponent(uid)}`, { credentials: 'same-origin' });
    if (res.status === 401) {
      window.location.replace('/auth/login');
      return;
    }
    if (!res.ok) {
      window.location.replace('/dashboard');
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!data.exists) {
      window.location.replace('/dashboard');
      return;
    }
    document.body.classList.add('is-authenticated');
    if (msgEl) {
      msgEl.textContent = 'is present';
    }
  } catch {
    window.location.replace('/dashboard');
  }
}

verifyProject();
