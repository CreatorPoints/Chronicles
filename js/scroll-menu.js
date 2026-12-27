const ribbonBtn = document.getElementById('dashFloatNav');

const SCROLL_TABS = [
  { id: 'dashboard', label: 'Dashboard', href: '/world', icon: '/assets/tabs/tab-dashboard.png' },
  { id: 'projects', label: 'Projects', href: '/projects', icon: '/assets/tabs/tab-projects.png' },
  { id: 'shop', label: 'Shop', href: '/shop', icon: '/assets/tabs/tab-shop.png' },
  { id: 'simulations', label: 'Simulations', href: '/simulations', icon: '/assets/tabs/tab-simulations.png' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: '/assets/tabs/tab-settings.png' }
];

const STATUS_LABELS = {
  pending: 'Pending',
  reviewer_approved: 'Awaiting Admin Review',
  approved: 'Approved',
  rejected: 'Rejected'
};

function getActiveTabId() {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/shop')) return 'shop';
  if (path.startsWith('/simulations')) return 'simulations';
  if (path.startsWith('/settings')) return 'settings';
  if (path.startsWith('/projects')) return 'projects';
  return 'dashboard';
}

function sanitizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
      return parsed.toString();
    }
  } catch {}
  return '';
}

let scrollBackdrop = null;
let scrollBodyContent = null;
let scrollTabsBar = null;
let currentScrollTab = getActiveTabId();

function closeScrollMenu() {
  if (!scrollBackdrop) return;
  scrollBackdrop.classList.add('hidden');
  scrollBackdrop.setAttribute('aria-hidden', 'true');
  if (ribbonBtn) {
    ribbonBtn.setAttribute('aria-expanded', 'false');
  }
}

function makeStat(label, value) {
  const card = document.createElement('div');
  card.className = 'scroll-stat-card';
  const lbl = document.createElement('span');
  lbl.className = 'scroll-stat-label';
  lbl.textContent = label;
  const val = document.createElement('strong');
  val.className = 'scroll-stat-value';
  val.textContent = value;
  card.appendChild(lbl);
  card.appendChild(val);
  return card;
}

function setLoading(text) {
  scrollBodyContent.replaceChildren();
  const p = document.createElement('p');
  p.className = 'scroll-menu-note';
  p.textContent = text;
  scrollBodyContent.appendChild(p);
}

async function renderDashboardTab() {
  setLoading('Loading dashboard...');
  try {
    const [meRes, dashRes, shopRes] = await Promise.all([
      fetch('/auth/me', { credentials: 'same-origin' }),
      fetch('/auth/dashboard', { credentials: 'same-origin' }),
      fetch('/auth/shop', { credentials: 'same-origin' })
    ]);
    if (!meRes.ok) {
      setLoading('Sign in to view your dashboard.');
      return;
    }
    const me = await meRes.json();
    const dash = dashRes.ok ? await dashRes.json() : { stats: {} };
    const shop = shopRes.ok ? await shopRes.json() : null;
    const stats = dash.stats || {};

    scrollBodyContent.replaceChildren();
    const h = document.createElement('h2');
    h.className = 'scroll-menu-heading';
    const displayName = me.user?.display_name || me.user?.nickname || me.user?.name || 'Storyteller';
    h.textContent = `Welcome, ${displayName}`;
    scrollBodyContent.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'scroll-stats-grid';
    if (shop) {
      grid.appendChild(makeStat('Frames Balance', String(Number(shop.framesBalance || 0))));
    }
    grid.appendChild(makeStat('Approved Hours', `${Number(stats.approvedHours || 0)}h`));
    grid.appendChild(makeStat('Awaiting Review', `${Number(stats.awaitingReviewHours || 0)}h`));
    scrollBodyContent.appendChild(grid);
  } catch {
    setLoading('Could not load dashboard.');
  }
}

async function renderProjectsList(includeShipActions) {
  setLoading('Loading projects...');
  try {
    const res = await fetch('/auth/projects', { credentials: 'same-origin' });
    if (!res.ok) {
      setLoading('Sign in to view your projects.');
      return;
    }
    const data = await res.json();
    const projects = Array.isArray(data.projects) ? data.projects : [];

    scrollBodyContent.replaceChildren();
    const h = document.createElement('h2');
    h.className = 'scroll-menu-heading';
    h.textContent = includeShipActions ? 'Simulations' : 'Projects';
    scrollBodyContent.appendChild(h);

    if (includeShipActions) {
      const fullLink = document.createElement('a');
      fullLink.className = 'scroll-action-btn';
      fullLink.href = '/simulations';
      fullLink.textContent = 'Open Full Simulations Page';
      scrollBodyContent.appendChild(fullLink);
    }

    if (!projects.length) {
      const empty = document.createElement('p');
      empty.className = 'scroll-menu-note';
      empty.textContent = 'No projects created yet.';
      scrollBodyContent.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'scroll-list';
    for (const proj of projects) {
      const row = document.createElement('div');
      row.className = 'scroll-list-row';

      const head = document.createElement('div');
      head.className = 'scroll-list-head';
      const title = document.createElement('strong');
      if (typeof proj.uid === 'string' && /^[a-f0-9]{16}$/i.test(proj.uid)) {
        const a = document.createElement('a');
        a.href = `/projects/${encodeURIComponent(proj.uid.toLowerCase())}`;
        a.className = 'scroll-inline-link';
        a.textContent = proj.name || 'Untitled Project';
        title.appendChild(a);
      } else {
        title.textContent = proj.name || 'Untitled Project';
      }
      const badge = document.createElement('span');
      badge.className = 'scroll-badge';
      const sub = proj.submission || null;
      badge.textContent = sub ? (STATUS_LABELS[sub.status] || sub.status) : 'Not Shipped';
      head.appendChild(title);
      head.appendChild(badge);
      row.appendChild(head);

      if (proj.description) {
        const desc = document.createElement('p');
        desc.className = 'scroll-list-desc';
        desc.textContent = proj.description;
        row.appendChild(desc);
      }

      const links = document.createElement('div');
      links.className = 'scroll-list-links';
      const safeRepo = sanitizeHttpsUrl(proj.repo_url);
      if (safeRepo) {
        const a = document.createElement('a');
        a.href = safeRepo;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'scroll-inline-link';
        a.textContent = 'Repo';
        links.appendChild(a);
      }
      const safeDemo = sanitizeHttpsUrl(proj.demo_url);
      if (safeDemo) {
        const a = document.createElement('a');
        a.href = safeDemo;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'scroll-inline-link';
        a.textContent = 'Demo';
        links.appendChild(a);
      }
      if (sub) {
        const meta = document.createElement('span');
        meta.className = 'scroll-list-meta';
        meta.textContent = sub.status === 'approved'
          ? `#${sub.id} · ${sub.hours}h · ${sub.frames_awarded}f`
          : `#${sub.id} · ${sub.hours}h`;
        links.appendChild(meta);
      }
      if (links.childNodes.length) {
        row.appendChild(links);
      }

      if (includeShipActions) {
        const actions = document.createElement('div');
        actions.className = 'scroll-list-links';
        if (!sub || sub.status === 'rejected') {
          const shipBtn = document.createElement('button');
          shipBtn.type = 'button';
          shipBtn.className = 'scroll-action-btn';
          shipBtn.textContent = sub && sub.status === 'rejected' ? 'Re-ship' : 'Ship Project';
          shipBtn.addEventListener('click', async () => {
            shipBtn.disabled = true;
            try {
              const r = await fetch(`/auth/projects/${encodeURIComponent(proj.id)}/ship`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
              });
              if (!r.ok) {
                const err = await r.json().catch(() => ({}));
                throw new Error(err.error || 'Could not ship project.');
              }
              await renderProjectsList(true);
            } catch (err) {
              shipBtn.disabled = false;
              shipBtn.textContent = err.message || 'Failed';
            }
          });
          actions.appendChild(shipBtn);
        }
        if (sub) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'scroll-action-btn is-danger';
          delBtn.textContent = 'Delete Ship';
          delBtn.addEventListener('click', async () => {
            if (!window.confirm('Delete this ship and revert awarded Frames?')) return;
            delBtn.disabled = true;
            try {
              const r = await fetch(`/auth/projects/${encodeURIComponent(proj.id)}/ship`, {
                method: 'DELETE',
                credentials: 'same-origin'
              });
              if (!r.ok) throw new Error('Could not delete ship.');
              await renderProjectsList(true);
            } catch {
              delBtn.disabled = false;
            }
          });
          actions.appendChild(delBtn);
        }
        row.appendChild(actions);
      }

      list.appendChild(row);
    }
    scrollBodyContent.appendChild(list);
  } catch {
    setLoading('Could not load projects.');
  }
}

async function renderSettingsTab() {
  setLoading('Loading settings...');
  try {
    const res = await fetch('/auth/me', { credentials: 'same-origin' });
    if (!res.ok) {
      setLoading('Sign in to edit settings.');
      return;
    }
    const me = await res.json();

    scrollBodyContent.replaceChildren();
    const h = document.createElement('h2');
    h.className = 'scroll-menu-heading';
    h.textContent = 'Settings';
    scrollBodyContent.appendChild(h);

    const form = document.createElement('form');
    form.className = 'scroll-settings-form';

    const label = document.createElement('label');
    label.className = 'scroll-field-label';
    label.textContent = 'Display Name';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 64;
    input.className = 'scroll-input';
    input.value = me.user?.display_name || '';
    input.placeholder = 'Enter display name';
    label.appendChild(input);
    form.appendChild(label);

    const saveStatus = document.createElement('span');
    saveStatus.className = 'scroll-list-meta';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'scroll-action-btn';
    saveBtn.textContent = 'Save Name';

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      saveBtn.disabled = true;
      saveStatus.textContent = '';
      try {
        const r = await fetch('/auth/display-name', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName: input.value.trim() })
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || 'Could not save name.');
        }
        saveStatus.textContent = 'Saved.';
      } catch (err) {
        saveStatus.textContent = err.message || 'Failed.';
      } finally {
        saveBtn.disabled = false;
      }
    });

    form.appendChild(saveBtn);
    form.appendChild(saveStatus);
    scrollBodyContent.appendChild(form);

    const actions = document.createElement('div');
    actions.className = 'scroll-list-links';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'scroll-action-btn';
    replayBtn.textContent = 'Replay Intro';
    replayBtn.addEventListener('click', () => {
      try {
        localStorage.removeItem('chronicles_intro_seen');
      } catch {}
      window.location.href = '/world';
    });
    actions.appendChild(replayBtn);

    const htLink = document.createElement('a');
    htLink.className = 'scroll-action-btn';
    htLink.href = me.hackatimeConnected ? '/auth/hackatime/login' : '/auth/hackatime/login';
    htLink.textContent = me.hackatimeConnected ? 'Reconnect Hackatime' : 'Connect Hackatime';
    actions.appendChild(htLink);

    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'scroll-action-btn is-danger';
    logoutBtn.textContent = 'Logout';
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      try {
        await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' });
      } catch {}
      window.location.replace('/');
    });
    actions.appendChild(logoutBtn);

    scrollBodyContent.appendChild(actions);
  } catch {
    setLoading('Could not load settings.');
  }
}

function selectScrollTab(tabId) {
  if (tabId === 'shop') {
    closeScrollMenu();
    if (!window.location.pathname.toLowerCase().startsWith('/shop')) {
      window.location.href = '/shop';
    }
    return;
  }
  currentScrollTab = tabId;
  if (scrollTabsBar) {
    for (const el of scrollTabsBar.querySelectorAll('.scroll-menu-tab')) {
      if (el.dataset.tabId === tabId) {
        el.setAttribute('aria-current', 'page');
      } else {
        el.removeAttribute('aria-current');
      }
    }
  }
  if (tabId === 'dashboard') {
    renderDashboardTab();
  } else if (tabId === 'projects') {
    renderProjectsList(false);
  } else if (tabId === 'simulations') {
    renderProjectsList(true);
  } else if (tabId === 'settings') {
    renderSettingsTab();
  }
}

function buildScrollMenu() {
  const backdrop = document.createElement('div');
  backdrop.className = 'scroll-menu-backdrop hidden';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Chronicles scroll navigation');

  const frame = document.createElement('div');
  frame.className = 'scroll-menu-frame';

  const topCap = document.createElement('div');
  topCap.className = 'scroll-cap-top';

  const bgTop = document.createElement('img');
  bgTop.className = 'scroll-slice-img';
  bgTop.src = '/assets/scroll-top.png?v=2';
  bgTop.alt = '';
  bgTop.setAttribute('aria-hidden', 'true');
  topCap.appendChild(bgTop);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'scroll-menu-close';
  closeBtn.setAttribute('aria-label', 'Close scroll');
  closeBtn.textContent = '\u00d7';
  closeBtn.addEventListener('click', closeScrollMenu);
  topCap.appendChild(closeBtn);

  const tabsBar = document.createElement('nav');
  tabsBar.className = 'scroll-menu-tabs';
  tabsBar.setAttribute('aria-label', 'Chronicles sections');
  scrollTabsBar = tabsBar;

  for (const tab of SCROLL_TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scroll-menu-tab';
    btn.dataset.tabId = tab.id;
    if (tab.id === currentScrollTab) {
      btn.setAttribute('aria-current', 'page');
    }

    const icon = document.createElement('img');
    icon.src = tab.icon;
    icon.alt = '';
    icon.className = 'scroll-menu-tab-icon';
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'scroll-menu-tab-label';
    label.textContent = tab.label;

    btn.appendChild(icon);
    btn.appendChild(label);
    btn.addEventListener('click', () => selectScrollTab(tab.id));
    tabsBar.appendChild(btn);
  }
  topCap.appendChild(tabsBar);
  frame.appendChild(topCap);

  const body = document.createElement('div');
  body.className = 'scroll-menu-body';

  const rule = document.createElement('hr');
  rule.className = 'scroll-menu-rule';
  body.appendChild(rule);

  const content = document.createElement('div');
  content.className = 'scroll-menu-content';
  scrollBodyContent = content;
  body.appendChild(content);

  frame.appendChild(body);

  const endCap = document.createElement('img');
  endCap.className = 'scroll-slice-img scroll-cap-end';
  endCap.src = '/assets/scroll-end.png?v=2';
  endCap.alt = '';
  endCap.setAttribute('aria-hidden', 'true');
  frame.appendChild(endCap);

  backdrop.appendChild(frame);

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeScrollMenu();
    }
  });

  document.body.appendChild(backdrop);
  return backdrop;
}

function toggleScrollMenu() {
  if (!scrollBackdrop) {
    scrollBackdrop = buildScrollMenu();
  }
  const isHidden = scrollBackdrop.classList.contains('hidden');
  if (isHidden) {
    scrollBackdrop.classList.remove('hidden');
    scrollBackdrop.setAttribute('aria-hidden', 'false');
    if (ribbonBtn) {
      ribbonBtn.setAttribute('aria-expanded', 'true');
    }
    const openTab = currentScrollTab === 'shop' ? 'dashboard' : currentScrollTab;
    selectScrollTab(openTab);
  } else {
    closeScrollMenu();
  }
}

if (ribbonBtn) {
  ribbonBtn.setAttribute('aria-expanded', 'false');
  ribbonBtn.setAttribute('aria-label', 'Open navigation scroll');
  ribbonBtn.addEventListener('click', toggleScrollMenu);
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && scrollBackdrop && !scrollBackdrop.classList.contains('hidden')) {
    closeScrollMenu();
  }
});

const initialParams = new URLSearchParams(window.location.search);
const requestedScrollTab = initialParams.get('scroll');
if (requestedScrollTab && ['dashboard', 'projects', 'simulations', 'settings'].includes(requestedScrollTab)) {
  currentScrollTab = requestedScrollTab;
  try {
    window.history.replaceState({}, '', window.location.pathname);
  } catch {}
  const openWhenReady = () => {
    if (ribbonBtn && !ribbonBtn.classList.contains('hidden')) {
      toggleScrollMenu();
      return;
    }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (ribbonBtn && !ribbonBtn.classList.contains('hidden')) {
        clearInterval(timer);
        toggleScrollMenu();
      } else if (tries > 20) {
        clearInterval(timer);
      }
    }, 100);
  };
  openWhenReady();
}
