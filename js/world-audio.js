const WORLD_AUDIO_SOURCES = [
  { url: '/assets/audio/seashore.mp3', x: 300, radius: 2600, maxGain: 0.72 },
  { url: '/assets/audio/gulls.mp3', x: 900, radius: 2400, maxGain: 0.36 },
  { url: '/assets/audio/forest.mp3', x: 4200, radius: 3600, maxGain: 0.62 },
  { url: '/assets/audio/5thmovement.mp3', x: 8600, radius: 2800, maxGain: 0.55 }
];

function createWorldAudioController() {
  const toggleBtn = document.getElementById('worldAudioToggle');
  let ctx = null;
  let masterGain = null;
  let nodes = [];
  let started = false;
  let muted = false;
  let lastPlayerX = 1280;

  const updateButton = () => {
    if (!toggleBtn) return;
    toggleBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    toggleBtn.setAttribute('aria-pressed', String(!muted));
  };

  const applySpatial = (playerX) => {
    lastPlayerX = playerX;
    if (!ctx || !nodes.length) return;
    const now = ctx.currentTime;
    for (const item of nodes) {
      const dx = item.x - playerX;
      const absDx = Math.abs(dx);
      const t = Math.max(0, 1 - absDx / item.radius);
      const targetGain = t * t * item.maxGain;
      const targetPan = Math.max(-1, Math.min(1, dx / 1100));
      item.gain.gain.setTargetAtTime(targetGain, now, 0.14);
      item.pan.pan.setTargetAtTime(targetPan, now, 0.14);
    }
  };

  const initAudio = () => {
    if (started) {
      if (ctx && ctx.state === 'suspended' && !muted && !document.hidden) {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    started = true;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 1;
    masterGain.connect(ctx.destination);

    nodes = WORLD_AUDIO_SOURCES.map((spec) => {
      const el = new Audio(spec.url);
      el.loop = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      const src = ctx.createMediaElementSource(el);
      const pan = ctx.createStereoPanner();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(pan);
      pan.connect(gain);
      gain.connect(masterGain);
      el.play().catch(() => {});
      return { ...spec, el, pan, gain };
    });

    applySpatial(lastPlayerX);
  };

  if (toggleBtn) {
    updateButton();
    toggleBtn.addEventListener('click', () => {
      if (!started) {
        muted = false;
        initAudio();
      } else {
        muted = !muted;
        if (masterGain && ctx) {
          masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.08);
        }
        if (!muted && ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      }
      updateButton();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    } else if (!document.hidden && !muted && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  });

  const gestureStart = () => {
    if (!muted) {
      initAudio();
    }
  };

  window.addEventListener('pointerdown', gestureStart, { once: true, passive: true });
  window.addEventListener('keydown', gestureStart, { once: true });

  return {
    update: applySpatial
  };
}

window.worldAudio = createWorldAudioController();
