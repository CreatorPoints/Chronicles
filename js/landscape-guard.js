function createRotateOverlay() {
  const overlay = document.createElement('div');
  overlay.className = 'rotate-overlay hidden';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Rotate device to landscape');

  const card = document.createElement('div');
  card.className = 'rotate-overlay-card';

  const icon = document.createElement('div');
  icon.className = 'rotate-phone-icon';
  icon.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h2');
  heading.textContent = 'Rotate to Landscape';

  const note = document.createElement('p');
  note.textContent = 'Turn your device sideways to play Chronicles in fullscreen.';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rotate-fullscreen-btn';
  btn.textContent = 'Enter Fullscreen';
  btn.addEventListener('click', () => {
    enterLandscapeFullscreen();
  });

  card.appendChild(icon);
  card.appendChild(heading);
  card.appendChild(note);
  card.appendChild(btn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  return overlay;
}

async function enterLandscapeFullscreen() {
  const root = document.documentElement;
  if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
    try {
      await root.requestFullscreen();
    } catch {}
  }
  if (window.screen?.orientation && typeof window.screen.orientation.lock === 'function') {
    try {
      await window.screen.orientation.lock('landscape');
    } catch {}
  }
}

const isTouchDevice = () => (
  window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches
);

const isPortrait = () => (
  window.matchMedia && window.matchMedia('(orientation: portrait)').matches
);

let rotateOverlay = null;
let autoFullscreenBound = false;

function syncOrientationOverlay() {
  if (!isTouchDevice()) {
    if (rotateOverlay) {
      rotateOverlay.classList.add('hidden');
    }
    return;
  }
  if (!rotateOverlay) {
    rotateOverlay = createRotateOverlay();
  }
  const portrait = isPortrait();
  rotateOverlay.classList.toggle('hidden', !portrait);
  if (!portrait && !autoFullscreenBound) {
    autoFullscreenBound = true;
    enterLandscapeFullscreen();
  }
}

if (isTouchDevice()) {
  document.addEventListener('click', () => {
    if (!isPortrait() && !document.fullscreenElement) {
      enterLandscapeFullscreen();
    }
  }, { passive: true });
}

window.addEventListener('resize', syncOrientationOverlay, { passive: true });
window.addEventListener('orientationchange', syncOrientationOverlay, { passive: true });
syncOrientationOverlay();
