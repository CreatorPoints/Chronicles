const ORGANISER_SLACK_IDS = new Set(['U0BQFSHAV9T', 'U06LWHNLL3B', 'U081SNW7JUA']);

const panel = document.getElementById('cheatPanel');
const visXInput = document.getElementById('visXInput');
const visXVal = document.getElementById('visXVal');
const speedInput = document.getElementById('speedInput');
const speedVal = document.getElementById('speedVal');
const tpToggle = document.getElementById('tpToggle');
const statusEl = document.getElementById('cheatStatus');
const resetBtn = document.getElementById('resetBtn');

const sendPatch = (patch) => {
  if (!window.opener || window.opener.closed) {
    if (statusEl) statusEl.textContent = 'Lost connection to /world';
    return;
  }
  window.opener.postMessage({ type: 'chronicles_admin_cheat', ...patch }, window.location.origin);
};

async function init() {
  try {
    const res = await fetch('/auth/me', { credentials: 'same-origin' });
    if (!res.ok) {
      window.location.replace('/');
      return;
    }
    const data = await res.json();
    const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
    if (!data.authenticated || data.role !== 'admin' || !ORGANISER_SLACK_IDS.has(slackId)) {
      window.location.replace('/');
      return;
    }
  } catch {
    window.location.replace('/');
    return;
  }

  panel.classList.remove('hidden');

  visXInput.addEventListener('input', () => {
    const val = Number(visXInput.value);
    visXVal.textContent = String(val);
    sendPatch({ visibilityX: val });
  });

  speedInput.addEventListener('input', () => {
    const val = Number(speedInput.value);
    speedVal.textContent = String(val);
    sendPatch({ walkSpeed: val });
  });

  tpToggle.addEventListener('change', () => {
    sendPatch({ teleportEnabled: tpToggle.checked });
  });

  resetBtn.addEventListener('click', () => {
    visXInput.value = '9600';
    visXVal.textContent = '9600';
    speedInput.value = '360';
    speedVal.textContent = '360';
    tpToggle.checked = false;
    sendPatch({ visibilityX: 9600, walkSpeed: 360, teleportEnabled: false });
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== window.opener) return;
    const msg = event.data;
    if (!msg || msg.type !== 'chronicles_admin_cheat_state') return;
    if (typeof msg.visibilityX === 'number') {
      visXInput.value = String(msg.visibilityX);
      visXVal.textContent = String(msg.visibilityX);
    }
    if (typeof msg.walkSpeed === 'number') {
      speedInput.value = String(msg.walkSpeed);
      speedVal.textContent = String(msg.walkSpeed);
    }
    if (typeof msg.teleportEnabled === 'boolean') {
      tpToggle.checked = msg.teleportEnabled;
    }
  });

  sendPatch({ requestState: true });
}

init();
