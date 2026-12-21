(() => {
  const INTRO_STORAGE_KEY = 'chronicles_intro_seen';
  const CHAR_DELAY_MS = 34;
  const MURMUR_CHAR_DELAY_MS = 62;
  const COMMA_DELAY_MS = 140;
  const SENTENCE_DELAY_MS = 240;

  const DIALOGUE_NODES = {
    intro: {
      speaker: 'Village Storyteller',
      segments: [
        {
          text: 'Welcome! I am the Village Storyteller, and welcome to our small little village!'
        }
      ],
      options: [
        { label: 'Why are you here?', next: 'flood' }
      ]
    },
    flood: {
      speaker: 'Village Storyteller',
      segments: [
        {
          text: 'Long ago, a great flood has hit our village, and I was the only one affected.'
        },
        {
          text: ' I wonder how...',
          pauseBeforeMs: 750,
          murmur: true
        }
      ],
      options: [
        { label: "Alas! So why don't you just... walk back into the village?", next: 'forest' }
      ]
    },
    forest: {
      speaker: 'Village Storyteller',
      segments: [
        {
          text: "I would have, but the thing is I don't know which path leads to the village, and amongst the village and us lies a great forest with full of dangers and adventure, which I alone can never cross!"
        }
      ],
      options: [
        { label: 'Then lets get through this TOGETHER!', next: 'together' }
      ]
    },
    together: {
      speaker: 'Village Storyteller',
      segments: [
        {
          text: "Really? Thats awesome! Since there are some stuffs you don't know about this island, Ill help you out while we advance the path."
        }
      ],
      options: [
        { label: 'Cool! What do I get in return?', next: 'funding' }
      ]
    },
    funding: {
      speaker: 'Village Storyteller',
      segments: [
        {
          text: 'Our adventure is foretold in the village. And yes, the village loves stories so much that they fund it.'
        },
        {
          text: ' Thats why i got storytelling as a profession lol',
          pauseBeforeMs: 750,
          murmur: true
        }
      ],
      markSeenOnFinish: true,
      options: [
        { label: 'Continue', action: 'end' },
        { label: 'Replay', next: 'intro' }
      ]
    }
  };

  let audioCtx = null;
  let typingTimer = null;
  let isTyping = false;
  let currentNodeId = 'intro';
  let initialized = false;
  let boxEl = null;
  let speakerEl = null;
  let textEl = null;
  let optionsEl = null;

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

  const playVoiceBlip = (murmur = false) => {
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') {
      return;
    }
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = murmur ? 'sine' : 'triangle';
      const baseFreq = murmur ? 132 : 195;
      const variance = murmur ? 24 : 45;
      const peakGain = murmur ? 0.014 : 0.04;
      osc.frequency.setValueAtTime(baseFreq + Math.random() * variance, now);
      gain.gain.setValueAtTime(peakGain, now);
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

  const getCharDelay = (ch, murmur) => {
    if (murmur) {
      if (ch === '.') {
        return 200;
      }
      return MURMUR_CHAR_DELAY_MS;
    }
    if (ch === '.' || ch === '!' || ch === '?') {
      return SENTENCE_DELAY_MS;
    }
    if (ch === ',') {
      return COMMA_DELAY_MS;
    }
    return CHAR_DELAY_MS;
  };

  const clearTimer = () => {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
  };

  const endIntro = () => {
    clearTimer();
    isTyping = false;
    markIntroSeen();
    document.body.classList.remove('is-intro-active');
    if (optionsEl) {
      optionsEl.replaceChildren();
      optionsEl.classList.add('hidden');
      optionsEl.setAttribute('aria-hidden', 'true');
    }
    if (boxEl) {
      boxEl.classList.add('hidden');
      boxEl.classList.remove('is-done');
      boxEl.setAttribute('aria-hidden', 'true');
    }
  };

  const renderOptions = (options = []) => {
    if (!optionsEl) {
      return;
    }
    optionsEl.replaceChildren();
    if (!options.length) {
      optionsEl.classList.add('hidden');
      optionsEl.setAttribute('aria-hidden', 'true');
      return;
    }
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dialogue-option-btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        ensureAudioContext();
        if (opt.action === 'end') {
          endIntro();
        } else if (opt.next) {
          playNode(opt.next);
        }
      });
      optionsEl.appendChild(btn);
    });
    optionsEl.classList.remove('hidden');
    optionsEl.removeAttribute('aria-hidden');
  };

  const finishCurrentNode = () => {
    const node = DIALOGUE_NODES[currentNodeId];
    if (!node || !textEl || !boxEl) {
      return;
    }
    clearTimer();
    isTyping = false;
    textEl.replaceChildren();
    node.segments.forEach((seg) => {
      const span = document.createElement('span');
      if (seg.murmur) {
        span.className = 'dialogue-murmur';
      }
      span.textContent = seg.text;
      textEl.appendChild(span);
    });
    boxEl.classList.add('is-done');
    renderOptions(node.options);
    if (node.markSeenOnFinish) {
      markIntroSeen();
    }
  };

  const playNode = (nodeId) => {
    const node = DIALOGUE_NODES[nodeId];
    if (!node || !boxEl || !speakerEl || !textEl || !optionsEl) {
      return;
    }
    clearTimer();
    currentNodeId = nodeId;
    document.body.classList.add('is-intro-active');
    speakerEl.textContent = node.speaker;
    textEl.replaceChildren();
    optionsEl.replaceChildren();
    optionsEl.classList.add('hidden');
    optionsEl.setAttribute('aria-hidden', 'true');
    boxEl.classList.remove('hidden', 'is-done');
    boxEl.removeAttribute('aria-hidden');

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      finishCurrentNode();
      return;
    }

    isTyping = true;
    let segIndex = 0;
    let charIndex = 0;
    let currentSpan = null;

    const createSegmentSpan = (seg) => {
      const span = document.createElement('span');
      if (seg.murmur) {
        span.className = 'dialogue-murmur';
      }
      textEl.appendChild(span);
      return span;
    };

    const step = () => {
      if (!isTyping) {
        return;
      }
      const seg = node.segments[segIndex];
      if (!seg) {
        typingTimer = null;
        isTyping = false;
        boxEl.classList.add('is-done');
        renderOptions(node.options);
        if (node.markSeenOnFinish) {
          markIntroSeen();
        }
        return;
      }

      if (charIndex === 0 && !currentSpan) {
        if (seg.pauseBeforeMs) {
          currentSpan = createSegmentSpan(seg);
          typingTimer = setTimeout(step, seg.pauseBeforeMs);
          return;
        }
        currentSpan = createSegmentSpan(seg);
      }

      const ch = seg.text.charAt(charIndex);
      currentSpan.textContent += ch;
      if (/[a-zA-Z0-9]/.test(ch)) {
        playVoiceBlip(Boolean(seg.murmur));
      }
      charIndex += 1;

      if (charIndex < seg.text.length) {
        typingTimer = setTimeout(step, getCharDelay(ch, Boolean(seg.murmur)));
      } else {
        segIndex += 1;
        charIndex = 0;
        currentSpan = null;
        typingTimer = setTimeout(step, 0);
      }
    };

    step();
  };

  const ensureInit = () => {
    if (initialized) {
      return Boolean(boxEl && speakerEl && textEl && optionsEl);
    }
    boxEl = document.getElementById('storyDialogue');
    speakerEl = document.getElementById('dialogueSpeaker');
    textEl = document.getElementById('dialogueText');
    optionsEl = document.getElementById('dialogueOptions');
    if (!boxEl || !speakerEl || !textEl || !optionsEl) {
      return false;
    }

    const handleSkip = () => {
      ensureAudioContext();
      if (isTyping) {
        finishCurrentNode();
      }
    };

    const unlockAudio = () => {
      ensureAudioContext();
    };

    boxEl.addEventListener('click', handleSkip);
    boxEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleSkip();
      }
    });
    ['pointerdown', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, unlockAudio, { once: true, passive: true });
    });

    initialized = true;
    return true;
  };

  const startStorytellerIntro = (options = {}) => {
    if (!ensureInit()) {
      return;
    }
    if (!options.force && hasSeenIntro()) {
      return;
    }
    playNode('intro');
  };

  window.startStorytellerIntro = startStorytellerIntro;
})();
