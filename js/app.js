const redirectIfAuthenticated = async () => {
  try {
    const res = await fetch('/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    if (data && data.authenticated) {
      window.location.replace('/dashboard');
    }
  } catch {}
};

redirectIfAuthenticated();

const sections = document.querySelectorAll('section');
let currentIndex = 0;
let isAnimating = false;
let lastScrollTime = 0;
const cooldown = 250;
const duration = 750;

const easeInOutSine = (t) => {
  return -(Math.cos(Math.PI * t) - 1) / 2;
};

const audioShore = new Audio('assets/audio/seashore.mp3');
const audioGulls = new Audio('assets/audio/gulls.mp3');
const audioForest = new Audio('assets/audio/forest.mp3');
const audioFifth = new Audio('assets/audio/5thmovement.mp3');

audioShore.preload = 'metadata';
audioGulls.preload = 'metadata';
audioForest.preload = 'none';
audioFifth.preload = 'none';

audioShore.loop = true;
audioGulls.loop = true;
audioForest.loop = true;
audioFifth.loop = true;

audioShore.volume = 0;
audioGulls.volume = 0;
audioForest.volume = 0;
audioFifth.volume = 0;

const audioToggleBtn = document.getElementById('audioToggleBtn');
const audioToggleText = document.getElementById('audioToggleText');
let isMuted = false;
const allAudios = [audioShore, audioGulls, audioForest, audioFifth];

try {
  const savedMute = localStorage.getItem('chronicles_muted') ?? localStorage.getItem('gametale_muted');
  if (savedMute === '1') {
    isMuted = true;
  }
} catch {}

const setMuted = (muted) => {
  isMuted = muted;
  try {
    localStorage.setItem('chronicles_muted', isMuted ? '1' : '0');
  } catch {}

  if (audioToggleBtn) {
    audioToggleBtn.classList.toggle('is-muted', isMuted);
    audioToggleBtn.setAttribute('aria-label', isMuted ? 'Unmute ambient audio' : 'Mute ambient audio');
  }
  if (audioToggleText) {
    audioToggleText.textContent = isMuted ? 'Unmute' : 'Mute';
  }

  if (isMuted) {
    allAudios.forEach((audio) => {
      audio._fadeToken = Symbol();
      if (audio._gainNode) {
        audio._gainNode.gain.value = 0;
        audio.volume = 1;
      } else {
        audio.volume = 0;
      }
      audio.pause();
    });
  } else {
    initShoreAudioNodes();
    currentAudioGroup = null;
    updateAudioForScene(currentIndex);
  }
};

if (audioToggleBtn) {
  audioToggleBtn.classList.toggle('is-muted', isMuted);
  audioToggleBtn.setAttribute('aria-label', isMuted ? 'Unmute ambient audio' : 'Mute ambient audio');
  if (audioToggleText) {
    audioToggleText.textContent = isMuted ? 'Unmute' : 'Mute';
  }
  audioToggleBtn.addEventListener('click', () => {
    hasUserInteracted = true;
    initShoreAudioNodes();
    setMuted(!isMuted);
  });
}

let audioCtx = null;
let shorePanner = null;
let shoreGain = null;

const initShoreAudioNodes = () => {
  if (shorePanner || shoreGain) {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return;
  }
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }
    audioCtx = new AudioContextClass();
    const source = audioCtx.createMediaElementSource(audioShore);
    shoreGain = audioCtx.createGain();
    shoreGain.gain.value = audioShore.volume;
    audioShore.volume = 1;
    audioShore._gainNode = shoreGain;

    if (audioCtx.createStereoPanner) {
      shorePanner = audioCtx.createStereoPanner();
      shorePanner.pan.value = 0;
      source.connect(shorePanner);
      shorePanner.connect(shoreGain);
    } else {
      source.connect(shoreGain);
    }
    shoreGain.connect(audioCtx.destination);
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  } catch {}
};

const setShorePan = (targetPan, duration = 1200) => {
  if (!shorePanner) {
    return;
  }
  if (!audioCtx || audioCtx.state === 'suspended') {
    shorePanner.pan.value = targetPan;
    return;
  }
  const now = audioCtx.currentTime;
  shorePanner.pan.cancelScheduledValues(now);
  shorePanner.pan.setValueAtTime(shorePanner.pan.value, now);
  shorePanner.pan.linearRampToValueAtTime(targetPan, now + duration / 1000);
};

const fadeAudio = (audio, targetVol, fadeDuration = 1200) => {
  if (isMuted && targetVol > 0) {
    return;
  }
  const fadeToken = Symbol();
  audio._fadeToken = fadeToken;

  if (targetVol > 0 && audio.paused) {
    audio.play().catch(() => {});
  }

  const startVol = audio._gainNode ? audio._gainNode.gain.value : audio.volume;
  const startTime = performance.now();

  const step = (now) => {
    if (audio._fadeToken !== fadeToken) {
      return;
    }
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / fadeDuration, 1);
    const currentVol = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress));
    if (audio._gainNode) {
      audio._gainNode.gain.value = currentVol;
      audio.volume = 1;
    } else {
      audio.volume = currentVol;
    }

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      if (audio._gainNode) {
        audio._gainNode.gain.value = targetVol;
        audio.volume = 1;
      } else {
        audio.volume = targetVol;
      }
      if (targetVol === 0) {
        audio.pause();
      }
    }
  };

  requestAnimationFrame(step);
};

let currentAudioGroup = null;

const updateAudioForScene = (sceneIndex) => {
  let targetGroup = 'forest';
  if (sceneIndex === 0) {
    targetGroup = 'shore';
  } else if (sceneIndex === 1) {
    targetGroup = 'shore-forest';
  } else if (sceneIndex === 4) {
    targetGroup = 'fifth';
  }

  if (targetGroup === currentAudioGroup) {
    return;
  }
  currentAudioGroup = targetGroup;

  if (isMuted) {
    return;
  }

  if (targetGroup === 'shore') {
    setShorePan(0);
    fadeAudio(audioForest, 0);
    fadeAudio(audioFifth, 0);
    fadeAudio(audioShore, 0.65);
    fadeAudio(audioGulls, 0.35);
  } else if (targetGroup === 'shore-forest') {
    setShorePan(-1);
    fadeAudio(audioFifth, 0);
    fadeAudio(audioGulls, 0);
    fadeAudio(audioShore, 0.5);
    fadeAudio(audioForest, 0.5);
  } else if (targetGroup === 'fifth') {
    fadeAudio(audioShore, 0);
    fadeAudio(audioGulls, 0);
    fadeAudio(audioForest, 0);
    fadeAudio(audioFifth, 0.65);
  } else {
    fadeAudio(audioShore, 0);
    fadeAudio(audioGulls, 0);
    fadeAudio(audioFifth, 0);
    fadeAudio(audioForest, 0.6);
  }
};

let hasUserInteracted = false;

const initAudioOnInteraction = (event) => {
  if (audioToggleBtn && event?.target && audioToggleBtn.contains(event.target)) {
    return;
  }
  hasUserInteracted = true;
  initShoreAudioNodes();
  if (!isMuted) {
    const contextRunning = !audioCtx || audioCtx.state === 'running';
    if (!contextRunning || allAudios.every((a) => a.paused)) {
      currentAudioGroup = null;
      updateAudioForScene(currentIndex);
    }
  }
};

['click', 'keydown', 'touchstart', 'pointerdown'].forEach((event) => {
  window.addEventListener(event, initAudioOnInteraction, { passive: true });
});

updateAudioForScene(currentIndex);

const entryOverlay = document.getElementById('entryOverlay');
const entryPrompt = document.querySelector('.entry-prompt');
const scrollPill = document.querySelector('.scroll-pill');
const scrollPillText = scrollPill?.querySelector('span:first-child');
const scrollPillArrow = scrollPill?.querySelector('.arrow');
const scrollInstruction = document.querySelector('.scroll-instruction');
const verticalMedia = window.matchMedia('(max-width: 860px), (max-height: 500px), (hover: none) and (pointer: coarse)');
const isVerticalLayout = () => verticalMedia.matches;

const updateDirectionLabels = () => {
  const vertical = isVerticalLayout();
  if (scrollPillText) {
    scrollPillText.textContent = vertical ? 'scroll down' : 'scroll right';
  }
  if (scrollPillArrow) {
    scrollPillArrow.textContent = vertical ? '\u2193' : '\u2192';
  }
  if (scrollInstruction) {
    scrollInstruction.textContent = vertical
      ? 'Scroll down to begin your adventure \u2193'
      : 'Scroll to begin your adventure \u2192';
  }
};

const updateScrollPill = (index) => {
  if (!scrollPill) {
    return;
  }
  const atLastSection = index >= sections.length - 1;
  const atPageBottom = isVerticalLayout() && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
  scrollPill.classList.toggle('is-hidden', atLastSection || atPageBottom);
};

updateDirectionLabels();

const revealEntryPrompt = () => {
  if (entryPrompt) {
    entryPrompt.classList.add('is-ready');
  }
};

if (document.fonts && document.fonts.ready) {
  Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 2000))
  ]).then(revealEntryPrompt);
} else {
  revealEntryPrompt();
}

const dismissOverlay = () => {
  if (!entryOverlay || entryOverlay.classList.contains('is-hidden')) {
    return;
  }
  entryOverlay.classList.add('is-hidden');
  hasUserInteracted = true;
  initShoreAudioNodes();
  currentAudioGroup = null;
  updateAudioForScene(currentIndex);
};

if (entryOverlay) {
  entryOverlay.addEventListener('click', dismissOverlay);
  window.addEventListener('keydown', (event) => {
    if (!entryOverlay.classList.contains('is-hidden') && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      dismissOverlay();
    }
  });
}

const goToScene = (index) => {
  if (isVerticalLayout()) {
    return;
  }
  const targetIndex = Math.max(0, Math.min(index, sections.length - 1));
  if (targetIndex === currentIndex && window.scrollX === targetIndex * window.innerWidth) {
    return;
  }

  updateAudioForScene(targetIndex);
  updateScrollPill(targetIndex);

  const startScroll = window.scrollX;
  const targetScroll = targetIndex * window.innerWidth;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(targetScroll, 0);
    currentIndex = targetIndex;
    updateScrollPill(targetIndex);
    return;
  }

  isAnimating = true;
  const startTime = performance.now();

  const step = (now) => {
    if (isVerticalLayout()) {
      isAnimating = false;
      return;
    }
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = easeInOutSine(progress);
    const nextScroll = startScroll + (targetScroll - startScroll) * easedProgress;

    window.scrollTo(nextScroll, 0);

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      window.scrollTo(targetScroll, 0);
      currentIndex = targetIndex;
      lastScrollTime = performance.now();
      isAnimating = false;
    }
  };

  requestAnimationFrame(step);
};

const getVerticalSceneIndex = () => {
  const viewportMid = window.innerHeight / 2;
  let closestIdx = 0;
  let closestDist = Infinity;
  sections.forEach((sec, idx) => {
    const rect = sec.getBoundingClientRect();
    const secMid = rect.top + rect.height / 2;
    const dist = Math.abs(secMid - viewportMid);
    if (dist < closestDist) {
      closestDist = dist;
      closestIdx = idx;
    }
  });
  return closestIdx;
};

window.addEventListener('scroll', () => {
  if (isVerticalLayout()) {
    const nextIndex = getVerticalSceneIndex();
    if (nextIndex !== currentIndex) {
      currentIndex = nextIndex;
      updateAudioForScene(currentIndex);
    }
    updateScrollPill(currentIndex);
    return;
  }
  if (!isAnimating) {
    const nextIndex = Math.round(window.scrollX / window.innerWidth);
    if (nextIndex !== currentIndex) {
      currentIndex = nextIndex;
      updateAudioForScene(currentIndex);
      updateScrollPill(currentIndex);
    }
  }
}, { passive: true });

updateScrollPill(currentIndex);

window.addEventListener('resize', () => {
  updateDirectionLabels();
  updateScrollPill(currentIndex);
  if (!isVerticalLayout() && !isAnimating) {
    window.scrollTo(currentIndex * window.innerWidth, 0);
  }
});

verticalMedia.addEventListener('change', () => {
  isAnimating = false;
  updateDirectionLabels();
  if (!isVerticalLayout()) {
    window.scrollTo(currentIndex * window.innerWidth, 0);
  }
  updateScrollPill(currentIndex);
});

window.addEventListener('wheel', (event) => {
  if (isVerticalLayout()) {
    return;
  }
  const scrollable = event.target.closest('.faq-scroll-container, .content-box');
  if (scrollable && scrollable.scrollHeight > scrollable.clientHeight + 1) {
    const atTop = scrollable.scrollTop <= 0 && event.deltaY < 0;
    const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 && event.deltaY > 0;
    if (!atTop && !atBottom) {
      return;
    }
  }

  event.preventDefault();
  const now = performance.now();
  if (isAnimating || now - lastScrollTime < cooldown) {
    return;
  }

  const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 15) {
    return;
  }

  if (delta > 0) {
    goToScene(currentIndex + 1);
  } else {
    goToScene(currentIndex - 1);
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (['input', 'textarea', 'select'].includes(event.target.tagName?.toLowerCase())) {
    return;
  }

  if (event.key === 'm' || event.key === 'M') {
    hasUserInteracted = true;
    setMuted(!isMuted);
    return;
  }

  if (isVerticalLayout()) {
    return;
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey)) {
    event.preventDefault();
    goToScene(currentIndex + 1);
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey)) {
    event.preventDefault();
    goToScene(currentIndex - 1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    goToScene(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    goToScene(sections.length - 1);
  }
});

let touchStartX = 0;
let touchStartY = 0;

window.addEventListener('touchstart', (event) => {
  if (isVerticalLayout()) {
    return;
  }
  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
}, { passive: true });

window.addEventListener('touchend', (event) => {
  if (isVerticalLayout()) {
    return;
  }
  const scrollable = event.target.closest('.faq-scroll-container, .content-box');
  if (scrollable && scrollable.scrollHeight > scrollable.clientHeight + 1) {
    const deltaY = touchStartY - event.changedTouches[0].clientY;
    const atTop = scrollable.scrollTop <= 0 && deltaY < 0;
    const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 && deltaY > 0;
    if (!atTop && !atBottom) {
      return;
    }
  }

  const deltaX = touchStartX - event.changedTouches[0].clientX;
  const deltaY = touchStartY - event.changedTouches[0].clientY;

  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    if (Math.abs(deltaX) > 35) {
      if (deltaX > 0) {
        goToScene(currentIndex + 1);
      } else {
        goToScene(currentIndex - 1);
      }
    }
  } else {
    if (Math.abs(deltaY) > 45) {
      if (deltaY > 0) {
        goToScene(currentIndex + 1);
      } else {
        goToScene(currentIndex - 1);
      }
    }
  }
}, { passive: true });

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    entry.target.classList.toggle('is-visible', entry.isIntersecting);
  });
}, {
  threshold: 0.2
});

sections.forEach((section) => {
  observer.observe(section);
});