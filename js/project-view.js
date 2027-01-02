const cardEl = document.getElementById('projectCard');

const STATUS_LABELS = {
  pending: 'Pending',
  reviewer_approved: 'Awaiting Admin Review',
  approved: 'Approved',
  rejected: 'Rejected'
};

function sanitizeUrl(rawUrl, httpsOnly = false) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) return '';
    if (httpsOnly && parsed.protocol !== 'https:') return '';
    if (!httpsOnly && parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function formatDate(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function makeSection(titleText) {
  const section = document.createElement('section');
  section.className = 'pv-section';
  const heading = document.createElement('h2');
  heading.className = 'pv-section-title';
  heading.textContent = titleText;
  section.appendChild(heading);
  return section;
}

function makeStat(labelText, valueText) {
  const box = document.createElement('div');
  box.className = 'pv-stat';
  const label = document.createElement('span');
  label.className = 'pv-stat-label';
  label.textContent = labelText;
  const value = document.createElement('strong');
  value.className = 'pv-stat-value';
  value.textContent = valueText;
  box.appendChild(label);
  box.appendChild(value);
  return box;
}

function renderProject(data) {
  if (!cardEl) return;
  const project = data.project || {};
  const sub = project.submission || null;
  const isOwner = Boolean(data.isOwner);
  const isOrganiser = Boolean(data.isOrganiser);

  cardEl.replaceChildren();
  document.title = `Chronicles — ${project.name || 'Project'}`;

  const safeBanner = sanitizeUrl(project.banner_url, true);
  if (safeBanner) {
    const img = document.createElement('img');
    img.src = safeBanner;
    img.alt = `${project.name || 'Project'} banner`;
    img.className = 'pv-banner';
    img.loading = 'eager';
    cardEl.appendChild(img);
  }

  const body = document.createElement('div');
  body.className = 'pv-body';

  const head = document.createElement('div');
  head.className = 'pv-head';

  const title = document.createElement('h1');
  title.className = 'pv-title';
  title.textContent = project.name || 'Untitled Project';

  const badge = document.createElement('span');
  const statusKey = sub ? sub.status : 'draft';
  badge.className = `sim-ship-badge is-${statusKey}`;
  badge.textContent = sub ? (STATUS_LABELS[sub.status] || sub.status) : 'Not Shipped';

  head.appendChild(title);
  head.appendChild(badge);
  body.appendChild(head);

  const metaRow = document.createElement('div');
  metaRow.className = 'pv-meta-row';
  if (project.uid) {
    const uidSpan = document.createElement('span');
    uidSpan.textContent = `ID: ${project.uid}`;
    metaRow.appendChild(uidSpan);
  }
  const createdText = formatDate(project.created_at);
  if (createdText) {
    const createdSpan = document.createElement('span');
    createdSpan.textContent = `Created: ${createdText}`;
    metaRow.appendChild(createdSpan);
  }
  const updatedText = formatDate(project.updated_at);
  if (updatedText && updatedText !== createdText) {
    const updatedSpan = document.createElement('span');
    updatedSpan.textContent = `Updated: ${updatedText}`;
    metaRow.appendChild(updatedSpan);
  }
  if (metaRow.childNodes.length) {
    body.appendChild(metaRow);
  }

  const descSection = makeSection('About');
  const desc = document.createElement('p');
  if (project.description) {
    desc.className = 'pv-description';
    desc.textContent = project.description;
  } else {
    desc.className = 'pv-empty';
    desc.textContent = 'No description provided.';
  }
  descSection.appendChild(desc);
  body.appendChild(descSection);

  const safeRepo = sanitizeUrl(project.repo_url, false);
  const safeDemo = sanitizeUrl(project.demo_url, false);
  if (safeRepo || safeDemo) {
    const linksSection = makeSection('Links');
    const linksWrap = document.createElement('div');
    linksWrap.className = 'pv-links';
    if (safeRepo) {
      const repoLink = document.createElement('a');
      repoLink.href = safeRepo;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      repoLink.className = 'pv-link-pill';
      repoLink.textContent = 'Repository';
      linksWrap.appendChild(repoLink);
    }
    if (safeDemo) {
      const demoLink = document.createElement('a');
      demoLink.href = safeDemo;
      demoLink.target = '_blank';
      demoLink.rel = 'noopener noreferrer';
      demoLink.className = 'pv-link-pill';
      demoLink.textContent = 'Playable Demo';
      linksWrap.appendChild(demoLink);
    }
    linksSection.appendChild(linksWrap);
    body.appendChild(linksSection);
  }

  const tracked = Array.isArray(project.tracked_projects) ? project.tracked_projects : [];
  const trackedSection = makeSection('Tracked Projects');
  if (tracked.length) {
    const tags = document.createElement('div');
    tags.className = 'sim-saved-tags';
    for (const item of tracked) {
      if (!item || typeof item.name !== 'string') continue;
      const chip = document.createElement('span');
      chip.className = 'sim-tracker-chip';
      const src = document.createElement('span');
      const sourceKey = item.source === 'kairos' ? 'kairos' : 'hackatime';
      src.className = `sim-tracker-source is-${sourceKey}`;
      src.textContent = sourceKey;
      const name = document.createElement('span');
      name.textContent = item.name;
      chip.appendChild(src);
      chip.appendChild(name);
      tags.appendChild(chip);
    }
    trackedSection.appendChild(tags);
  } else {
    const emptyTracked = document.createElement('p');
    emptyTracked.className = 'pv-empty';
    emptyTracked.textContent = 'No Kairos or Hackatime projects linked yet.';
    trackedSection.appendChild(emptyTracked);
  }
  body.appendChild(trackedSection);

  if (sub) {
    const subSection = makeSection('Submission');
    const grid = document.createElement('div');
    grid.className = 'pv-submission-grid';
    grid.appendChild(makeStat('Submission', `#${sub.id}`));
    grid.appendChild(makeStat('Tracked Hours', `${Number(sub.hours || 0)}h`));
    if (sub.status === 'approved') {
      grid.appendChild(makeStat('Frames Awarded', `${Number(sub.frames_awarded || 0)}f`));
    }
    subSection.appendChild(grid);

    const reviewedText = formatDate(sub.reviewed_at);
    if (reviewedText) {
      const reviewed = document.createElement('p');
      reviewed.className = 'sim-ship-meta';
      reviewed.textContent = `Reviewed: ${reviewedText}`;
      subSection.appendChild(reviewed);
    }
    if (sub.reviewer_notes) {
      const note = document.createElement('p');
      note.className = 'sim-ship-note';
      note.textContent = `Reviewer notes: ${sub.reviewer_notes}`;
      subSection.appendChild(note);
    }
    body.appendChild(subSection);
  }

  const canShip = isOwner && (!sub || sub.status === 'rejected');
  const canDeleteShip = isOwner && isOrganiser && Boolean(sub);
  if (canShip || canDeleteShip) {
    const actions = document.createElement('div');
    actions.className = 'pv-actions';
    const statusMsg = document.createElement('span');
    statusMsg.className = 'pv-status';
    statusMsg.setAttribute('role', 'status');
    statusMsg.setAttribute('aria-live', 'polite');

    if (canShip) {
      const shipBtn = document.createElement('button');
      shipBtn.type = 'button';
      shipBtn.className = 'sim-submit-btn';
      shipBtn.textContent = sub && sub.status === 'rejected' ? 'Re-ship Project' : 'Ship Project';
      shipBtn.addEventListener('click', async () => {
        shipBtn.disabled = true;
        statusMsg.className = 'pv-status';
        statusMsg.textContent = 'Calculating hours and shipping...';
        try {
          const r = await fetch(`/auth/projects/${encodeURIComponent(project.id)}/ship`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          const payload = await r.json().catch(() => ({}));
          if (!r.ok) {
            throw new Error(payload.error || 'Could not ship project.');
          }
          renderProject({
            ...data,
            project: payload.project || project
          });
        } catch (err) {
          shipBtn.disabled = false;
          statusMsg.className = 'pv-status is-error';
          statusMsg.textContent = err.message || 'Could not ship project.';
        }
      });
      actions.appendChild(shipBtn);
    }

    if (canDeleteShip) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'sim-delete-ship-btn';
      delBtn.textContent = 'Delete Ship';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm('Delete this ship and revert awarded Frames?')) return;
        delBtn.disabled = true;
        statusMsg.className = 'pv-status';
        statusMsg.textContent = 'Removing submission...';
        try {
          const r = await fetch(`/auth/projects/${encodeURIComponent(project.id)}/ship`, {
            method: 'DELETE',
            credentials: 'same-origin'
          });
          const payload = await r.json().catch(() => ({}));
          if (!r.ok) {
            throw new Error(payload.error || 'Could not delete ship.');
          }
          renderProject({
            ...data,
            project: payload.project || { ...project, submission_id: null, submission: null }
          });
        } catch (err) {
          delBtn.disabled = false;
          statusMsg.className = 'pv-status is-error';
          statusMsg.textContent = err.message || 'Could not delete ship.';
        }
      });
      actions.appendChild(delBtn);
    }

    actions.appendChild(statusMsg);
    body.appendChild(actions);
  }

  cardEl.appendChild(body);
  document.body.classList.add('is-authenticated');
}

async function loadProject() {
  const match = window.location.pathname.match(/^\/projects\/([a-f0-9]{16})\/?$/i);
  if (!match) {
    window.location.replace('/world');
    return;
  }
  const uid = match[1].toLowerCase();
  try {
    const res = await fetch(`/auth/projects/${encodeURIComponent(uid)}`, {
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (res.status === 401) {
      window.location.replace('/auth/login');
      return;
    }
    if (!res.ok) {
      window.location.replace('/world');
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!data.exists || !data.project) {
      window.location.replace('/world');
      return;
    }
    renderProject(data);
  } catch {
    window.location.replace('/world');
  }
}

loadProject();
