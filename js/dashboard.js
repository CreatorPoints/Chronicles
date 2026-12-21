const logoutBtn = document.getElementById('logoutBtn');
const launchMain = document.getElementById('launchMain');
const deskMain = document.getElementById('deskMain');
const dashFloatNav = document.getElementById('dashFloatNav');
const countdownDays = document.getElementById('countdownDays');
const countdownHours = document.getElementById('countdownHours');
const countdownMinutes = document.getElementById('countdownMinutes');
const countdownSeconds = document.getElementById('countdownSeconds');
const hackatimePill = document.getElementById('hackatimePill');
const eligibilityPill = document.getElementById('eligibilityPill');
const dashGreeting = document.getElementById('dashGreeting');
const dashFramesValue = document.getElementById('dashFramesValue');
const dashFramesUsd = document.getElementById('dashFramesUsd');
const totalHoursVal = document.getElementById('totalHoursVal');
const journeySummary = document.getElementById('journeySummary');
const journeyRailFill = document.getElementById('journeyRailFill');
const journeyTrack = document.getElementById('journeyTrack');
const journeyWhisper = document.getElementById('journeyWhisper');
const statApprovedHours = document.getElementById('statApprovedHours');
const statAwaitingHours = document.getElementById('statAwaitingHours');
const statNotShippedHours = document.getElementById('statNotShippedHours');
const nodeShoreValue = document.getElementById('nodeShoreValue');
const filmstripReel = document.getElementById('filmstripReel');
const stallGrid = document.getElementById('stallGrid');
const stallFocusText = document.getElementById('stallFocusText');

const LAUNCH_UTC_MS = Date.UTC(2027, 2, 23, 18, 30, 0);
const ORGANISER_SLACK_ID = 'U0BQFSHAV9T';

const STAGE_WHISPERS = {
  shore: 'Seashore: Hack Club Auth & Kairos focus tracking connected. Your adventure begins on the shore!',
  unshipped: 'Driftwood Camp: Hours coded before hitting ship. Polish your story and submit when ready!',
  review: 'Lantern Bridge: Builds queued with reviewers & admins awaiting payout.',
  village: 'Village Hearth: Approved stories turned into spendable Frames!'
};

const FALLBACK_STALL_ITEMS = [
  { id: 1, name: 'Official Stickers', image_url: '/assets/shop/stickers.png', frames_price: null },
  { id: 2, name: 'Steam Grant', image_url: '/assets/shop/steam-grant.png', frames_price: null },
  { id: 3, name: 'Wacom Intuos S', image_url: '/assets/shop/wacom-intuos-s.jpg', frames_price: null },
  { id: 4, name: 'XP-Pen Mini7', image_url: '/assets/shop/xppen-deco-mini7.jpg', frames_price: null },
  { id: 5, name: 'FL Studio License', image_url: '/assets/shop/fl-studio.png', frames_price: null }
];

let currentStats = { approvedHours: 0, awaitingReviewHours: 0, notShippedHours: 0 };
let currentFramesBalance = 0;

function padTwo(value) {
  return String(value).padStart(2, '0');
}

function computeIstCountdown(nowMs) {
  const remainingMs = Math.max(0, LAUNCH_UTC_MS - nowMs);
  return {
    days: Math.floor(remainingMs / 86400000),
    hours: Math.floor((remainingMs % 86400000) / 3600000),
    minutes: Math.floor((remainingMs % 3600000) / 60000),
    seconds: Math.floor((remainingMs % 60000) / 1000)
  };
}

function renderCountdown() {
  if (!countdownDays || !countdownHours || !countdownMinutes || !countdownSeconds) {
    return;
  }
  const parts = computeIstCountdown(Date.now());
  countdownDays.textContent = String(parts.days);
  countdownHours.textContent = padTwo(parts.hours);
  countdownMinutes.textContent = padTwo(parts.minutes);
  countdownSeconds.textContent = padTwo(parts.seconds);
}

function startCountdownLoop() {
  if (!countdownDays) {
    return;
  }
  renderCountdown();
  setInterval(renderCountdown, 250);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderCountdown();
    }
  });
}

function formatHours(value) {
  const num = Number(value);
  return `${(Number.isFinite(num) && num >= 0 ? num : 0).toFixed(1)}h`;
}

function resolveImageSrc(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (/^\/assets\/[a-zA-Z0-9_\/-]+\.(png|jpg|jpeg|webp|svg|gif)$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      return parsed.toString();
    }
  } catch {}
  return '';
}

function setChipState(el, label, ok) {
  if (!el) return;
  el.textContent = label;
  el.classList.toggle('desk-chip-ok', Boolean(ok));
  el.classList.toggle('desk-chip-warn', !ok);
}

function renderFrames(frames) {
  currentFramesBalance = Math.max(0, Math.round(Number(frames) || 0));
  if (dashFramesValue) {
    dashFramesValue.textContent = String(currentFramesBalance);
  }
  if (dashFramesUsd) {
    dashFramesUsd.textContent = `$${(currentFramesBalance / 10).toFixed(2)} in the village`;
  }
}

function updateJourneyMap(stats = {}, trackerOk = true) {
  const approved = Math.max(0, Number(stats.approvedHours) || 0);
  const awaiting = Math.max(0, Number(stats.awaitingReviewHours) || 0);
  const unshipped = Math.max(0, Number(stats.notShippedHours) || 0);
  currentStats = { approvedHours: approved, awaitingReviewHours: awaiting, notShippedHours: unshipped };

  if (statApprovedHours) statApprovedHours.textContent = formatHours(approved);
  if (statAwaitingHours) statAwaitingHours.textContent = formatHours(awaiting);
  if (statNotShippedHours) statNotShippedHours.textContent = formatHours(unshipped);
  if (nodeShoreValue) nodeShoreValue.textContent = trackerOk ? 'Ready' : 'Setup';

  const total = approved + awaiting + unshipped;
  if (totalHoursVal) {
    totalHoursVal.textContent = formatHours(total);
  }

  const reachedUnshipped = total > 0;
  const reachedReview = awaiting > 0 || approved > 0;
  const reachedVillage = approved > 0;

  const progressPct = reachedVillage ? 100 : (reachedReview ? 66 : (reachedUnshipped ? 33 : 4));
  if (journeyRailFill) {
    journeyRailFill.style.width = `${progressPct}%`;
  }

  if (journeySummary) {
    if (reachedVillage) {
      journeySummary.textContent = 'You reached the Village Hearth! Keep adding scenes or visit the Trade Stall.';
    } else if (reachedReview) {
      journeySummary.textContent = 'Crossing Lantern Bridge — your latest ship is with reviewers!';
    } else if (reachedUnshipped) {
      journeySummary.textContent = 'Set up at Driftwood Camp. Ship a game in Projects to cross Lantern Bridge!';
    } else {
      journeySummary.textContent = 'Your dino friend is waiting on the shore. Log hours and ship stories to advance!';
    }
  }

  if (journeyTrack) {
    for (const node of journeyTrack.querySelectorAll('.journey-node')) {
      const stage = node.dataset.stage;
      const reached = (
        (stage === 'shore' && trackerOk) ||
        (stage === 'unshipped' && reachedUnshipped) ||
        (stage === 'review' && reachedReview) ||
        (stage === 'village' && reachedVillage)
      );
      node.classList.toggle('is-reached', reached);
    }
  }
}

function renderFilmstrip(ships = []) {
  if (!filmstripReel) return;
  filmstripReel.replaceChildren();

  ships.forEach((ship, index) => {
    const cell = document.createElement('article');
    cell.className = 'film-cell';

    const top = document.createElement('div');
    top.className = 'film-cell-top';

    const scene = document.createElement('span');
    scene.className = 'film-scene-tag';
    scene.textContent = `SCENE ${String(index + 1).padStart(2, '0')}`;

    const stamp = document.createElement('span');
    stamp.className = 'film-stamp';
    if (ship.status === 'approved') {
      stamp.classList.add('film-stamp-approved');
    } else if (ship.status && ship.status !== 'not shipped') {
      stamp.classList.add('film-stamp-review');
    }
    stamp.textContent = ship.statusLabel || ship.status || 'draft';

    top.appendChild(scene);
    top.appendChild(stamp);

    const title = document.createElement('h3');
    title.className = 'film-cell-title';
    title.textContent = ship.title || 'Untitled Story';

    const meta = document.createElement('div');
    meta.className = 'film-cell-meta';
    meta.textContent = `${formatHours(ship.hours)} logged · ${Number(ship.frames || 0)} Frames`;

    cell.appendChild(top);
    cell.appendChild(title);
    cell.appendChild(meta);
    filmstripReel.appendChild(cell);
  });

  const addCell = document.createElement('a');
  addCell.className = 'film-cell-empty';
  addCell.href = '/projects';

  const addTitle = document.createElement('strong');
  addTitle.className = 'film-cell-title';
  addTitle.textContent = ships.length ? '+ Next Scene' : '+ First Chronicle';

  const addSub = document.createElement('span');
  addSub.className = 'section-sub';
  addSub.textContent = 'Ship a narrative game with art, audio & rich storytelling';

  addCell.appendChild(addTitle);
  addCell.appendChild(addSub);
  filmstripReel.appendChild(addCell);
}

function renderStall(items = []) {
  if (!stallGrid) return;
  stallGrid.replaceChildren();
  const visibleItems = items.slice(0, 5);

  for (const item of visibleItems) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'stall-item';

    const wrap = document.createElement('div');
    wrap.className = 'stall-thumb-wrap';
    const safeSrc = resolveImageSrc(item.image_url);
    if (safeSrc) {
      const img = document.createElement('img');
      img.className = 'stall-thumb';
      img.src = safeSrc;
      img.alt = item.name || 'Reward';
      img.loading = 'lazy';
      wrap.appendChild(img);
    }

    const name = document.createElement('strong');
    name.className = 'stall-item-name';
    name.textContent = item.name || 'Reward';

    const hasPrice = item.frames_price !== null && item.frames_price !== undefined;
    const price = document.createElement('span');
    price.className = 'stall-item-price';
    price.textContent = hasPrice ? `${item.frames_price} Frames` : 'N/A Frames';

    card.appendChild(wrap);
    card.appendChild(name);
    card.appendChild(price);

    card.addEventListener('click', () => {
      for (const other of stallGrid.querySelectorAll('.stall-item')) {
        other.classList.toggle('is-selected', other === card);
      }
      if (!stallFocusText) return;
      if (!hasPrice) {
        stallFocusText.textContent = `${item.name}: pricing opens soon in the Village Shop (N/A right now).`;
      } else if (currentFramesBalance >= item.frames_price) {
        stallFocusText.textContent = `${item.name}: ready to claim! You have ${currentFramesBalance} of ${item.frames_price} Frames.`;
      } else {
        const needed = item.frames_price - currentFramesBalance;
        const hrsNeeded = (needed / 50).toFixed(1);
        stallFocusText.textContent = `${item.name}: ${needed} more Frames (~${hrsNeeded}h at $5/hr) to go.`;
      }
    });

    stallGrid.appendChild(card);
  }
}

if (journeyTrack) {
  journeyTrack.addEventListener('click', (event) => {
    const node = event.target.closest('.journey-node');
    if (!node || !journeyWhisper) return;
    for (const other of journeyTrack.querySelectorAll('.journey-node')) {
      other.classList.toggle('is-selected', other === node);
    }
    const stage = node.dataset.stage;
    const detail = STAGE_WHISPERS[stage] || '';
    if (stage === 'village') {
      journeyWhisper.textContent = `${detail} (${formatHours(currentStats.approvedHours)} approved)`;
    } else if (stage === 'review') {
      journeyWhisper.textContent = `${detail} (${formatHours(currentStats.awaitingReviewHours)} awaiting review)`;
    } else if (stage === 'unshipped') {
      journeyWhisper.textContent = `${detail} (${formatHours(currentStats.notShippedHours)} not shipped)`;
    } else {
      journeyWhisper.textContent = detail;
    }
  });
}

const isOrganiserSession = (data) => {
  const slackId = typeof data?.user?.slack_id === 'string' ? data.user.slack_id.trim().toUpperCase() : '';
  return data?.role === 'admin' && slackId === ORGANISER_SLACK_ID;
};

const showOrganiserDashboard = async (data) => {
  document.body.classList.add('is-organiser');
  if (launchMain) {
    launchMain.classList.add('hidden');
    launchMain.setAttribute('aria-hidden', 'true');
  }
  if (deskMain) {
    deskMain.classList.remove('hidden');
    deskMain.removeAttribute('aria-hidden');
  }
  if (dashFloatNav) {
    dashFloatNav.classList.remove('hidden');
    dashFloatNav.removeAttribute('aria-hidden');
  }

  const displayName = (data.user?.name || data.user?.nickname || 'Traveler').trim();
  if (dashGreeting) {
    dashGreeting.textContent = `Welcome ashore, ${displayName}`;
  }
  const kairosLabel = data.kairosLinked ? 'Kairos Linked' : (data.kairosConfigured ? 'Kairos Ready' : 'Kairos Pending Key');
  setChipState(hackatimePill, kairosLabel, Boolean(data.kairosConfigured));
  setChipState(eligibilityPill, data.user?.ysws_eligible ? 'YSWS Eligible' : 'Verification Pending', Boolean(data.user?.ysws_eligible));

  document.body.classList.add('is-authenticated');

  const [dashRes, shopRes] = await Promise.all([
    fetch('/auth/dashboard', { credentials: 'same-origin' }).catch(() => null),
    fetch('/auth/shop', { credentials: 'same-origin' }).catch(() => null)
  ]);

  if (dashRes && dashRes.ok) {
    const dashData = await dashRes.json();
    updateJourneyMap(dashData.stats || {}, Boolean(data.kairosConfigured));
    renderFilmstrip(Array.isArray(dashData.ships) ? dashData.ships : []);
  } else {
    updateJourneyMap({}, Boolean(data.kairosConfigured));
    renderFilmstrip([]);
  }

  if (shopRes && shopRes.ok) {
    const shopData = await shopRes.json();
    renderFrames(shopData.framesBalance ?? 0);
    renderStall(Array.isArray(shopData.items) && shopData.items.length ? shopData.items : FALLBACK_STALL_ITEMS);
  } else {
    renderFrames(0);
    renderStall(FALLBACK_STALL_ITEMS);
  }
};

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
    const organiser = isOrganiserSession(data);
    const normalizedPath = window.location.pathname.replace(/\/+$/, '');
    if (!organiser && Date.now() < LAUNCH_UTC_MS && normalizedPath !== '/dashboard' && normalizedPath !== '/dashboard.html') {
      window.location.replace('/dashboard');
      return;
    }
    if (organiser && (normalizedPath === '/dashboard' || normalizedPath === '/dashboard.html')) {
      await showOrganiserDashboard(data);
      return;
    }
    document.body.classList.add('is-authenticated');
    startCountdownLoop();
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
