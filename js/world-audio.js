const WORLD_AUDIO_SOURCES = [
  { url: '/assets/audio/seashore.mp3', xStart: 0, xEnd: 750, fade: 900, maxGain: 0.72 },
  { url: '/assets/audio/gulls.mp3', xStart: 350, xEnd: 1150, fade: 850, maxGain: 0.36 },
  { url: '/assets/audio/forest.mp3', xStart: 2100, xEnd: 9600, fade: 850, maxGain: 0.62, duckStart: 6200, duckFade: 600, duckScale: 0.9 }
];

function createWorldAudioController() {
  const toggleBtn = document.getElementById('worldAudioToggle');
  let ctx = null;
  let masterGain = null;
  let nodes = [];
  let started = false;
  let muted = false;
  let lastPlayerX = 1280;
  let suspendTimer = null;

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
      let targetGain = 0;
      let targetPan = 0;
      if (playerX >= item.xStart && playerX <= item.xEnd) {
        targetGain = item.maxGain;
        targetPan = 0;
      } else if (playerX < item.xStart) {
        const dist = item.xStart - playerX;
        const t = Math.max(0, 1 - dist / item.fade);
        targetGain = t * t * item.maxGain;
        targetPan = Math.min(1, dist / Math.max(1, item.fade * 0.75));
      } else {
        const dist = playerX - item.xEnd;
        const t = Math.max(0, 1 - dist / item.fade);
        targetGain = t * t * item.maxGain;
        targetPan = -Math.min(1, dist / Math.max(1, item.fade * 0.75));
      }
      if (item.duckStart !== undefined && playerX > item.duckStart) {
        const dt = Math.min(1, (playerX - item.duckStart) / Math.max(1, item.duckFade || 1));
        targetGain *= 1 - dt * (1 - item.duckScale);
      }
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

  const cancelSuspend = () => {
    if (suspendTimer !== null) {
      window.clearTimeout(suspendTimer);
      suspendTimer = null;
    }
  };

  const fadeMasterTo = (target, durationSec) => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(target, now + durationSec);
  };

  const resumeWithFade = () => {
    if (!ctx || !masterGain || muted || document.hidden) return;
    cancelSuspend();
    if (ctx.state === 'suspended') {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(0, now);
      ctx.resume().then(() => {
        if (!document.hidden && !muted) {
          fadeMasterTo(1, 0.55);
        }
      }).catch(() => {});
      return;
    }
    fadeMasterTo(1, 0.55);
  };

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !masterGain) return;
    if (document.hidden) {
      cancelSuspend();
      if (ctx.state === 'running') {
        fadeMasterTo(0, 0.35);
        suspendTimer = window.setTimeout(() => {
          suspendTimer = null;
          if (document.hidden && ctx && ctx.state === 'running') {
            ctx.suspend().catch(() => {});
          }
        }, 400);
      }
    } else if (!muted) {
      resumeWithFade();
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
