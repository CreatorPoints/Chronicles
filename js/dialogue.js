(() => {
  const INTRO_STORAGE_KEY = 'chronicles_intro_seen';
  const CHAR_DELAY_MS = 34;
  const COMMA_DELAY_MS = 140;
  const SENTENCE_DELAY_MS = 240;

  const INTRO_SCRIPT = [
    {
      speaker: 'Village Storyteller',
      text: 'Welcome! I am the Village Storyteller, and welcome to our small little village!'
    }
  ];

  let audioCtx = null;
  let typingTimer = null;
  let isTyping = false;
  let currentLineIndex = 0;

  const ensureAudioContext = () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }
    if (!audioCtx) {
      try {
        audioCtx = new AudioContextClass();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  const playVoiceBlip = () => {
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') {
      return;
    }
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195 + Math.random() * 45, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {}
  };

  const markIntroSeen = () => {
    try {
      localStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {}
  };

  const hasSeenIntro = () => {
    try {
      return localStorage.getItem(INTRO_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  };

  const getCharDelay = (ch) => {
    if (ch === '.' || ch === '!' || ch === '?') {
      return SENTENCE_DELAY_MS;
    }
    if (ch === ',') {
      return COMMA_DELAY_MS;
    }
    return CHAR_DELAY_MS;
  };

  const startStorytellerIntro = () => {
    const box = document.getElementById('storyDialogue');
    const speakerEl = document.getElementById('dialogueSpeaker');
    const textEl = document.getElementById('dialogueText');
    if (!box || !speakerEl || !textEl || !INTRO_SCRIPT.length) {
      return;
    }
    if (hasSeenIntro()) {
      return;
    }

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    currentLineIndex = 0;

    const finishCurrentLine = () => {
      if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
      }
      const line = INTRO_SCRIPT[currentLineIndex];
      textEl.textContent = line.text;
      isTyping = false;
      box.classList.add('is-done');
      if (currentLineIndex >= INTRO_SCRIPT.length - 1) {
        markIntroSeen();
      }
    };

    const typeLine = (index) => {
      const line = INTRO_SCRIPT[index];
      if (!line) {
        return;
      }
      speakerEl.textContent = line.speaker;
      textEl.textContent = '';
      box.classList.remove('hidden', 'is-done');
      box.removeAttribute('aria-hidden');

      if (prefersReducedMotion) {
        finishCurrentLine();
        return;
      }

      isTyping = true;
      let charIndex = 0;

      const step = () => {
        if (!isTyping) {
          return;
        }
        const ch = line.text.charAt(charIndex);
        textEl.textContent += ch;
        if (/[a-zA-Z0-9]/.test(ch)) {
          playVoiceBlip();
        }
        charIndex += 1;
        if (charIndex < line.text.length) {
          typingTimer = setTimeout(step, getCharDelay(ch));
        } else {
          typingTimer = null;
          isTyping = false;
          box.classList.add('is-done');
          if (currentLineIndex >= INTRO_SCRIPT.length - 1) {
            markIntroSeen();
          }
        }
      };

      step();
    };

    const handleSkip = () => {
      ensureAudioContext();
      if (isTyping) {
        finishCurrentLine();
      }
    };

    const unlockAudio = () => {
      ensureAudioContext();
    };

    box.addEventListener('click', handleSkip);
    box.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleSkip();
      }
    });
    ['pointerdown', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, unlockAudio, { once: true, passive: true });
    });

    typeLine(currentLineIndex);
  };

  window.startStorytellerIntro = startStorytellerIntro;
})();
