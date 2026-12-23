(() => {
  const formEl = document.getElementById('simProjectForm');
  const nameEl = document.getElementById('projName');
  const bannerFileEl = document.getElementById('projBannerFile');
  const bannerStatusEl = document.getElementById('projBannerStatus');
  const bannerPreviewEl = document.getElementById('projBannerPreview');
  const descEl = document.getElementById('projDescription');
  const trackerListEl = document.getElementById('projTrackerList');
  const repoEl = document.getElementById('projRepoUrl');
  const demoEl = document.getElementById('projDemoUrl');
  const submitEl = document.getElementById('projSubmit');
  const statusEl = document.getElementById('projStatus');
  const projectsListEl = document.getElementById('simProjectsList');

  if (!formEl || !nameEl || !bannerFileEl || !descEl || !trackerListEl || !repoEl || !demoEl || !submitEl || !statusEl || !projectsListEl) {
    return;
  }

  const MAX_BANNER_BYTES = 5 * 1024 * 1024;
  const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  const STATUS_LABELS = {
    pending: 'Pending Review',
    reviewer_approved: 'Waiting Admin',
    approved: 'Approved',
    rejected: 'Rejected'
  };

  let uploadedBannerUrl = '';
  let cdnConfigured = false;
  let isUploadingBanner = false;

  const setStatus = (el, text, isError = false) => {
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('is-error', isError);
    el.classList.toggle('is-ok', !isError);
  };

  const sanitizeHttpsUrl = (raw) => {
    if (typeof raw !== 'string') return '';
    try {
      const parsed = new URL(raw.trim());
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
        return parsed.toString();
      }
    } catch {}
    return '';
  };

  const renderTrackerCheckboxes = (items) => {
    trackerListEl.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('span');
      empty.className = 'sim-tracker-empty';
      empty.textContent = 'No Kairos or Hackatime projects found yet.';
      trackerListEl.appendChild(empty);
      return;
    }
    items.forEach((item) => {
      const label = document.createElement('label');
      label.className = 'sim-tracker-chip';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.source = item.source;
      checkbox.dataset.name = item.name;

      const sourceTag = document.createElement('span');
      sourceTag.className = `sim-tracker-source is-${item.source}`;
      sourceTag.textContent = item.source;

      const nameSpan = document.createElement('span');
      nameSpan.textContent = item.name;

      label.appendChild(checkbox);
      label.appendChild(sourceTag);
      label.appendChild(nameSpan);
      trackerListEl.appendChild(label);
    });
  };

  const renderSavedProjects = (projects) => {
    projectsListEl.replaceChildren();
    if (!Array.isArray(projects) || !projects.length) {
      const empty = document.createElement('p');
      empty.className = 'sim-tracker-empty';
      empty.textContent = 'No projects yet.';
      projectsListEl.appendChild(empty);
      return;
    }
    projects.forEach((proj) => {
      const card = document.createElement('article');
      card.className = 'sim-saved-project';

      const safeBanner = sanitizeHttpsUrl(proj.banner_url);
      if (safeBanner && safeBanner.startsWith('https://')) {
        const img = document.createElement('img');
        img.className = 'sim-saved-banner';
        img.src = safeBanner;
        img.alt = proj.name || 'Project banner';
        img.loading = 'lazy';
        card.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'sim-saved-body';

      const head = document.createElement('div');
      head.className = 'sim-saved-head';

      const title = document.createElement('strong');
      title.className = 'sim-saved-title';
      if (typeof proj.uid === 'string' && /^[a-f0-9]{16}$/i.test(proj.uid)) {
        const titleLink = document.createElement('a');
        titleLink.href = `/projects/${encodeURIComponent(proj.uid.toLowerCase())}`;
        titleLink.textContent = proj.name || 'Untitled Project';
        title.appendChild(titleLink);
      } else {
        title.textContent = proj.name || 'Untitled Project';
      }
      head.appendChild(title);

      const sub = proj.submission || null;
      const badge = document.createElement('span');
      badge.className = 'sim-ship-badge';
      if (sub) {
        badge.classList.add(`is-${sub.status}`);
        badge.textContent = STATUS_LABELS[sub.status] || sub.status;
      } else {
        badge.classList.add('is-draft');
        badge.textContent = 'Not Shipped';
      }
      head.appendChild(badge);
      body.appendChild(head);

      if (proj.description) {
        const desc = document.createElement('p');
        desc.className = 'sim-saved-desc';
        desc.textContent = proj.description;
        body.appendChild(desc);
      }

      if (Array.isArray(proj.tracked_projects) && proj.tracked_projects.length) {
        const tags = document.createElement('div');
        tags.className = 'sim-saved-tags';
        proj.tracked_projects.forEach((tp) => {
          const tag = document.createElement('span');
          tag.className = `sim-tracker-source is-${tp.source}`;
          tag.textContent = `${tp.source}: ${tp.name}`;
          tags.appendChild(tag);
        });
        body.appendChild(tags);
      }

      const links = document.createElement('div');
      links.className = 'sim-saved-links';
      const safeRepo = sanitizeHttpsUrl(proj.repo_url);
      if (safeRepo) {
        const a = document.createElement('a');
        a.href = safeRepo;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Repo';
        links.appendChild(a);
      }
      const safeDemo = sanitizeHttpsUrl(proj.demo_url);
      if (safeDemo) {
        const a = document.createElement('a');
        a.href = safeDemo;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Demo';
        links.appendChild(a);
      }
      if (links.childNodes.length) {
        body.appendChild(links);
      }

      if (sub) {
        const meta = document.createElement('p');
        meta.className = 'sim-ship-meta';
        if (sub.status === 'approved') {
          meta.textContent = `Submission #${sub.id} · ${sub.hours}h · Awarded ${sub.frames_awarded} Frames`;
        } else {
          meta.textContent = `Submission #${sub.id} · ${sub.hours}h logged`;
        }
        body.appendChild(meta);

        if (sub.reviewer_notes) {
          const note = document.createElement('p');
          note.className = 'sim-ship-note';
          note.textContent = `Reviewer note: ${sub.reviewer_notes}`;
          body.appendChild(note);
        }
      }

      if (!sub || sub.status === 'rejected') {
        const hasTracked = Array.isArray(proj.tracked_projects) && proj.tracked_projects.length > 0;
        const shipForm = document.createElement('div');
        shipForm.className = 'sim-ship-form';

        const shipBtn = document.createElement('button');
        shipBtn.type = 'button';
        shipBtn.className = 'sim-submit-btn sim-ship-btn';
        shipBtn.textContent = sub && sub.status === 'rejected' ? 'Re-ship Project' : 'Ship Project';
        shipBtn.disabled = !hasTracked;

        const shipMsg = document.createElement('p');
        shipMsg.className = hasTracked ? 'sim-status hidden' : 'sim-status is-error';
        shipMsg.setAttribute('role', 'status');
        if (!hasTracked) {
          shipMsg.textContent = 'Connect a Hackatime or Kairos project to ship.';
        }

        shipForm.appendChild(shipBtn);
        shipForm.appendChild(shipMsg);

        shipBtn.addEventListener('click', async () => {
          if (!hasTracked) return;
          shipBtn.disabled = true;
          shipMsg.classList.add('hidden');
          try {
            const res = await fetch(`/auth/projects/${encodeURIComponent(proj.id)}/ship`, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              throw new Error(data.error || 'Could not ship project.');
            }
            await loadProjects();
          } catch (err) {
            setStatus(shipMsg, err.message || 'Could not ship project.', true);
            shipBtn.disabled = false;
          }
        });

        body.appendChild(shipForm);
      }

      if (sub) {
        const delForm = document.createElement('div');
        delForm.className = 'sim-ship-form';

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'sim-delete-ship-btn';
        delBtn.textContent = 'Delete Ship';

        const delMsg = document.createElement('p');
        delMsg.className = 'sim-status hidden';
        delMsg.setAttribute('role', 'status');

        delBtn.addEventListener('click', async () => {
          const confirmed = window.confirm(`Delete ship #${sub.id} for "${proj.name}"? This removes the submission and any awarded Frames.`);
          if (!confirmed) {
            return;
          }
          delBtn.disabled = true;
          delMsg.classList.add('hidden');
          try {
            const res = await fetch(`/auth/projects/${encodeURIComponent(proj.id)}/ship`, {
              method: 'DELETE',
              credentials: 'same-origin'
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              throw new Error(data.error || 'Could not delete ship.');
            }
            await loadProjects();
          } catch (err) {
            setStatus(delMsg, err.message || 'Could not delete ship.', true);
            delBtn.disabled = false;
          }
        });

        delForm.appendChild(delBtn);
        delForm.appendChild(delMsg);
        body.appendChild(delForm);
      }

      card.appendChild(body);
      projectsListEl.appendChild(card);
    });
  };

  const loadTrackers = async () => {
    const items = [];
    const [kairosRes, htRes] = await Promise.all([
      fetch('/auth/kairos', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null),
      fetch('/auth/hackatime', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null)
    ]);

    if (kairosRes && kairosRes.ok) {
      const kData = await kairosRes.json().catch(() => null);
      if (Array.isArray(kData?.projects)) {
        kData.projects.forEach((entry) => {
          const name = typeof entry === 'string' ? entry.trim() : (typeof entry?.name === 'string' ? entry.name.trim() : '');
          if (name) {
            items.push({ source: 'kairos', name });
          }
        });
      }
    }

    if (htRes && htRes.ok) {
      const hData = await htRes.json().catch(() => null);
      const list = Array.isArray(hData?.projects?.projects)
        ? hData.projects.projects
        : (Array.isArray(hData?.projects) ? hData.projects : []);
      list.forEach((entry) => {
        const name = typeof entry === 'string' ? entry.trim() : (typeof entry?.name === 'string' ? entry.name.trim() : '');
        if (name) {
          items.push({ source: 'hackatime', name });
        }
      });
    }

    renderTrackerCheckboxes(items);
  };

  const loadProjects = async () => {
    try {
      const res = await fetch('/auth/projects', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      cdnConfigured = Boolean(data.cdnConfigured);
      if (!cdnConfigured && bannerStatusEl && !uploadedBannerUrl) {
        setStatus(bannerStatusEl, 'Set HACKCLUB_CDN_API_KEY on Orchard to enable banner uploads.', true);
      }
      renderSavedProjects(data.projects || []);
    } catch {}
  };

  bannerFileEl.addEventListener('change', async () => {
    const file = bannerFileEl.files && bannerFileEl.files[0];
    if (!file) {
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      bannerFileEl.value = '';
      setStatus(bannerStatusEl, 'Only PNG, JPEG, GIF, and WebP images are allowed.', true);
      return;
    }
    if (file.size === 0 || file.size > MAX_BANNER_BYTES) {
      bannerFileEl.value = '';
      setStatus(bannerStatusEl, 'Image must be between 1 byte and 5 MB.', true);
      return;
    }
    isUploadingBanner = true;
    submitEl.disabled = true;
    setStatus(bannerStatusEl, 'Uploading banner to cdn.hackclub.com...');
    try {
      const res = await fetch('/auth/cdn/upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type },
        body: file
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Banner upload failed.');
      }
      uploadedBannerUrl = data.url || '';
      if (bannerPreviewEl && uploadedBannerUrl) {
        bannerPreviewEl.src = uploadedBannerUrl;
        bannerPreviewEl.classList.remove('hidden');
      }
      setStatus(bannerStatusEl, 'Banner uploaded to Hack Club CDN.');
    } catch (err) {
      uploadedBannerUrl = '';
      if (bannerPreviewEl) {
        bannerPreviewEl.removeAttribute('src');
        bannerPreviewEl.classList.add('hidden');
      }
      setStatus(bannerStatusEl, err.message || 'Banner upload failed.', true);
    } finally {
      isUploadingBanner = false;
      submitEl.disabled = false;
    }
  });

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isUploadingBanner) {
      setStatus(statusEl, 'Wait for the banner upload to finish.', true);
      return;
    }
    const name = nameEl.value.trim();
    if (!name) {
      setStatus(statusEl, 'Enter a project name.', true);
      return;
    }
    const trackedProjects = [...trackerListEl.querySelectorAll('input[type="checkbox"]:checked')].map((input) => ({
      source: input.dataset.source,
      name: input.dataset.name
    }));

    submitEl.disabled = true;
    statusEl.classList.add('hidden');
    try {
      const res = await fetch('/auth/projects', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: descEl.value.trim(),
          bannerUrl: uploadedBannerUrl || null,
          trackedProjects,
          repoUrl: repoEl.value.trim() || null,
          demoUrl: demoEl.value.trim() || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not create project.');
      }
      nameEl.value = '';
      descEl.value = '';
      repoEl.value = '';
      demoEl.value = '';
      bannerFileEl.value = '';
      uploadedBannerUrl = '';
      if (bannerPreviewEl) {
        bannerPreviewEl.removeAttribute('src');
        bannerPreviewEl.classList.add('hidden');
      }
      if (bannerStatusEl) {
        bannerStatusEl.textContent = '';
        bannerStatusEl.classList.add('hidden');
      }
      trackerListEl.querySelectorAll('input[type="checkbox"]').forEach((input) => {
        input.checked = false;
      });
      setStatus(statusEl, `Created project "${data.project.name}".`);
      await loadProjects();
    } catch (err) {
      setStatus(statusEl, err.message || 'Could not create project.', true);
    } finally {
      submitEl.disabled = false;
    }
  });

  let projectStream = null;
  let projectRefreshTimer = null;

  const scheduleProjectReload = () => {
    if (projectRefreshTimer) {
      clearTimeout(projectRefreshTimer);
    }
    projectRefreshTimer = setTimeout(() => {
      projectRefreshTimer = null;
      loadProjects();
    }, 150);
  };

  const connectProjectStream = () => {
    if (projectStream || typeof window.EventSource !== 'function') {
      return;
    }
    projectStream = new EventSource('/auth/shop/stream', { withCredentials: true });
    projectStream.addEventListener('shop_sync', (event) => {
      try {
        const payload = JSON.parse(event.data || '{}');
        if (payload.type === 'account') {
          scheduleProjectReload();
        }
      } catch {}
    });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      loadProjects();
    }
  });

  loadTrackers();
  loadProjects();
  connectProjectStream();
})();
