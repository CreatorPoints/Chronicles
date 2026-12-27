function createWorldJoystick() {
  const MAX_RADIUS = 44;
  const DEADZONE = 0.12;

  const base = document.createElement('div');
  base.className = 'world-joystick-base hidden';
  base.setAttribute('aria-hidden', 'true');

  const knob = document.createElement('div');
  knob.className = 'world-joystick-knob';
  base.appendChild(knob);

  document.body.appendChild(base);

  let activePointerId = null;
  let originX = 0;
  let originY = 0;
  let vecX = 0;
  let vecY = 0;
  let onChange = null;

  const isUiTarget = (target) => {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(target.closest('button, a, input, textarea, select, .top-bar, .scroll-menu-backdrop, .dialogue-box, .dialogue-options, .dash-launch-card, .world-loader'));
  };

  const reset = () => {
    activePointerId = null;
    vecX = 0;
    vecY = 0;
    base.classList.add('hidden');
    knob.style.transform = 'translate3d(-50%, -50%, 0)';
  };

  const updateFromPointer = (clientX, clientY) => {
    const rawDx = clientX - originX;
    const rawDy = clientY - originY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawDy, rawDx);
    const kx = clampedDist * Math.cos(angle);
    const ky = clampedDist * Math.sin(angle);
    knob.style.transform = `translate3d(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px), 0)`;

    const norm = dist / MAX_RADIUS;
    if (norm < DEADZONE) {
      vecX = 0;
      vecY = 0;
    } else {
      const scaled = Math.min(1, norm);
      vecX = Math.cos(angle) * scaled;
      vecY = Math.sin(angle) * scaled;
    }
    if (onChange) onChange();
  };

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    if (activePointerId !== null) return;
    if (isUiTarget(event.target)) return;
    if (document.body.classList.contains('is-intro-active')) return;
    if (!document.body.classList.contains('is-organiser')) return;
    const scene = document.getElementById('worldScene');
    if (!scene || scene.classList.contains('hidden')) return;
    if (event.clientX > window.innerWidth * 0.5) return;

    activePointerId = event.pointerId;
    originX = event.clientX;
    originY = event.clientY;
    base.style.left = `${originX}px`;
    base.style.top = `${originY}px`;
    base.classList.remove('hidden');
    knob.style.transform = 'translate3d(-50%, -50%, 0)';
    vecX = 0;
    vecY = 0;
  }, { passive: true });

  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activePointerId) return;
    event.preventDefault();
    updateFromPointer(event.clientX, event.clientY);
  }, { passive: false });

  const endTouch = (event) => {
    if (event.pointerId !== activePointerId) return;
    reset();
  };

  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });

  return {
    getVector: () => ({ x: vecX, y: vecY }),
    isJoystickPointer: (id) => activePointerId !== null && id === activePointerId,
    setChangeHandler: (fn) => {
      onChange = typeof fn === 'function' ? fn : null;
    }
  };
}

window.worldJoystick = createWorldJoystick();
