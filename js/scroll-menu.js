const ribbonBtn = document.getElementById('dashFloatNav');

const SCROLL_TABS = [
  { id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: '/assets/tabs/tab-dashboard.png' },
  { id: 'projects', label: 'Projects', href: '/projects', icon: '/assets/tabs/tab-projects.png' },
  { id: 'shop', label: 'Shop', href: '/shop', icon: '/assets/tabs/tab-shop.png' },
  { id: 'simulations', label: 'Simulations', href: '/simulations', icon: '/assets/tabs/tab-simulations.png' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: '/assets/tabs/tab-settings.png' }
];

function getActiveTabId() {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/shop')) return 'shop';
  if (path.startsWith('/simulations')) return 'simulations';
  if (path.startsWith('/settings')) return 'settings';
  if (path.startsWith('/projects')) return 'projects';
  return 'dashboard';
}

let scrollBackdrop = null;

function closeScrollMenu() {
  if (!scrollBackdrop) return;
  scrollBackdrop.classList.add('hidden');
  scrollBackdrop.setAttribute('aria-hidden', 'true');
  if (ribbonBtn) {
    ribbonBtn.setAttribute('aria-expanded', 'false');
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

  const bg = document.createElement('img');
  bg.className = 'scroll-menu-bg';
  bg.src = '/assets/scroll.png';
  bg.alt = '';
  bg.setAttribute('aria-hidden', 'true');
  frame.appendChild(bg);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'scroll-menu-close';
  closeBtn.setAttribute('aria-label', 'Close scroll');
  closeBtn.textContent = '\u00d7';
  closeBtn.addEventListener('click', closeScrollMenu);
  frame.appendChild(closeBtn);

  const tabsBar = document.createElement('nav');
  tabsBar.className = 'scroll-menu-tabs';
  tabsBar.setAttribute('aria-label', 'Chronicles sections');

  const activeId = getActiveTabId();
  for (const tab of SCROLL_TABS) {
    const link = document.createElement('a');
    link.className = 'scroll-menu-tab';
    link.href = tab.href;
    if (tab.id === activeId) {
      link.setAttribute('aria-current', 'page');
    }

    const icon = document.createElement('img');
    icon.src = tab.icon;
    icon.alt = '';
    icon.className = 'scroll-menu-tab-icon';
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'scroll-menu-tab-label';
    label.textContent = tab.label;

    link.appendChild(icon);
    link.appendChild(label);
    link.addEventListener('click', () => {
      closeScrollMenu();
    });
    tabsBar.appendChild(link);
  }
  frame.appendChild(tabsBar);

  const body = document.createElement('div');
  body.className = 'scroll-menu-body';

  const rule = document.createElement('hr');
  rule.className = 'scroll-menu-rule';
  body.appendChild(rule);

  const activeTab = SCROLL_TABS.find((t) => t.id === activeId) || SCROLL_TABS[0];
  const heading = document.createElement('h2');
  heading.className = 'scroll-menu-heading';
  heading.textContent = activeTab.label;
  body.appendChild(heading);

  const note = document.createElement('p');
  note.className = 'scroll-menu-note';
  note.textContent = activeTab.id === 'shop'
    ? 'Pick a section above to leave the Village Shop.'
    : 'Pick a tab along the scroll roll above to travel between sections.';
  body.appendChild(note);

  frame.appendChild(body);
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
