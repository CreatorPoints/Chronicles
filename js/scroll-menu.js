const ribbonBtn = document.getElementById('dashFloatNav');
const IS_BETA_WORLD = document.body?.dataset?.betaWorld === 'true';
const BETA_DISABLED_TABS = new Set(['projects', 'shop', 'review']);

const SCROLL_TABS = [
  { id: 'dashboard', label: 'Dashboard', href: '/world', icon: '/assets/tabs/tab-dashboard.png' },
  { id: 'projects', label: 'Projects', href: '/projects', icon: '/assets/tabs/tab-projects.png' },
  { id: 'shop', label: 'Shop', href: '/shop', icon: '/assets/tabs/tab-shop.png' },
  { id: 'review', label: 'Review', href: '/world?scroll=review', icon: '/assets/tabs/tab-simulations.png' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: '/assets/tabs/tab-settings.png' }
];

const STATUS_LABELS = {
  pending: 'Pending',
  reviewer_approved: 'Awaiting Admin Review',
  approved: 'Approved',
  rejected: 'Rejected'
};

const ALLOWED_BANNER_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const MAX_BANNER_BYTES = 5 * 1024 * 1024;

function getActiveTabId() {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/shop')) return 'shop';
  if (path.startsWith('/review')) return 'review';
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

function buildCreateProjectForm(onCreated) {
  const form = document.createElement('form');
  form.className = 'scroll-create-form hidden';

  const makeField = (labelText, control) => {
    const label = document.createElement('label');
    label.className = 'scroll-field-label';
    label.textContent = labelText;
    label.appendChild(control);
    return label;
  };

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.maxLength = 120;
  nameInput.required = true;
  nameInput.className = 'scroll-input';
  nameInput.placeholder = 'My story-driven game';

  const descInput = document.createElement('textarea');
  descInput.rows = 2;
  descInput.maxLength = 2000;
  descInput.className = 'scroll-input';
  descInput.placeholder = 'Short pitch or story summary';

  const bannerInput = document.createElement('input');
  bannerInput.type = 'file';
  bannerInput.accept = 'image/png,image/jpeg,image/gif,image/webp';
  bannerInput.className = 'scroll-input';

  const bannerPreview = document.createElement('img');
  bannerPreview.className = 'scroll-banner-preview hidden';
  bannerPreview.alt = 'Banner preview';

  const bannerStatus = document.createElement('span');
  bannerStatus.className = 'scroll-list-meta';

  const repoInput = document.createElement('input');
  repoInput.type = 'url';
  repoInput.className = 'scroll-input';
  repoInput.placeholder = 'https://github.com/you/game';

  const demoInput = document.createElement('input');
  demoInput.type = 'url';
  demoInput.className = 'scroll-input';
  demoInput.placeholder = 'https://you.itch.io/game';

  const trackerSearch = document.createElement('input');
  trackerSearch.type = 'search';
  trackerSearch.className = 'scroll-input';
  trackerSearch.placeholder = 'Search tracked projects...';
  trackerSearch.autocomplete = 'off';

  const trackerWrap = document.createElement('div');
  trackerWrap.className = 'scroll-tracker-list';
  const trackerNote = document.createElement('span');
  trackerNote.className = 'scroll-list-meta';
  trackerNote.textContent = 'Loading tracked projects...';
  trackerWrap.appendChild(trackerNote);

  trackerSearch.addEventListener('input', () => {
    const q = trackerSearch.value.trim().toLowerCase();
    for (const row of trackerWrap.querySelectorAll('.scroll-tracker-item')) {
      const name = (row.dataset.name || '').toLowerCase();
      row.classList.toggle('hidden', Boolean(q) && !name.includes(q));
    }
  });

  const formStatus = document.createElement('span');
  formStatus.className = 'scroll-list-meta';

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'scroll-action-btn';
  submitBtn.textContent = 'Create Project';

  let uploadedBannerUrl = '';
  let uploadingBanner = false;
  let trackersLoaded = false;

  const loadTrackersOnce = async () => {
    if (trackersLoaded) return;
    trackersLoaded = true;
    const items = [];
    const [kairosRes, htRes] = await Promise.all([
      fetch('/auth/kairos', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null),
      fetch('/auth/hackatime', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null)
    ]);
    if (kairosRes && kairosRes.ok) {
      const kData = await kairosRes.json().catch(() => null);
      if (Array.isArray(kData?.projects)) {
        for (const entry of kData.projects) {
          const name = typeof entry === 'string' ? entry.trim() : (typeof entry?.name === 'string' ? entry.name.trim() : '');
          if (name) items.push({ source: 'kairos', name });
        }
      }
    }
    if (htRes && htRes.ok) {
      const hData = await htRes.json().catch(() => null);
      const list = Array.isArray(hData?.projects?.projects)
        ? hData.projects.projects
        : (Array.isArray(hData?.projects) ? hData.projects : []);
      for (const entry of list) {
        const name = typeof entry === 'string' ? entry.trim() : (typeof entry?.name === 'string' ? entry.name.trim() : '');
        if (name) items.push({ source: 'hackatime', name });
      }
    }
    trackerWrap.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('span');
      empty.className = 'scroll-list-meta';
      empty.textContent = 'No Kairos or Hackatime projects found yet.';
      trackerWrap.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement('label');
      row.className = 'scroll-tracker-item';
      row.dataset.name = item.name;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.source = item.source;
      cb.dataset.name = item.name;
      const text = document.createElement('span');
      text.textContent = item.name;
      row.appendChild(cb);
      row.appendChild(text);
      trackerWrap.appendChild(row);
    }
  };

  bannerInput.addEventListener('change', async () => {
    const file = bannerInput.files && bannerInput.files[0];
    if (!file) return;
    if (!ALLOWED_BANNER_TYPES.has(file.type)) {
      bannerInput.value = '';
      bannerStatus.textContent = 'Only PNG, JPEG, GIF, and WebP images are allowed.';
      return;
    }
    if (file.size === 0 || file.size > MAX_BANNER_BYTES) {
      bannerInput.value = '';
      bannerStatus.textContent = 'Image must be between 1 byte and 5 MB.';
      return;
    }
    uploadingBanner = true;
    submitBtn.disabled = true;
    bannerStatus.textContent = 'Uploading banner...';
    try {
      const res = await fetch('/auth/cdn/upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type },
        body: file
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Banner upload failed.');
      uploadedBannerUrl = data.url || '';
      if (uploadedBannerUrl) {
        bannerPreview.src = uploadedBannerUrl;
        bannerPreview.classList.remove('hidden');
      }
      bannerStatus.textContent = 'Banner uploaded.';
    } catch (err) {
      uploadedBannerUrl = '';
      bannerPreview.removeAttribute('src');
      bannerPreview.classList.add('hidden');
      bannerStatus.textContent = err.message || 'Banner upload failed.';
    } finally {
      uploadingBanner = false;
      submitBtn.disabled = false;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (uploadingBanner) {
      formStatus.textContent = 'Wait for the banner upload to finish.';
      return;
    }
    const name = nameInput.value.trim();
    if (!name) {
      formStatus.textContent = 'Enter a project name.';
      return;
    }
    const trackedProjects = [...trackerWrap.querySelectorAll('input[type="checkbox"]:checked')].map((cb) => ({
      source: cb.dataset.source,
      name: cb.dataset.name
    }));
    submitBtn.disabled = true;
    formStatus.textContent = '';
    try {
      const res = await fetch('/auth/projects', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: descInput.value.trim(),
          bannerUrl: uploadedBannerUrl || null,
          trackedProjects,
          repoUrl: repoInput.value.trim() || null,
          demoUrl: demoInput.value.trim() || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create project.');
      await onCreated();
    } catch (err) {
      formStatus.textContent = err.message || 'Could not create project.';
      submitBtn.disabled = false;
    }
  });

  form.appendChild(makeField('Project Name', nameInput));
  form.appendChild(makeField('Description', descInput));
  form.appendChild(makeField('Banner (optional, max 5 MB)', bannerInput));
  form.appendChild(bannerPreview);
  form.appendChild(bannerStatus);
  form.appendChild(makeField('Repo URL (optional)', repoInput));
  form.appendChild(makeField('Demo URL (optional)', demoInput));
  const trackerHeading = document.createElement('div');
  trackerHeading.className = 'scroll-field-label';
  trackerHeading.textContent = 'Tracked Projects';
  trackerHeading.appendChild(trackerSearch);
  trackerHeading.appendChild(trackerWrap);
  form.appendChild(trackerHeading);
  form.appendChild(submitBtn);
  form.appendChild(formStatus);

  return { form, loadTrackersOnce };
}

function renderReviewTab() {
  scrollBodyContent.replaceChildren();
  const h = document.createElement('h2');
  h.className = 'scroll-menu-heading';
  h.textContent = 'Review';
  scrollBodyContent.appendChild(h);

  const note = document.createElement('p');
  note.className = 'scroll-menu-note';
  note.textContent = 'Review other participants\' shipped tales here. Coming soon.';
  scrollBodyContent.appendChild(note);
}

async function renderProjectsList() {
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
    h.textContent = 'Projects';
    scrollBodyContent.appendChild(h);

    const toggleCreateBtn = document.createElement('button');
    toggleCreateBtn.type = 'button';
    toggleCreateBtn.className = 'scroll-action-btn';
    toggleCreateBtn.textContent = '+ New Project';
    const creator = buildCreateProjectForm(() => renderProjectsList());
    toggleCreateBtn.addEventListener('click', () => {
      const opening = creator.form.classList.contains('hidden');
      creator.form.classList.toggle('hidden', !opening);
      toggleCreateBtn.textContent = opening ? 'Cancel' : '+ New Project';
      if (opening) {
        creator.loadTrackersOnce();
      }
    });
    scrollBodyContent.appendChild(toggleCreateBtn);
    scrollBodyContent.appendChild(creator.form);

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
            await renderProjectsList();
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
            await renderProjectsList();
          } catch {
            delBtn.disabled = false;
          }
        });
        actions.appendChild(delBtn);
      }
      row.appendChild(actions);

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
      window.location.href = IS_BETA_WORLD ? '/beta-world' : '/world';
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
  if (IS_BETA_WORLD && BETA_DISABLED_TABS.has(tabId)) {
    return;
  }
  if (tabId === 'shop') {
    closeScrollMenu();
    if (window.worldShopGuide && typeof window.worldShopGuide.show === 'function') {
      window.worldShopGuide.show();
      return;
    }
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
    renderProjectsList();
  } else if (tabId === 'review') {
    renderReviewTab();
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
    const isDisabled = IS_BETA_WORLD && BETA_DISABLED_TABS.has(tab.id);
    if (isDisabled) {
      btn.disabled = true;
      btn.classList.add('is-disabled');
      btn.setAttribute('aria-disabled', 'true');
    } else if (tab.id === currentScrollTab) {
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
    const openTab = (currentScrollTab === 'shop' || (IS_BETA_WORLD && BETA_DISABLED_TABS.has(currentScrollTab))) ? 'dashboard' : currentScrollTab;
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
if (requestedScrollTab && ['dashboard', 'projects', 'review', 'settings'].includes(requestedScrollTab) && !(IS_BETA_WORLD && BETA_DISABLED_TABS.has(requestedScrollTab))) {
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
