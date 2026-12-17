(() => {
  'use strict';

  const I18N = window.TO_I18N;
  const t = (key, vars) => I18N.t(key, vars);

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Replace innerHTML only when the markup actually changed. Every scrape
  // (each Threads DOM mutation / SPA navigation) used to rebuild the list,
  // folders and ribbon, which drops hover state and causes visible flashing.
  function setHtml(el, html) {
    if (el.__toHtml === html) return false;
    el.__toHtml = html;
    el.innerHTML = html;
    return true;
  }

  // Minimal keyed reconciler. blocks: [{ key, html }], each html = one root element.
  // Unchanged blocks keep their DOM node; changed ones are swapped individually.
  function patchKeyedChildren(container, blocks) {
    container.__toHtml = null; // invalidate setHtml cache for this container
    const existing = new Map();
    for (const el of Array.from(container.children)) {
      const k = el.dataset?.toKey;
      if (k && !existing.has(k)) existing.set(k, el);
      else el.remove();
    }

    const build = (key, html) => {
      const tpl = document.createElement('template');
      tpl.innerHTML = html.trim();
      const el = tpl.content.firstElementChild;
      if (el) {
        el.dataset.toKey = key;
        el.__toHtml = html;
      }
      return el;
    };

    let cursor = container.firstElementChild;
    for (const { key, html } of blocks) {
      let el = existing.get(key);
      if (el) {
        existing.delete(key);
        if (el.__toHtml !== html) {
          // Content changed (selected / read / like count…): swap in place.
          const fresh = build(key, html);
          if (!fresh) continue;
          el.replaceWith(fresh);
          if (cursor === el) cursor = fresh;
          el = fresh;
        }
      } else {
        el = build(key, html);
        if (!el) continue;
      }
      if (el === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        container.insertBefore(el, cursor);
      }
    }
    // Nodes no longer in the list (deleted / filtered out).
    for (const el of existing.values()) el.remove();
  }

  function linkifyText(text) {
    const escaped = escapeHtml(text);
    return escaped.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
    );
  }

  function mediaCanvas(src, alt, className = '') {
    const label = alt ? `role="img" aria-label="${escapeHtml(alt)}"` : 'aria-hidden="true"';
    return `<canvas class="to-media-image ${className}" data-media-source="${escapeHtml(src)}" ${label} hidden></canvas>`;
  }

  // Keep pixels only for the duration of a render, even if Threads removed the img.
  function paintedMedia(container) {
    return container.querySelectorAll('canvas[data-media-source]:not([hidden])');
  }

  // Images Threads still shows, plus ones it has since unmounted from the feed.
  function loadedImages() {
    return [...(window.TO_PARSER?.getLoadedImages?.() || []), ...document.images];
  }

  function paintMediaCanvases(container, images = loadedImages(), previews = []) {
    const pending = container?.querySelectorAll('canvas[data-media-source][hidden]');
    if (!pending?.length) return;
    // Copy decoded pixels. Setting a second image's src can issue a fresh request.
    const loaded = new Map();
    for (const preview of previews) loaded.set(preview.dataset.mediaSource, preview);
    for (const image of images) {
      if (!image.complete || !image.naturalWidth || !image.currentSrc) continue;
      loaded.set(image.currentSrc, image);
      if (image.src) loaded.set(image.src, image);
    }
    for (const canvas of pending) {
      const image = loaded.get(canvas.dataset.mediaSource);
      if (!image) continue;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const limit = canvas.classList.contains('to-lightbox-img') ? 1600 : 720;
      const width = image.naturalWidth ?? image.width;
      const height = image.naturalHeight ?? image.height;
      const scale = Math.min(1, limit / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.hidden = false;
    }
  }

  function formatVideoTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = String(total % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  // sessionStorage key: id of the post we opened from the feed (see markOpenedFromFeed()).
  const OPENED_FROM_FEED_KEY = 'to-opened-from-feed';

  const ICONS = {
    hamburger: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 3.5h12v1.2H2V3.5zm0 4h12v1.2H2V7.5zm0 4h12v1.2H2v-1.2z"/></svg>`,
    search: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="7" r="4.8"/><path d="M10.8 10.8L14 14"/></svg>`,
    mailRail: `<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M2.5 5A1.5 1.5 0 0 1 4 3.5h12A1.5 1.5 0 0 1 17.5 5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 15V5zm1.5.2v.4l6 4.1 6-4.1v-.4H4zm12 2.2l-5.6 3.8a.7.7 0 0 1-.8 0L4 7.4V15h12V7.4z"/></svg>`,
    calendarRail: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#4da3ff" stroke-width="1.4"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M3 8h14M6.5 2.5v3M13.5 2.5v3"/><circle cx="7" cy="11.5" r="0.9" fill="#4da3ff"/><circle cx="10" cy="11.5" r="0.9" fill="#4da3ff"/><circle cx="13" cy="11.5" r="0.9" fill="#4da3ff"/></svg>`,
    copilot: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="cp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#33c5ff"/><stop offset="50%" stop-color="#6b69ff"/><stop offset="100%" stop-color="#f25092"/></linearGradient><linearGradient id="cp2" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#22c55e"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#facc15"/></linearGradient></defs><path d="M6.5 8.2C7.4 5.6 9.5 4.5 12 4.5s4.6 1.1 5.5 3.7l1.8 5.2c.6 1.7-.4 3.6-2.1 4.1l-3.1.9c-1.4.4-2.8.4-4.2 0l-3.1-.9c-1.7-.5-2.7-2.4-2.1-4.1l1.8-5.2z" fill="url(#cp1)"/><path d="M8.5 10.5c0-1.9 1.6-3.5 3.5-3.5s3.5 1.6 3.5 3.5v2.2c0 1.4-1.1 2.5-2.5 2.5h-2c-1.4 0-2.5-1.1-2.5-2.5v-2.2z" fill="#182032"/><rect x="9.6" y="10.2" width="1.5" height="3.2" rx="0.75" fill="url(#cp2)"/><rect x="12.9" y="10.2" width="1.5" height="3.2" rx="0.75" fill="url(#cp2)"/></svg>`,
    peopleRail: `<svg width="20" height="20" viewBox="0 0 20 20" fill="#4da3ff"><circle cx="8" cy="7" r="2.7"/><path d="M3.2 15.2c0-2.4 2.1-4 4.8-4s4.8 1.6 4.8 4v.8H3.2v-.8z"/><circle cx="14.2" cy="8.2" r="2" opacity="0.75"/><path d="M13.6 11.4c1.9.2 3.4 1.4 3.4 3.4v1.2h-3.1v-1.2c0-1.3-.4-2.5-1.2-3.4h.9z" opacity="0.75"/></svg>`,
    todoRail: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3.5 10.5l4.2 4.2 8.8-9.2" stroke="#36a3ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    notesRail: `<svg width="19" height="19" viewBox="0 0 20 20" fill="#4da3ff"><rect x="4" y="3" width="12" height="14" rx="2" opacity="0.88"/><path d="M7 7h6M7 10.5h6M7 14h4" stroke="#101824" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    cloudRail: `<svg width="20" height="20" viewBox="0 0 20 20" fill="#37a6f8"><path d="M6.4 15.2h8.2a3.1 3.1 0 0 0 .6-6.1 4.4 4.4 0 0 0-8.4-1.2A3.6 3.6 0 0 0 6.4 15.2z"/></svg>`,
    appsRail: `<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><rect x="2" y="2" width="3.5" height="3.5" rx="0.8"/><rect x="7.2" y="2" width="3.5" height="3.5" rx="0.8"/><rect x="12.5" y="2" width="3.5" height="3.5" rx="0.8"/><rect x="2" y="7.2" width="3.5" height="3.5" rx="0.8"/><rect x="7.2" y="7.2" width="3.5" height="3.5" rx="0.8"/><rect x="12.5" y="7.2" width="3.5" height="3.5" rx="0.8"/><rect x="2" y="12.5" width="3.5" height="3.5" rx="0.8"/><rect x="7.2" y="12.5" width="3.5" height="3.5" rx="0.8"/><rect x="12.5" y="12.5" width="3.5" height="3.5" rx="0.8"/></svg>`,
    compose: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M11.8 2.2l2 2-7.4 7.4-2.6.6.6-2.6 7.4-7.4z"/><path d="M2.5 13.5h11" stroke-linecap="round"/></svg>`,
    caretDown: `<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 4.2L6 7.8l3.5-3.6"/></svg>`,
    caretRight: `<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4.2 2.5L7.8 6l-3.6 3.5"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.8 4.2h10.4M6 4.2V2.8h4v1.4M4.3 4.2l.6 9h6.2l.6-9M6.8 6.8v4.2M9.2 6.8v4.2"/></svg>`,
    archive: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#6ccb5f" stroke-width="1.3"><rect x="2" y="3" width="12" height="3" rx="0.8"/><path d="M3.2 6v7.2h9.6V6M6.4 9h3.2"/></svg>`,
    sweep: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M12.5 2.5l-5 5M4 9.5l2.5-2.5 3 3L7 12.5 4 9.5zM2.5 13.5h7"/></svg>`,
    reply: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#a68bf5" stroke-width="1.4"><path d="M6.5 4L2.5 7.5 6.5 11M3 7.5h6.5a4 4 0 0 1 4 4v1"/></svg>`,
    forward: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#4da3ff" stroke-width="1.4"><path d="M9.5 4l4 3.5-4 3.5M13 7.5H6.5a4 4 0 0 0-4 4v1"/></svg>`,
    bolt: `<svg width="15" height="15" viewBox="0 0 16 16" fill="#f7c948"><path d="M9.2 1.5L3.8 8.8h3.8L6.8 14.5l5.4-7.3H8.4l.8-5.7z"/></svg>`,
    markRead: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3.5" width="12" height="9" rx="1.2"/><path d="M2.5 4.2l5.5 4 5.5-4"/></svg>`,
    flag: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#e56b6f" stroke-width="1.35"><path d="M3.5 2.5v11M3.5 3h8.5l-1.8 2.8 1.8 2.8H3.5"/></svg>`,
    flagFilled: `<svg width="14" height="14" viewBox="0 0 16 16" fill="#e56b6f"><path d="M3.5 2.5v11M3.5 3h8.5l-1.8 2.8 1.8 2.8H3.5"/></svg>`,
    inbox: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 9h3.4l1.2 1.8h2.8L10.6 9H14"/></svg>`,
    sent: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.2 3l11.6 5-11.6 5 2.2-5-2.2-5zM4.4 8h4.5"/></svg>`,
    draft: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M11.2 2.6l2.2 2.2-6.8 6.8-2.8.6.6-2.8 6.8-6.8z"/><path d="M2.5 13.5h11"/></svg>`,
    folder: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3.2l1.4 1.5h5A1.2 1.2 0 0 1 14 5.7v6.6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.3V4.2z"/></svg>`,
    folderPink: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#d45b9d" stroke-width="1.35"><path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3.2l1.4 1.5h5A1.2 1.2 0 0 1 14 5.7v6.6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.3V4.2z"/></svg>`,
    star: `<svg width="14" height="14" viewBox="0 0 16 16" fill="#c8c8c8"><path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6L8 1.6z"/></svg>`,
    clip: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M11.8 4.8L6.2 10.4a1.8 1.8 0 0 1-2.5-2.5l6.2-6.2a3 3 0 0 1 4.2 4.2l-6.4 6.4a4.2 4.2 0 0 1-5.9-5.9l5.5-5.5"/></svg>`,
    smile: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><circle cx="6" cy="6.6" r="0.7" fill="currentColor"/><circle cx="10" cy="6.6" r="0.7" fill="currentColor"/><path d="M5.4 9.7c.7 1.1 1.6 1.6 2.6 1.6s1.9-.5 2.6-1.6" stroke-linecap="round"/></svg>`,
    info: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"><circle cx="8" cy="8" r="6.2"/><path d="M8 7.2v3.6M8 5v.4" stroke-linecap="round"/></svg>`,
    summary: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M5 6h6M5 8.5h6M5 11h3.8"/></svg>`,
    filter: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke-linecap="round"/></svg>`,
    sort: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 3v10M5 13l-2.2-2.2M5 13l2.2-2.2M11 13V3M11 3L8.8 5.2M11 3l2.2 2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    refresh: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.8v2.7h-2.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    external: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M9.5 2.5h4v4M13.5 2.5L7 9M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" stroke-linecap="round"/></svg>`,
    close: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round"/></svg>`,
    play: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.2 2.8l9.2 5.2-9.2 5.2V2.8z"/></svg>`,
    pause: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="2.8" width="3.2" height="10.4" rx="0.8"/><rect x="9.3" y="2.8" width="3.2" height="10.4" rx="0.8"/></svg>`,
    volumeOn: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6h2.8l3.4-2.8v9.6L5.3 10H2.5V6z" fill="currentColor" stroke="none"/><path d="M11 5.6a3.5 3.5 0 0 1 0 4.8M12.8 3.8a6 6 0 0 1 0 8.4"/></svg>`,
    volumeOff: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6h2.8l3.4-2.8v9.6L5.3 10H2.5V6z" fill="currentColor" stroke="none"/><path d="M11 6l3.4 4M14.4 6L11 10"/></svg>`,
    fullscreen: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>`
  };

  // ---- Gmail theme icons (Material-style, 20px) ----
  const GM = {
    logo: `<svg width="34" height="26" viewBox="0 0 34 26"><path d="M2 6v16a2 2 0 0 0 2 2h5V11z" fill="#4285f4"/><path d="M25 24h5a2 2 0 0 0 2-2V6l-7 5z" fill="#34a853"/><path d="M25 4v7l7-5V5a3.2 3.2 0 0 0-5.1-2.6z" fill="#fbbc04"/><path d="M9 11V4l8 6 8-6v7l-8 6z" fill="#ea4335"/><path d="M2 5v1l7 5V4L7.1 2.4A3.2 3.2 0 0 0 2 5z" fill="#c5221f"/></svg>`,
    help: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/></svg>`,
    gear: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
    sparkle: `<svg width="22" height="22" viewBox="0 0 24 24"><defs><linearGradient id="to-gm-spk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4285f4"/><stop offset=".6" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs><path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10z" fill="url(#to-gm-spk)"/></svg>`,
    apps: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg>`,
    tune: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h10M17 6h4M3 12h4M11 12h10M3 18h12M19 18h2"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>`,
    pencil: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`,
    checkbox: `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="2" width="14" height="14" rx="2"/></svg>`,
    star: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`,
    starOn: `<svg width="18" height="18" viewBox="0 0 24 24" fill="#f4b400" stroke="#f4b400" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`,
    important: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 6h11l5 6-5 6H4l4-6z"/></svg>`,
    refresh: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.6"/><path d="M20 3v5.6h-5.6"/></svg>`,
    moreVert: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`,
    chevLeft: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 6l-6 6 6 6"/></svg>`,
    chevRight: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6l6 6-6 6"/></svg>`,
    inbox: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h5l1.5 2.5h5L16 14h5"/></svg>`,
    clock: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    send: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 4l17 8-17 8 3-8z"/><path d="M7 12h14"/></svg>`,
    draft: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/></svg>`,
    trash: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
    tag: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/></svg>`,
    people: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 13.6c2.6.2 4.5 2 4.5 4.9"/></svg>`,
    info: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".7" fill="currentColor"/></svg>`,
    caretDown: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 10l5 5 5-5"/></svg>`,
    plus: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>`,
    labelDot: (color) => `<svg width="20" height="20" viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h11.2l5.3 7-5.3 7H4.5A1.5 1.5 0 0 1 3 17.5z" fill="${color}"/></svg>`,
    railCalendar: `<svg width="20" height="20" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2.5" fill="#1a73e8"/><rect x="5" y="8.5" width="14" height="10.5" rx="1" fill="#fff"/><text x="12" y="17.3" font-size="8" font-family="Arial" font-weight="700" text-anchor="middle" fill="#1a73e8">31</text></svg>`,
    railKeep: `<svg width="20" height="20" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z" fill="#fbbc04"/><path d="M15 3v4h4z" fill="#f29900"/><circle cx="12.5" cy="12" r="2.6" fill="#fff"/><rect x="11.4" y="14.6" width="2.2" height="2.2" fill="#fff"/></svg>`,
    railTasks: `<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#1a73e8"/><path d="M8 12.2l2.6 2.6L16 9.4" fill="none" stroke="#fff" stroke-width="2.2"/></svg>`,
    railContacts: `<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="#1a73e8"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" fill="#4285f4"/></svg>`
  };

  // ---- GitHub theme icons (Octicons-style, 16px) ----
  const ghIcon = (d, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor">${d}</svg>`;
  const ghStroke = (d, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const GH = {
    mark: ghIcon('<path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/>', 32),
    pr: ghIcon('<path d="M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z"/>'),
    prClosed: ghIcon('<path d="M3.25 1A2.25 2.25 0 0 1 4 5.372v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.251 2.251 0 0 1 3.25 1Zm9.5 5.5a.75.75 0 0 1 .75.75v3.378a2.251 2.251 0 1 1-1.5 0V7.25a.75.75 0 0 1 .75-.75Zm-2.03-5.273a.75.75 0 0 1 1.06 0l.97.97.97-.97a.748.748 0 0 1 1.265.332.75.75 0 0 1-.205.729l-.97.97.97.97a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-.97-.97-.97.97a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l.97-.97-.97-.97a.75.75 0 0 1 0-1.06ZM2.5 3.25a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0ZM3.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm9.5 0a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"/>'),
    comment: ghIcon('<path d="M1 2.75C1 1.784 1.784 1 2.75 1h10.5c.966 0 1.75.784 1.75 1.75v7.5A1.75 1.75 0 0 1 13.25 12H9.06l-2.573 2.573A1.458 1.458 0 0 1 4 13.543V12H2.75A1.75 1.75 0 0 1 1 10.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h4.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/>'),
    issue: ghIcon('<path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z"/>'),
    code: ghIcon('<path d="m11.28 3.22 4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734L13.94 8l-3.72-3.72a.749.749 0 0 1 .326-1.275.749.749 0 0 1 .734.215Zm-6.56 0a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L2.06 8l3.72 3.72a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L.47 8.53a.75.75 0 0 1 0-1.06Z"/>'),
    check: ghIcon('<path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/>'),
    play: ghStroke('<circle cx="8" cy="8" r="6.25"/><path d="M6.6 5.6v4.8L10.4 8z" fill="currentColor" stroke="none"/>'),
    table: ghStroke('<rect x="1.75" y="2.25" width="12.5" height="11.5" rx="1.5"/><path d="M1.75 6h12.5M6 6v7.75"/>'),
    book: ghStroke('<path d="M2 2.75h4.25A1.75 1.75 0 0 1 8 4.5v9a1.5 1.5 0 0 0-1.5-1.5H2zM14 2.75H9.75A1.75 1.75 0 0 0 8 4.5v9A1.5 1.5 0 0 1 9.5 12H14z"/>'),
    shield: ghStroke('<path d="M8 1.5 2.5 3.4v4.1c0 3.3 2.4 5.9 5.5 7 3.1-1.1 5.5-3.7 5.5-7V3.4z"/>'),
    graph: ghStroke('<path d="M1.75 1.75v12.5h12.5M4.5 10.5l3-3 2 2 4-4.5"/>'),
    gear: ghStroke('<circle cx="8" cy="8" r="2"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>'),
    bars: ghStroke('<path d="M2 4h12M2 8h12M2 12h12"/>'),
    search: ghStroke('<circle cx="7" cy="7" r="4.75"/><path d="m10.5 10.5 3.75 3.75"/>'),
    plus: ghStroke('<path d="M8 2.5v11M2.5 8h11"/>'),
    caret: ghIcon('<path d="m4.427 7.427 3.396 3.396a.25.25 0 0 0 .354 0l3.396-3.396A.25.25 0 0 0 11.396 7H4.604a.25.25 0 0 0-.177.427Z"/>'),
    inbox: ghStroke('<path d="M1.75 9.5h3.5l1 1.75h3.5l1-1.75h3.5M3.2 2.75h9.6l1.45 6.75v3.75a1 1 0 0 1-1 1H2.75a1 1 0 0 1-1-1V9.5z"/>'),
    bell: ghStroke('<path d="M4 6.5a4 4 0 0 1 8 0c0 3 1.5 4.5 1.5 4.5h-11S4 9.5 4 6.5zM6.5 13.25a1.6 1.6 0 0 0 3 0"/>'),
    mention: ghStroke('<circle cx="8" cy="8" r="2.5"/><path d="M10.5 8v1a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.4 4.8"/>'),
    person: ghStroke('<circle cx="8" cy="5" r="2.75"/><path d="M2.5 14c.3-2.9 2.6-4.5 5.5-4.5s5.2 1.6 5.5 4.5"/>'),
    eye: ghStroke('<path d="M1.25 8S3.75 3 8 3s6.75 5 6.75 5S12.25 13 8 13 1.25 8 1.25 8z"/><circle cx="8" cy="8" r="2"/>'),
    star: ghStroke('<path d="m8 1.75 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.5l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>'),
    trash: ghStroke('<path d="M2.75 4.25h10.5M6.25 4.25V2.5h3.5v1.75M4 4.25l.75 9.25h6.5L12 4.25"/>'),
    discussion: ghStroke('<path d="M1.75 2.25h8.5v6h-4.5l-2.5 2v-2h-1.5zM12.25 5.75h2v6h-1.5v2l-2.5-2h-3.5v-1.5"/>'),
    lightbulb: ghStroke('<path d="M5.5 11.25c0-1.75-2.25-2.75-2.25-5.25a4.75 4.75 0 0 1 9.5 0c0 2.5-2.25 3.5-2.25 5.25zM6 13.75h4"/>'),
    commit: ghStroke('<circle cx="8" cy="8" r="2.5"/><path d="M1 8h4.5M10.5 8H15"/>'),
    checklist: ghStroke('<path d="M2 3.5l1.25 1.25L5.5 2.5M2 8.5l1.25 1.25L5.5 7.5M8 4h6M8 9h6M8 13.5h6"/>'),
    diff: ghStroke('<path d="M3.75 1.75h6l2.5 2.5v10h-8.5zM8 5.5v4M6 7.5h4M6 11.5h4"/>'),
    dot: ghIcon('<circle cx="8" cy="8" r="4"/>'),
    merged: ghIcon('<path d="M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/>'),
    copilot: ghStroke('<path d="M3.5 6.5c0-2.2 1.6-3.75 4.5-3.75s4.5 1.55 4.5 3.75v1.25c1 .25 1.75 1 1.75 2v1.5c0 1-2.5 2.75-6.25 2.75S1.75 12.25 1.75 11.25v-1.5c0-1 .75-1.75 1.75-2z"/><path d="M6.25 8.5v1.5M9.75 8.5v1.5"/>')
  };

  // Label colours GitHub uses for its default labels (text, background).
  const GH_LABELS = [
    ['#7ee787', 'rgba(46,160,67,0.18)'],
    ['#79c0ff', 'rgba(56,139,253,0.18)'],
    ['#d2a8ff', 'rgba(163,113,247,0.18)'],
    ['#ffa198', 'rgba(248,81,73,0.18)'],
    ['#e3b341', 'rgba(187,128,9,0.2)'],
    ['#ff9bce', 'rgba(219,97,162,0.18)']
  ];

  // Stable small hash, so a post keeps its PR number, branch and labels across renders.
  function hashString(str) {
    let h = 2166136261;
    for (const ch of String(str || '')) {
      h ^= ch.codePointAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // "3 hours ago" style, as GitHub shows it (GitHub's own UI is English only).
  function ghRelativeTime(ts) {
    if (!ts) return 'recently';
    const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'} ago`;
    if (sec < 60) return 'now';
    if (sec < 3600) return unit(Math.floor(sec / 60), 'minute');
    if (sec < 86400) return unit(Math.floor(sec / 3600), 'hour');
    if (sec < 86400 * 30) {
      const d = Math.floor(sec / 86400);
      return d === 1 ? 'yesterday' : unit(d, 'day');
    }
    return `on ${new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }

  class OutlookUI {
    constructor(settings) {
      this.settings = { ...settings };
      this.root = null;
      this.toastTimer = null;

      this.feedPosts = new Map();
      this.feedOrder = [];
      this.repliesByPostId = new Map();

      // Right-sidebar data from Threads, shown in their own folders.
      this.sidebarTrending = [];
      this.sidebarSuggested = [];
      this.selectedSideId = null;
      // When a trending topic is opened: show only posts loaded after that point.
      this.topicFilter = null; // { label, knownIds: Set }

      this.selectedPostId = null;
      this.bossSelectedId = 'boss-2';
      this.bossMode = false;
      this.inMessagesView = false;
      this.rawMessagesMode = false;
      this.dmConversations = [];
      try {
        const cachedDm = sessionStorage.getItem('to-dm-convs-cache');
        if (cachedDm) {
          const parsed = JSON.parse(cachedDm);
          if (Array.isArray(parsed)) this.dmConversations = parsed;
        }
      } catch (_) {}
      this.dmActiveConvId = '';
      this.dmActiveTitle = '';
      this.dmMessages = [];
      this.dmHasComposer = false;
      this.dmDraft = '';
      this.dmPendingFiles = [];
      this.folderCollapsed = false;
      this.activeFolder = 'inbox';
      this.activeRail = 'mail';
      this.filterMode = 'all';
      this.sortMode = 'default';
      this.searchQuery = '';
      this.authorFilter = '';

      this.readIds = new Set();
      this.flaggedIds = new Set();
      this.deletedIds = new Set();
      this.revealedMediaIds = new Set();
      this.summaryOpenIds = new Set();
      this.expandedRepliesIds = new Set();
      this.loadingMore = false;
      this.loadingRepliesId = null;
      this.navigatedDetailFromFeed = false;

      this.lightbox = null;
      this.helpOpen = false;
      this.dropdown = null;
      this.activeLiveVideo = null;

      this._lastScrollTrigger = 0;
      this._autoLoadMisses = 0;
      this._lastReadingFp = '';
      this._lastListFp = '';
      // Reading pane is rendered in two layers (main card / replies slot) so
      // streamed-in replies only patch the slot instead of rewriting the pane.
      this._lastMainFp = '';
      this._lastRepliesFp = '';
      // Auto-load of the native "顯示更多回覆" button, keyed by post id.
      this._autoMorePostId = null;
      this._autoMoreAttempts = 0;
      // Bounded retry state for threads that opened but scraped zero replies.
      this._emptyReplyRetries = null;
      this._boundKeydown = this.handleKeydown.bind(this);
      this._boundDocClick = this.handleDocClick.bind(this);
      this._boundImageLoad = ({ target }) => {
        if (target instanceof HTMLImageElement) paintMediaCanvases(this.root, [target]);
      };
    }

    // Invalidate the two-layer fingerprints (called when leaving the mail view
    // so the next mail re-renders from scratch instead of patching a stale slot).
    _invalidateReadingLayers() {
      this._lastMainFp = '';
      this._lastRepliesFp = '';
    }

    mount() {
      if (this.root && document.contains(this.root)) return;
      const root = document.createElement('div');
      root.id = 'to-outlook-root';
      root.innerHTML = this.buildSkeletonHtml();
      document.body.appendChild(root);
      this.root = root;

      this.bindStaticEvents();
      document.addEventListener('keydown', this._boundKeydown, true);
      document.addEventListener('click', this._boundDocClick, true);
      document.addEventListener('load', this._boundImageLoad, true);
      this.renderAll();
    }

    unmount() {
      this.stopActiveLiveVideo();
      document.removeEventListener('keydown', this._boundKeydown, true);
      document.removeEventListener('click', this._boundDocClick, true);
      document.removeEventListener('load', this._boundImageLoad, true);
      if (this.root) {
        this.root.remove();
        this.root = null;
      }
    }

    updateSettings(nextSettings) {
      this.settings = { ...this.settings, ...nextSettings };
      if (this.root) {
        this.renderAll();
      }
    }

    buildSkeletonHtml() {
      return `
        <header class="to-menubar">
          <div class="to-menubar-left">
            <button class="to-hamburger-btn" data-action="toggle-folders" title="${t('展開/摺疊資料夾窗格')}">${ICONS.hamburger}</button>
            <div class="to-gm-brand to-gm-only">${GM.logo}<span>Gmail</span></div>
            <div class="to-gh-brand to-gh-only">
              <button class="to-gh-logo" data-action="menu-home" title="Dashboard">${GH.mark}</button>
              <span class="to-gh-crumb" id="to-gh-crumb"></span>
            </div>
            <button class="to-menu-tab to-ol-only" data-action="menu-file" data-has-dropdown="1">${t('檔案')}</button>
            <button class="to-menu-tab active to-ol-only" data-action="menu-home">${t('首頁')}</button>
            <button class="to-menu-tab to-ol-only" data-action="menu-view" data-has-dropdown="1">${t('檢視')}</button>
            <button class="to-menu-tab to-ol-only" data-action="menu-help">${t('說明')}</button>
          </div>
          <div class="to-menubar-center">
            <div class="to-search-wrap">
              ${ICONS.search}
              <input class="to-search-input" type="text" placeholder="${t('搜尋郵件、寄件者或主題...')}" />
              <button class="to-search-clear" data-action="clear-search" title="${t('清除搜尋')}">✕</button>
              <button class="to-gm-search-tune to-gm-only" data-action="list-filter" data-has-dropdown="1" title="${t('顯示搜尋選項')}">${GM.tune}</button>
            </div>
          </div>
          <div class="to-menubar-right">
            <span class="to-subtle-status to-ol-only" id="to-status-badge">${t('已連線')}</span>
            <div class="to-gm-topicons to-gm-only">
              <button class="to-gm-iconbtn" data-action="menu-help" title="${t('支援')}">${GM.help}</button>
              <button class="to-gm-iconbtn" data-action="menu-view" data-has-dropdown="1" title="${t('設定')}">${GM.gear}</button>
              <button class="to-gm-iconbtn" data-action="boss-toggle" title="${t('詢問 Gemini (Esc)')}">${GM.sparkle}</button>
              <button class="to-gm-iconbtn" data-action="menu-file" data-has-dropdown="1" title="${t('Google 應用程式')}">${GM.apps}</button>
              <button class="to-gm-avatar" id="to-gm-avatar" data-action="rail-switch" data-rail="apps" data-has-dropdown="1" title="${t('Google 帳戶')}">W</button>
            </div>
            <div class="to-gh-topicons to-gh-only">
              <button class="to-gh-topbtn to-gh-copilot" data-action="boss-toggle" title="Chat with Copilot (Esc)">${GH.copilot}${GH.caret}</button>
              <span class="to-gh-divider"></span>
              <button class="to-gh-topbtn" data-action="new-mail" title="Create new…">${GH.plus}${GH.caret}</button>
              <button class="to-gh-topbtn square" data-action="select-folder" data-folder="hot" title="Your issues">${GH.issue}</button>
              <button class="to-gh-topbtn square" data-action="select-folder" data-folder="inbox" title="Your pull requests">${GH.pr}</button>
              <button class="to-gh-topbtn square to-gh-notify" data-action="menu-help" title="You have unread notifications">${GH.inbox}</button>
              <button class="to-gh-avatar" id="to-gh-avatar" data-action="rail-switch" data-rail="apps" data-has-dropdown="1" title="Open user navigation menu"></button>
            </div>
          </div>
        </header>

        <div class="to-shell">
          <nav class="to-app-rail" id="to-app-rail"></nav>
          <div class="to-main-area">
            <div class="to-ribbon-row" id="to-ribbon-row"></div>
            <div class="to-panes">
              <div class="to-left-dock">
                <aside class="to-folder-pane" id="to-folder-pane"></aside>
                <section class="to-list-pane" id="to-list-pane">
                  <div class="to-list-header" id="to-list-header"></div>
                  <div class="to-list-scroll" id="to-list-scroll"></div>
                </section>
              </div>
              <main class="to-reading-pane empty-wallpaper" id="to-reading-pane"></main>
            </div>
          </div>
        </div>

        <div id="to-modal-slot"></div>
        <div id="to-dropdown-slot"></div>
        <div class="to-toast" id="to-toast"></div>
        <div class="to-dm-bar" id="to-dm-bar">
          <button type="button" class="to-dm-bar-btn primary" data-action="exit-messages">${t('← 返回信箱偽裝')}</button>
          <button type="button" class="to-dm-bar-btn" data-action="boss-toggle" title="${t('切換工作郵件畫面 (Esc)')}">${t('老闆鍵 (Esc)')}</button>
        </div>
      `;
    }

    bindStaticEvents() {
      const searchInput = this.root.querySelector('.to-search-input');
      const clearBtn = this.root.querySelector('.to-search-clear');

      clearBtn.style.display = 'none';
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim();
        clearBtn.style.display = this.searchQuery ? 'inline-block' : 'none';
        this.renderMailList();
      });

      const listScroll = this.root.querySelector('#to-list-scroll');
      listScroll.addEventListener('scroll', () => {
        // A user scroll gets another round of retries after the feed stopped growing.
        this._autoLoadMisses = 0;
        this.checkAutoLoad();
      });

      this.root.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;
        const action = target.dataset.action;
        this.handleAction(action, target, e);
      });
    }

    handleDocClick(e) {
      if (this.dropdown && !e.target.closest('#to-dropdown-slot') && !e.target.closest('[data-has-dropdown]')) {
        this.dropdown = null;
        this.renderDropdown();
      }
    }

    handleKeydown(e) {
      if (!this.root) return;
      const activeEl = document.activeElement;
      // Only our own contenteditable counts: Threads' detail page focuses its
      // (hidden) reply box, which would otherwise swallow every shortcut.
      const inInput = ['INPUT', 'TEXTAREA'].includes(activeEl?.tagName) ||
        Boolean(activeEl?.isContentEditable && this.root.contains(activeEl));

      if (e.key === 'Escape') {
        if (document.fullscreenElement) return;
        e.preventDefault();
        e.stopPropagation();
        if (this.lightbox) {
          this.lightbox = null;
          this.renderModal();
          return;
        }
        if (this.helpOpen) {
          this.helpOpen = false;
          this.renderModal();
          return;
        }
        if (this.dropdown) {
          this.dropdown = null;
          this.renderDropdown();
          return;
        }
        this.toggleBossMode();
        return;
      }

      if (this.rawMessagesMode && !this.bossMode) return;

      if (this.lightbox) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.stepLightbox(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.stepLightbox(-1);
        }
        return;
      }

      if (inInput) return;

      // GitHub: "/" jumps to the search box, as on github.com.
      if (e.key === '/' && this.isGitHub() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        this.root.querySelector('.to-search-input')?.focus();
        return;
      }

      // Mail shortcuts act on feed posts; the DM folder has none of its own.
      if (this.isMessagesFolder()) return;

      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        this.stepSelection(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        this.stepSelection(-1);
      } else if ((e.key === 'o' || e.key === 'Enter') && this.canOpenRepliesFromKey(e)) {
        e.preventDefault();
        this.toggleReplies(this.selectedPostId);
      } else if (e.key === ' ' && !this.bossMode && this.selectedPostId) {
        const post = this.getSelectedPost();
        const replies = post ? (this.repliesByPostId.get(post.id) || []) : [];
        const hasAnyVisual = post && (
          post.hasMedia ||
          (post.linkCards || []).some((c) => Boolean(c.thumb)) ||
          replies.some((r) => r.hasMedia || (r.linkCards || []).some((c) => Boolean(c.thumb)))
        );
        if (hasAnyVisual) {
          e.preventDefault();
          this.toggleRevealMedia(post.id);
        }
      }
    }

    // o / Enter open the reply thread, as in Gmail. Enter is left alone on a
    // focused button or link in our UI, so it still activates that control.
    canOpenRepliesFromKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return false;
      if (this.bossMode || this.activeRail !== 'mail' || !this.selectedPostId) return false;
      if (!this.feedPosts.has(this.selectedPostId)) return false;
      // Only focus inside our UI counts: Threads' own detail page focuses its
      // (hidden) reply box, which the reader can't see or type into.
      const active = document.activeElement;
      if (!active || !this.root.contains(active)) return true;
      if (active.isContentEditable) return false;
      if (e.key === 'Enter' && active.closest('button, a[href], [role="button"], select, summary')) return false;
      return true;
    }

    ingestScrapedData(scraped) {
      if (!scraped) return;
      if (scraped.mode === 'detail-loading') return;

      let listChanged = scraped.mode !== this.lastScrapedMode;
      let readingChanged = false;
      this.lastScrapedMode = scraped.mode;

      if (scraped.mode === 'messages') {
        const incomingConvs = scraped.conversations || [];
        // Keep previously discovered conversations if Threads collapses the sidebar
        // into a single-column thread view.
        const mergedConvs = incomingConvs.length > 0 || !this.dmConversations.length
          ? (incomingConvs.length < this.dmConversations.length && incomingConvs.length <= 1
              ? this.dmConversations.map((c) => {
                  const hit = incomingConvs.find((n) => n.id === c.id || n.name === c.name);
                  return hit ? { ...c, ...hit } : { ...c, active: false };
                })
              : incomingConvs)
          : this.dmConversations;
        const prevConvsSig = JSON.stringify(this.dmConversations);
        const nextConvsSig = JSON.stringify(mergedConvs);
        if (prevConvsSig !== nextConvsSig) {
          this.dmConversations = mergedConvs;
          try {
            sessionStorage.setItem('to-dm-convs-cache', JSON.stringify(mergedConvs));
          } catch (_) {}
          listChanged = true;
        }
        const prevMsgsSig = JSON.stringify({
          id: this.dmActiveConvId,
          title: this.dmActiveTitle,
          msgs: this.dmMessages,
          comp: this.dmHasComposer
        });
        const nextActiveId = scraped.activeConvId || this.dmActiveConvId;
        const nextMsgsSig = JSON.stringify({
          id: nextActiveId,
          title: scraped.activeTitle || '',
          msgs: scraped.messages || [],
          comp: Boolean(scraped.hasComposer)
        });
        if (prevMsgsSig !== nextMsgsSig) {
          this.dmActiveConvId = nextActiveId;
          this.dmActiveTitle = scraped.activeTitle || '';
          this.dmMessages = scraped.messages || [];
          this.dmHasComposer = Boolean(scraped.hasComposer);
          readingChanged = true;
        }
        if (!this.bossMode && this.activeFolder !== 'messages') {
          this.activeFolder = 'messages';
          this.activeRail = 'mail';
          listChanged = true;
          readingChanged = true;
        }
        if (this.root) {
          if (listChanged) {
            this.renderFolders();
            this.renderMailList();
          }
          if (readingChanged) {
            this.renderReadingPane();
          }
        }
        return;
      }

      if (scraped.mode === 'detail') {
        if (scraped.mainPost) {
          const prev = this.feedPosts.get(scraped.mainPost.id);
          const mergedMain = this.mergePreservedPostMedia(prev, scraped.mainPost);
          if (!prev || this.postChanged(prev, mergedMain)) {
            this.feedPosts.set(mergedMain.id, mergedMain);
            if (!this.feedOrder.includes(mergedMain.id)) {
              this.feedOrder.unshift(mergedMain.id);
            }
            listChanged = true;
            if (this.selectedPostId === mergedMain.id) readingChanged = true;
          }
          if (!this.selectedPostId || this.loadingRepliesId === mergedMain.id) {
            if (this.selectedPostId !== mergedMain.id) readingChanged = true;
            this.selectedPostId = mergedMain.id;
            this.readIds.add(mergedMain.id);
          }
          const prevReplies = this.repliesByPostId.get(mergedMain.id) || [];
          const prevRepliesById = new Map(prevReplies.map((r) => [r.id, r]));
          const mergedReplies = scraped.replies.map((r) =>
            this.mergePreservedPostMedia(prevRepliesById.get(r.id), r)
          );
          const repliesDiffer =
            mergedReplies.length !== prevReplies.length ||
            mergedReplies.some((r, idx) => {
              const p = prevReplies[idx];
              return (
                !p ||
                p.id !== r.id ||
                p.replyDepth !== r.replyDepth ||
                p.hasExpandReplies !== r.hasExpandReplies ||
                p.expandRepliesLabel !== r.expandRepliesLabel ||
                p.likeCount !== r.likeCount ||
                p.isLiked !== r.isLiked ||
                (p.linkCards?.length || 0) !== (r.linkCards?.length || 0)
              );
            });
          if (repliesDiffer || this.loadingRepliesId === mergedMain.id) {
            this.repliesByPostId.set(mergedMain.id, mergedReplies);
            this.expandedRepliesIds.add(mergedMain.id);
            if (this.loadingRepliesId === mergedMain.id) {
              this.loadingRepliesId = null;
            }
            if (scraped.replies.length && this._emptyReplyRetries?.postId === scraped.mainPost.id) {
              this._emptyReplyRetries = null;
            }
            readingChanged = true;
          }

          // Auto-load the remaining replies: once a thread is opened, tap the
          // native "顯示更多回覆" button for the user — no manual "載入更多回覆".
          if (
            this._autoMorePostId !== scraped.mainPost.id &&
            this.expandedRepliesIds.has(scraped.mainPost.id)
          ) {
            this._autoMorePostId = scraped.mainPost.id;
            this._autoMoreAttempts = 0;
            this._autoLoadMoreReplies(scraped.mainPost.id);
          }

          // Self-heal: an open thread that reports replies but scraped none
          // usually means the replies weren't in the DOM yet at scrape time —
          // retry instead of leaving the "目前尚無可顯示的回覆內容" state up.
          if (
            this.expandedRepliesIds.has(scraped.mainPost.id) &&
            !scraped.replies.length &&
            scraped.mainPost.replyCount > 0 &&
            this.selectedPostId === scraped.mainPost.id
          ) {
            this._retryEmptyReplies(scraped.mainPost.id);
          }
        }
      } else if (scraped.mode === 'feed') {
        for (const p of scraped.posts) {
          const existing = this.feedPosts.get(p.id);
          if (!existing) {
            this.feedPosts.set(p.id, p);
            this.feedOrder.push(p.id);
            listChanged = true;
          } else {
            const merged = this.mergePreservedPostMedia(existing, p);
            if (this.postChanged(existing, merged)) {
              this.feedPosts.set(p.id, merged);
              listChanged = true;
              if (this.selectedPostId === p.id) readingChanged = true;
            }
          }
        }
        if (this.loadingMore && listChanged) {
          this.loadingMore = false;
        }
      }

      const sideChanged = this.ingestSidebar(scraped.sidebar);
      const inSideFolder = this.isSideFolder();

      if (this.root) {
        if (listChanged || sideChanged) {
          this.renderFolders();
          this.renderMailList();
          this.renderRibbon();
        }
        if (readingChanged || (sideChanged && inSideFolder)) {
          this.renderReadingPane();
        }
        // A list too short to scroll never fires a scroll event: start loading here.
        if (listChanged) this.checkAutoLoad();
      }
    }

    // Click Threads' native "顯示更多回覆" button on its own a moment after the
    // detail page settles, so all replies stream in without a manual tap.
    // Retries briefly in case the button renders after the first scrape.
    _autoLoadMoreReplies(postId) {
      if (
        this._autoMorePostId !== postId ||
        this.selectedPostId !== postId ||
        !this.expandedRepliesIds.has(postId)
      ) return;
      if (window.TO_PARSER?.hasMoreRepliesButton()) {
        window.TO_PARSER.loadMoreReplies();
        this.showToast(t('正在自動載入更多回覆…'));
        return;
      }
      if (++this._autoMoreAttempts < 3) {
        setTimeout(() => this._autoLoadMoreReplies(postId), 1200);
      }
    }

    // Bounded retry for a thread that opened but scraped zero replies: Threads
    // often renders the replies a moment after the first scrape lands, so
    // re-scrape a few times before showing the empty state.
    _retryEmptyReplies(postId) {
      if (!this._emptyReplyRetries || this._emptyReplyRetries.postId !== postId) {
        this._emptyReplyRetries = { postId, count: 0 };
      }
      const state = this._emptyReplyRetries;
      if (state.count >= 4) {
        // Out of retries: drop the "loading" state so the pane shows the
        // empty-replies message instead of loading forever.
        if (!state.done) {
          state.done = true;
          this.renderReadingPane();
        }
        return;
      }
      state.count += 1;
      setTimeout(() => {
        if (
          this.selectedPostId === postId &&
          this.expandedRepliesIds.has(postId) &&
          !(this.repliesByPostId.get(postId) || []).length
        ) {
          window.TO_CONTENT?.forceRescrape();
        }
      }, 1200 * state.count);
    }

    isGmail() {
      return this.settings.theme === 'gmail';
    }

    isGitHub() {
      return this.settings.theme === 'github';
    }

    // Boss-key content: pull requests in the GitHub theme, work mail elsewhere.
    bossList() {
      return (this.isGitHub() ? window.TO_FAKE_PRS : window.TO_FAKE_EMAILS) || [];
    }

    // 'open', 'closed' or 'merged'. Closing a real post moves it to the Closed (deleted) list.
    ghState(p) {
      if (p.isBossMock) return p.ghState || 'open';
      return this.deletedIds.has(p.id) ? 'closed' : 'open';
    }

    ghStateIcon(state) {
      return state === 'merged' ? GH.merged : state === 'closed' ? GH.prClosed : GH.pr;
    }

    // Organisation / repository shown in the GitHub breadcrumb: the org comes
    // from the disguise account email's domain (work@company.com.tw → company).
    ghRepo() {
      const acct = I18N.setting('accountEmail', this.settings.accountEmail);
      const domain = (acct.split('@')[1] || '').split('.')[0];
      const org = domain.replace(/[^\w.-]/g, '').toLowerCase() || 'acme';
      return { org, repo: 'web-platform', full: `${org}/web-platform` };
    }

    // Fake but stable pull-request details for a post (number, branch, labels, CI state).
    ghMeta(p) {
      const h = hashString(p.id);
      const who = p.isBossMock ? (p.email || '').split('@')[0] : p.author;
      const slug = String(who || 'dev').toLowerCase().replace(/[^\w-]/g, '').slice(0, 14) || 'dev';
      const topics = ['fix', 'feat', 'chore', 'refactor', 'perf', 'docs'];
      const areas = ['api', 'auth', 'checkout', 'dashboard', 'i18n', 'search', 'billing', 'infra'];
      const prefix = /^(\w+)(?:\(([\w-]+)\))?!?:/.exec(p.subject || p.subjectBase || '');
      const kind = prefix ? prefix[1].toLowerCase() : topics[h % topics.length];
      const area = areas[(h >>> 4) % areas.length];
      const labels = [];
      if (p.topicTag) labels.push(p.topicTag);
      else labels.push(kind === 'feat' ? 'enhancement' : kind === 'fix' ? 'bug' : kind === 'deps' ? 'dependencies' : kind);
      if (prefix?.[2]) labels.push(prefix[2]);
      else if ((h >>> 8) % 3 === 0) labels.push(area);
      const checks = ['success', 'success', 'success', 'pending', 'failure'][(h >>> 12) % 5];
      return {
        number: 1200 + (h % 3800),
        branch: `${slug}/${kind}-${area}-${(h >>> 16) % 90 + 10}`,
        commits: 1 + ((h >>> 20) % 7),
        files: 1 + ((h >>> 23) % 18),
        labels,
        checks,
        draft: (h >>> 27) % 11 === 0
      };
    }

    ghLabelHtml(name) {
      const [fg, bg] = GH_LABELS[hashString(name) % GH_LABELS.length];
      return `<span class="to-gh-label" style="color:${fg};background:${bg};border-color:${fg}44">${escapeHtml(name)}</span>`;
    }

    ghChecksIcon(state) {
      if (state === 'success') return `<span class="to-gh-ci success" title="All checks have passed">${GH.check}</span>`;
      if (state === 'failure') return `<span class="to-gh-ci failure" title="Some checks were not successful">${ICONS.close}</span>`;
      return `<span class="to-gh-ci pending" title="Some checks haven’t completed yet">${GH.dot}</span>`;
    }

    isSideFolder() {
      return !this.bossMode && this.activeRail === 'mail' &&
        (this.activeFolder === 'trending' || this.activeFolder === 'suggested');
    }

    isMessagesFolder() {
      return !this.bossMode && this.activeRail === 'mail' && this.activeFolder === 'messages';
    }

    getSideItems() {
      return this.activeFolder === 'trending' ? this.sidebarTrending : this.sidebarSuggested;
    }

    getSelectedSideItem() {
      if (!this.selectedSideId) return null;
      return this.getSideItems().find((i) => i.id === this.selectedSideId) || null;
    }

    ingestSidebar(sidebar) {
      if (!sidebar) return false;
      let changed = false;
      // Threads hides the sidebar on narrow windows / sub-pages; keep the last
      // non-empty list instead of blanking the folder.
      for (const [key, prop] of [['trending', 'sidebarTrending'], ['suggested', 'sidebarSuggested']]) {
        const next = sidebar[key] || [];
        if (!next.length) continue;
        if (JSON.stringify(next) !== JSON.stringify(this[prop])) {
          this[prop] = next;
          changed = true;
        }
      }
      return changed;
    }

    mergePreservedPostMedia(prev, next) {
      if (!prev || !next) return next;
      const mergeVideos = (oldList, newList) => {
        if (!oldList?.length || !newList?.length) return newList;
        const byKey = new Map(oldList.map((v) => [v.videoKey, v]));
        return newList.map((v) => {
          if (v.poster) return v;
          const old = byKey.get(v.videoKey);
          return old?.poster ? { ...v, poster: old.poster } : v;
        });
      };
      const videos = mergeVideos(prev.videos, next.videos);
      const quotedPost = next.quotedPost && prev.quotedPost
        ? { ...next.quotedPost, videos: mergeVideos(prev.quotedPost.videos, next.quotedPost.videos) }
        : next.quotedPost;
      return { ...next, videos, quotedPost };
    }

    postChanged(a, b) {
      return (
        a.likeCount !== b.likeCount ||
        a.replyCount !== b.replyCount ||
        a.repostCount !== b.repostCount ||
        a.isLiked !== b.isLiked ||
        a.bodyText !== b.bodyText ||
        a.images.length !== b.images.length ||
        a.videos.length !== b.videos.length ||
        (a.linkCards?.length || 0) !== (b.linkCards?.length || 0)
      );
    }

    setRawMessagesMode(val) {
      this.rawMessagesMode = Boolean(val);
    }

    setMessagesView(onMessages, showRaw = false) {
      const next = Boolean(onMessages);
      const nextRaw = Boolean(showRaw);
      this.inMessagesView = next;
      this.rawMessagesMode = nextRaw;
      if (next && !this.bossMode && this.activeFolder !== 'messages') {
        this.activeFolder = 'messages';
        this.activeRail = 'mail';
        if (this.root) this.renderAll();
      }
    }

    toggleBossMode(forceValue) {
      this.bossMode = typeof forceValue === 'boolean' ? forceValue : !this.bossMode;
      if (this.bossMode) this.stopActiveLiveVideo();
      window.TO_CONTENT?.syncMessagesView?.();
      this.dropdown = null;
      this.renderAll();
      if (this.isGitHub()) this.showToast(this.bossMode ? 'Showing your review queue (Esc to return)' : 'Back to pull requests');
      else this.showToast(this.bossMode ? t('已切換至工作郵件檢視 (按 Esc 返回)') : t('已返回郵件同步檢視'));
    }

    // Load more while the list is at (or near) its bottom. Called on scroll, after
    // each load and after keyboard selection: a scroll event alone fires once, so
    // a reader who stays at the bottom would otherwise get only one batch.
    checkAutoLoad() {
      if (!this.root || this.bossMode || this.activeRail !== 'mail' || this.loadingMore || this.isMessagesFolder()) return;
      if (window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed()) return;
      // Stop after 3 loads in a row that added nothing (end of feed / no response).
      if (this._autoLoadMisses >= 3) return;
      const el = this.root.querySelector('#to-list-scroll');
      if (!el) return;
      // Preload while less than one screen (at least 600px) is left below, so the
      // next batch is usually in before the reader reaches the last mail.
      const preload = Math.max(600, el.clientHeight);
      const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - preload;
      if (!nearBottom) return;
      const now = Date.now();
      if (now - this._lastScrollTrigger <= 1600) return;
      this._lastScrollTrigger = now;
      this.requestMoreFeedPosts({ auto: true });
    }

    requestMoreFeedPosts({ auto = false } = {}) {
      if (window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed()) {
        this.goHomeFeed();
        return;
      }
      if (this.loadingMore) return;
      if (!auto) this._autoLoadMisses = 0;
      const countBefore = this.feedPosts.size;
      this.loadingMore = true;
      this.renderMailList();
      window.TO_PARSER?.triggerFeedScrollLoad();
      setTimeout(() => {
        if (this.loadingMore) {
          this.loadingMore = false;
          if (this.root) this.renderMailList();
        }
        this._autoLoadMisses = this.feedPosts.size > countBefore ? 0 : this._autoLoadMisses + 1;
        this.checkAutoLoad();
      }, 3200);
    }

    goHomeFeed() {
      this.bossMode = false;
      this.navigatedDetailFromFeed = false;
      try { sessionStorage.removeItem(OPENED_FROM_FEED_KEY); } catch (_) { /* storage blocked */ }
      this.loadingRepliesId = null;
      this.activeRail = 'mail';
      this.activeFolder = 'inbox';
      this.authorFilter = '';
      this.loadingMore = true;
      this.renderAll();

      const ok = window.TO_PARSER?.navigateToHomeFeed();
      if (ok) {
        this.showToast(t('正在切回「為你推薦」載入完整郵件…'));
        setTimeout(() => window.TO_CONTENT?.forceRescrape(), 450);
        setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1300);
        setTimeout(() => {
          this.loadingMore = false;
          window.TO_CONTENT?.forceRescrape();
          if (this.root) this.renderMailList();
        }, 2600);
      } else {
        this.loadingMore = false;
        this.renderMailList();
      }
    }

    formatSubject(post) {
      if (post.isBossMock) return post.subject;
      // Gmail and GitHub have no [External] subject tag; it would look wrong there.
      const prefix = this.settings.externalPrefix && !this.isGmail() && !this.isGitHub() ? t('[外部郵件]') : '';
      return `${prefix}${post.subjectBase}`;
    }

    // Gmail zh-TW list dates: 「上午10:44」 today, 「12月10日」 this year, else 「2025/12/10」.
    gmailTimeLabel(p) {
      if (!p.timestamp || p.isBossMock) return p.timeLabel || '';
      const d = new Date(p.timestamp);
      const now = new Date();
      if (I18N.lang === 'en') {
        if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return d.toLocaleDateString('en-US');
      }
      if (d.toDateString() === now.toDateString()) {
        const h = d.getHours();
        return `${h < 12 ? t('上午') : t('下午')}${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
      if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日`;
      return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    }

    buildGmailHeaderHtml(titleText) {
      const visibleCount = this.isSideFolder() ? this.getSideItems().length : this.getVisiblePosts().length;
      const hasFilter = Boolean(this.authorFilter || this.topicFilter);
      const tabFolders = ['inbox', 'external', 'suggested', 'trending'];
      const showTabs = this.activeRail === 'mail' && !hasFilter && tabFolders.includes(this.activeFolder);
      const showCrumb = !showTabs;

      let tabs = '';
      if (showTabs) {
        const media = this.feedOrder.map((id) => this.feedPosts.get(id))
          .filter((p) => p && !this.deletedIds.has(p.id) && (p.hasMedia || p.linkCards.length > 0));
        const tab = (id, icon, label, badge, badgeColor, sub) => `
          <button class="to-gm-tab ${this.activeFolder === id ? 'active' : ''}" data-action="select-folder" data-folder="${id}">
            <span class="to-gm-tab-icon">${icon}</span>
            <span class="to-gm-tab-text">
              <span class="to-gm-tab-label">${label}${badge ? ` <span class="to-gm-tab-badge" style="background:${badgeColor}">${t('{n} 則新郵件', { n: badge })}</span>` : ''}</span>
              ${sub ? `<span class="to-gm-tab-sub">${escapeHtml(sub)}</span>` : ''}
            </span>
          </button>`;
        tabs = `
          <div class="to-gm-tabs">
            ${tab('inbox', GM.inbox, t('主要'), 0, '', '')}
            ${tab('external', GM.tag, t('促銷內容'), media.length, '#188038', media[0] ? `${media[0].author} — ${media[0].subjectBase}` : '')}
            ${tab('suggested', GM.people, t('社交網路'), this.sidebarSuggested.length, '#1a73e8', this.sidebarSuggested.map((s) => s.username).slice(0, 3).join('、'))}
            ${tab('trending', GM.info, t('最新快訊'), this.sidebarTrending.length, '#e8710a', this.sidebarTrending[0]?.title || '')}
          </div>`;
      }

      return `
        <div class="to-gm-toolbar">
          <button class="to-gm-iconbtn small to-gm-selectall" data-action="mark-read-toggle" title="${t('選取')}">${GM.checkbox}${GM.caretDown}</button>
          <button class="to-gm-iconbtn" data-action="list-refresh" title="${t('重新整理')}">${GM.refresh}</button>
          <button class="to-gm-iconbtn ${this.sortMode !== 'default' || this.filterMode !== 'all' ? 'active' : ''}" data-action="list-sort" data-has-dropdown="1" title="${t('更多')}">${GM.moreVert}</button>
          ${showCrumb ? `<span class="to-gm-crumb">${escapeHtml(titleText)}</span>` : ''}
          ${hasFilter ? `<button class="to-gm-clear" data-action="clear-author-filter">${t('顯示全部')}</button>` : ''}
          <div class="to-gm-spacer"></div>
          <span class="to-gm-range">${visibleCount ? t('第 1-{n} 封，共 {n} 封', { n: visibleCount }) : ''}</span>
          <button class="to-gm-iconbtn" disabled title="${t('較新')}">${GM.chevLeft}</button>
          <button class="to-gm-iconbtn" data-action="load-more" title="${t('較舊')}">${GM.chevRight}</button>
        </div>
        ${tabs}
      `;
    }

    buildGmailRowHtml(p, isSelected) {
      const isUnread = p.isBossMock ? Boolean(p.unread) : !this.readIds.has(p.id);
      const isFlagged = !p.isBossMock && this.flaggedIds.has(p.id);
      const chip = p.topicTag ? `<span class="to-gm-chip">${escapeHtml(p.topicTag)}</span>` : '';
      return `
        <div class="to-mail-row to-gm-row ${isUnread ? 'unread' : ''} ${isSelected ? 'selected' : ''}" data-action="select-mail" data-post-id="${escapeHtml(p.id)}">
          <span class="to-gm-row-icons">
            <span class="to-gm-cb">${GM.checkbox}</span>
            <button class="to-gm-star ${isFlagged ? 'on' : ''}" data-action="flag-selected" data-post-id="${escapeHtml(p.id)}" title="${isFlagged ? t('已加星號') : t('未加星號')}">${isFlagged ? GM.starOn : GM.star}</button>
            <span class="to-gm-imp">${GM.important}</span>
          </span>
          <span class="to-mail-sender">${escapeHtml(p.author)}</span>
          <span class="to-gm-snippet">${chip}<span class="to-gm-subject">${escapeHtml(this.formatSubject(p))}</span><span class="to-gm-preview"> - ${escapeHtml(p.preview)}</span></span>
          <span class="to-mail-badges">${p.hasMedia ? ICONS.clip : ''}</span>
          <span class="to-mail-time">${escapeHtml(this.gmailTimeLabel(p))}</span>
        </div>
      `;
    }

    // GitHub pull-request list header: "N Open  M Closed" plus filter menus.
    buildGitHubHeaderHtml(titleText) {
      const onClosed = this.activeFolder === 'deleted' && this.activeRail === 'mail';
      const visible = this.isSideFolder() ? this.getSideItems().length : this.getVisiblePosts().length;
      const closed = this.bossMode
        ? this.bossList().filter((m) => this.ghState(m) !== 'open').length
        : this.deletedIds.size;
      const hasFilter = Boolean(this.authorFilter || this.topicFilter);
      return `
        <div class="to-gh-listhead">
          <button class="to-gh-state ${onClosed ? '' : 'active'}" data-action="select-folder" data-folder="inbox">${GH.pr}<span>${onClosed ? '' : visible} Open</span></button>
          <button class="to-gh-state ${onClosed ? 'active' : ''}" data-action="select-folder" data-folder="deleted">${GH.check}<span>${closed} Closed</span></button>
          ${hasFilter ? `<button class="to-gh-clear" data-action="clear-author-filter" title="Clear filter">${ICONS.close}<span>${escapeHtml(titleText)}</span></button>` : ''}
          <div class="to-gh-spacer"></div>
          <button class="to-gh-menu" data-action="list-refresh" title="Refresh">${ICONS.refresh}</button>
          <button class="to-gh-menu ${this.filterMode !== 'all' ? 'active' : ''}" data-action="list-filter" data-has-dropdown="1">Filters${GH.caret}</button>
          <button class="to-gh-menu ${this.sortMode !== 'default' ? 'active' : ''}" data-action="list-sort" data-has-dropdown="1">Sort${GH.caret}</button>
        </div>
      `;
    }

    buildGitHubRowHtml(p, isSelected) {
      const isUnread = p.isBossMock ? Boolean(p.unread) : !this.readIds.has(p.id);
      const isFlagged = !p.isBossMock && this.flaggedIds.has(p.id);
      const state = this.ghState(p);
      const meta = this.ghMeta(p);
      const replies = p.isBossMock ? String(hashString(p.id) % 9 || '') : String(p.replyCount || '');
      const author = p.isBossMock ? (p.email || p.author).split('@')[0] : p.author;
      const status = state === 'merged' ? 'Merged' : state === 'closed' ? 'Closed' : meta.draft ? 'Draft' : isFlagged ? 'Changes requested' : 'Review required';
      const iconClass = state === 'open' && meta.draft ? 'draft' : state;
      return `
        <div class="to-mail-row to-gh-row ${isUnread ? 'unread' : ''} ${isSelected ? 'selected' : ''}" data-action="select-mail" data-post-id="${escapeHtml(p.id)}">
          <span class="to-gh-row-icon ${iconClass}">${this.ghStateIcon(state)}</span>
          <span class="to-gh-row-main">
            <span class="to-gh-row-title">
              <span class="to-mail-subject">${escapeHtml(this.formatSubject(p))}</span>
              ${state === 'open' ? this.ghChecksIcon(p.isBossMock ? 'success' : meta.checks) : ''}
              ${meta.labels.map((l) => this.ghLabelHtml(l)).join('')}
            </span>
            <span class="to-gh-row-meta">#${meta.number} opened ${escapeHtml(ghRelativeTime(p.timestamp))} by <span class="to-mail-sender">${escapeHtml(author)}</span> • ${status}</span>
          </span>
          <span class="to-gh-row-side">
            ${p.hasMedia ? `<span class="to-gh-row-files" title="${meta.files} files changed">${GH.diff}</span>` : ''}
            ${replies && replies !== '0' ? `<span class="to-gh-row-comments">${GH.comment}<span>${escapeHtml(replies)}</span></span>` : ''}
          </span>
        </div>
      `;
    }

    // Pull-request heading under the title: state badge, branches and the tab bar.
    buildGitHubPrHeadHtml(post) {
      if (!this.isGitHub()) return '';
      const meta = this.ghMeta(post);
      const ghState = this.ghState(post);
      const author = post.isBossMock ? (post.email || post.author).split('@')[0] : post.author;
      const comments = post.isBossMock ? hashString(post.id) % 9 : (post.replyCount || 0);
      const adds = 12 + (hashString(`${post.id}+`) % 640);
      const dels = hashString(`${post.id}-`) % 220;
      const state = ghState === 'open' && meta.draft ? 'draft' : ghState;
      const badge = { open: 'Open', draft: 'Draft', closed: 'Closed', merged: 'Merged' }[state];
      const verb = ghState === 'merged' ? 'merged' : 'wants to merge';
      // Boss-key mail is not a Threads post: its tabs are just for show.
      const act = (attrs) => (post.isBossMock ? '' : attrs);
      return `
        <div class="to-gh-prhead">
          <span class="to-gh-badge ${state}">${this.ghStateIcon(ghState)}<span>${badge}</span></span>
          <span class="to-gh-prhead-text"><b>${escapeHtml(author)}</b> ${verb} ${meta.commits} commit${meta.commits === 1 ? '' : 's'} into <code>main</code> from <code>${escapeHtml(meta.branch)}</code></span>
        </div>
        <div class="to-gh-prtabs">
          <button class="to-gh-prtab active">${GH.comment}<span>Conversation</span><span class="to-gh-counter">${escapeHtml(String(comments))}</span></button>
          <button class="to-gh-prtab" ${act(`data-action="copy-link" data-url="${escapeHtml(post.url || '')}"`)}>${GH.commit}<span>Commits</span><span class="to-gh-counter">${meta.commits}</span></button>
          <button class="to-gh-prtab" ${act('data-action="list-refresh"')}>${GH.checklist}<span>Checks</span><span class="to-gh-counter">${meta.checks === 'failure' ? 4 : 5}</span></button>
          <button class="to-gh-prtab" ${act(`data-action="toggle-reveal-media" data-post-id="${escapeHtml(post.id)}"`)}>${GH.diff}<span>Files changed</span><span class="to-gh-counter">${meta.files}</span></button>
          <span class="to-gh-diffstat"><span class="add">+${adds}</span> <span class="del">−${dels}</span></span>
        </div>
      `;
    }

    // Bottom of a pull request: required review, checks and the review button.
    buildGitHubMergeBoxHtml(post) {
      if (!this.isGitHub()) return '';
      const meta = this.ghMeta(post);
      const state = this.ghState(post);
      // Real posts can be closed and reopened; that moves them to the Closed list.
      const closeBtn = post.isBossMock
        ? ''
        : `<button class="to-gh-btn" data-action="delete-selected">${state === 'closed' ? 'Reopen pull request' : 'Close pull request'}</button>`;
      if (state !== 'open') {
        return `
          <div class="to-gh-mergebox">
            <div class="to-gh-merge-row">
              <span class="to-gh-merge-icon ${state}">${this.ghStateIcon(state)}</span>
              <div><b>${state === 'merged' ? 'Pull request successfully merged and closed' : 'Closed with unmerged commits'}</b>
              <div class="to-gh-muted">${state === 'merged' ? 'You’re all set — the branch can be safely deleted.' : 'This pull request is closed, but its branch still has unmerged commits.'}</div></div>
            </div>
            ${closeBtn ? `<div class="to-gh-merge-actions">${closeBtn}</div>` : ''}
          </div>
        `;
      }
      const checksText = {
        success: 'All checks have passed',
        pending: 'Some checks haven’t completed yet',
        failure: 'Some checks were not successful'
      }[meta.checks];
      return `
        <div class="to-gh-mergebox">
          <div class="to-gh-merge-row">
            <span class="to-gh-merge-icon warn">${GH.eye}</span>
            <div><b>Review required</b><div class="to-gh-muted">At least 1 approving review is required by reviewers with write access.</div></div>
          </div>
          <div class="to-gh-merge-row">
            ${this.ghChecksIcon(meta.checks)}
            <div><b>${checksText}</b><div class="to-gh-muted">${meta.checks === 'failure' ? '1 failing, 4 successful checks' : meta.checks === 'pending' ? '1 in progress, 4 successful checks' : '5 successful checks'}</div></div>
          </div>
          <div class="to-gh-merge-row">
            <span class="to-gh-merge-icon">${GH.check}</span>
            <div><b>No conflicts with base branch</b><div class="to-gh-muted">Merging can be performed automatically once the requested review is approved.</div></div>
          </div>
          <div class="to-gh-merge-actions">
            <button class="to-gh-btn primary" ${post.isBossMock ? '' : `data-action="load-replies" data-post-id="${escapeHtml(post.id)}"`}>Add your review</button>
            <button class="to-gh-btn" disabled>Merge pull request</button>
            ${closeBtn}
          </div>
        </div>
      `;
    }

    getVisiblePosts() {
      if (this.bossMode) {
        let list = this.bossList();
        if (this.isGitHub() && this.activeRail === 'mail') {
          const wantClosed = this.activeFolder === 'deleted';
          list = list.filter((m) => (this.ghState(m) !== 'open') === wantClosed);
        }
        if (!this.searchQuery) return list;
        const q = this.searchQuery.toLowerCase();
        return list.filter((m) =>
          (m.author + m.subject + m.preview).toLowerCase().includes(q)
        );
      }

      if (this.isSideFolder()) return [];

      const ids = this.topicFilter
        ? this.feedOrder.filter((id) => !this.topicFilter.knownIds.has(id))
        : this.feedOrder;
      let list = ids
        .map((id) => this.feedPosts.get(id))
        .filter(Boolean);

      if (this.activeRail === 'todo') {
        list = list.filter((p) => this.flaggedIds.has(p.id) && !this.deletedIds.has(p.id));
      } else if (this.activeFolder === 'deleted') {
        list = list.filter((p) => this.deletedIds.has(p.id));
      } else {
        list = list.filter((p) => !this.deletedIds.has(p.id));
        if (this.activeFolder === 'external') {
          list = list.filter((p) => p.hasMedia || p.linkCards.length > 0);
        } else if (this.activeFolder === 'hot') {
          list = list.filter((p) => this.flaggedIds.has(p.id) || p.likeCountNum >= 100 || p.hasReplyCountNum >= 20);
        } else if (this.activeFolder === 'sent') {
          list = list.filter((p) => p.isLiked);
        }
      }

      if (this.authorFilter) {
        list = list.filter((p) => p.author === this.authorFilter);
      }

      if (this.filterMode === 'unread') {
        list = list.filter((p) => !this.readIds.has(p.id));
      } else if (this.filterMode === 'media') {
        list = list.filter((p) => p.hasMedia);
      }

      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        list = list.filter((p) =>
          `${p.author} ${p.topicTag} ${p.bodyText} ${p.subjectBase}`.toLowerCase().includes(q)
        );
      }

      if (this.sortMode === 'likes') {
        list = [...list].sort((a, b) => b.likeCountNum - a.likeCountNum);
      } else if (this.sortMode === 'replies') {
        list = [...list].sort((a, b) => b.hasReplyCountNum - a.hasReplyCountNum);
      }

      return list;
    }

    getSelectedPost() {
      if (this.bossMode) {
        const list = this.bossList();
        return list.find((m) => m.id === this.bossSelectedId) || null;
      }
      if (!this.selectedPostId) return null;
      return this.feedPosts.get(this.selectedPostId) || null;
    }

    stepSelection(delta) {
      const list = this.getVisiblePosts();
      if (!list.length) return;
      const curId = this.bossMode ? this.bossSelectedId : this.selectedPostId;
      const idx = list.findIndex((p) => p.id === curId);
      const nextIdx = idx < 0 ? 0 : Math.max(0, Math.min(list.length - 1, idx + delta));
      this.selectPost(list[nextIdx].id);
      // Keep the keyboard selection in view; at the end of the list this also
      // reaches the bottom, so checkAutoLoad() fetches the next batch.
      const row = this.root?.querySelector(`#to-list-scroll .to-mail-row[data-post-id="${CSS.escape(list[nextIdx].id)}"]`);
      row?.scrollIntoView({ block: 'nearest' });
      if (delta > 0) this.checkAutoLoad();
    }

    selectPost(postId) {
      if (this.bossMode) {
        this.bossSelectedId = postId;
        this.renderMailList();
        this.renderReadingPane();
        return;
      }

      if (postId !== this.selectedPostId && this.returnToFeedIfOpened()) {
        this.loadingRepliesId = null;
      }

      this.activeRail = 'mail';
      this.selectedPostId = postId;
      this.readIds.add(postId);
      this._autoMorePostId = null;
      this._autoMoreAttempts = 0;
      this.renderRail();
      this.renderFolders();
      this.renderRibbon();
      this.renderMailList();
      this.renderReadingPane();
    }

    toggleRevealMedia(postId) {
      if (this.revealedMediaIds.has(postId)) {
        this.revealedMediaIds.delete(postId);
      } else {
        this.revealedMediaIds.add(postId);
      }
      this.renderReadingPane();
    }

    stepLightbox(delta) {
      if (!this.lightbox) return;
      const len = this.lightbox.images.length;
      if (!len) return;
      this.lightbox.index = (this.lightbox.index + delta + len) % len;
      this.renderModal();
    }

    // Remember that we opened this post from the feed. A full page load (when the
    // post's node is gone) clears the in-memory flag, so keep the id in
    // sessionStorage too.
    markOpenedFromFeed(postId) {
      this.navigatedDetailFromFeed = true;
      try { sessionStorage.setItem(OPENED_FROM_FEED_KEY, postId); } catch (_) { /* storage blocked */ }
    }

    // Go back to the feed if we opened a post from it. With postId, only when that
    // post is the one open. Returns true when it navigated.
    returnToFeedIfOpened(postId = null) {
      const detailId = window.TO_PARSER?.getPostDetailIdFromUrl() || null;
      let storedId = '';
      try { storedId = sessionStorage.getItem(OPENED_FROM_FEED_KEY) || ''; } catch (_) { /* storage blocked */ }
      if (postId && detailId && detailId !== postId) return false;
      const forget = () => {
        this.navigatedDetailFromFeed = false;
        try { sessionStorage.removeItem(OPENED_FROM_FEED_KEY); } catch (_) { /* storage blocked */ }
      };
      if (detailId && (this.navigatedDetailFromFeed || storedId === detailId)) {
        forget();
        window.TO_PARSER.navigateBackToFeed();
        return true;
      }
      return false;
    }

    // Open or close the reply thread of a feed post, like clicking 檢視回覆串.
    toggleReplies(postId) {
      const post = this.feedPosts.get(postId);
      if (!post) return;
      if (this.expandedRepliesIds.has(postId) && this.repliesByPostId.has(postId)) {
        this.expandedRepliesIds.delete(postId);
        this.returnToFeedIfOpened(postId);
        this.renderReadingPane();
        return;
      }
      this.expandedRepliesIds.add(postId);
      if (window.TO_PARSER?.getPostDetailIdFromUrl() === postId) {
        window.TO_CONTENT?.forceRescrape();
        this.renderReadingPane();
        return;
      }
      this.loadingRepliesId = postId;
      this.markOpenedFromFeed(postId);
      this.renderReadingPane();
      window.TO_PARSER?.navigateToPostDetail(post);
      setTimeout(() => {
        if (this.loadingRepliesId === postId) {
          this.loadingRepliesId = null;
          window.TO_CONTENT?.forceRescrape();
          this.renderReadingPane();
        }
      }, 4200);
    }

    handleAction(action, el, e) {
      switch (action) {
        case 'toggle-folders':
          this.folderCollapsed = !this.folderCollapsed;
          this.renderFolders();
          break;
        case 'clear-search': {
          this.searchQuery = '';
          const inp = this.root.querySelector('.to-search-input');
          if (inp) inp.value = '';
          el.style.display = 'none';
          this.renderMailList();
          break;
        }
        case 'menu-file':
          this.openDropdown(el, [
            { label: this.isGitHub() ? 'Sync pull requests' : t('重新同步貼文清單'), onClick: () => { window.TO_CONTENT?.forceRescrape(); this.showToast(this.isGitHub() ? 'Synced' : t('已同步最新郵件')); } },
            { label: this.isGitHub() ? 'Load more pull requests' : t('載入更多貼文'), onClick: () => this.requestMoreFeedPosts() },
            { label: t('切換至原版 Threads 介面'), onClick: () => window.TO_CONTENT?.setEnabled(false) }
          ]);
          break;
        case 'menu-home':
          if (!this.bossMode && window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed()) {
            this.goHomeFeed();
            return;
          }
          this.activeRail = 'mail';
          this.authorFilter = '';
          this.renderAll();
          break;
        case 'go-home-feed':
          this.goHomeFeed();
          break;
        case 'open-messages':
          this.bossMode = false;
          this.rawMessagesMode = false;
          this.activeRail = 'mail';
          this.activeFolder = 'messages';
          this.dropdown = null;
          this.renderAll();
          window.TO_CONTENT?.syncMessagesView?.(false);
          // Always navigate to /messages root when clicking the folder so Threads
          // mounts the full conversation list (even if currently inside a single thread).
          if (!/^\/messages\/?$/i.test(location.pathname)) {
            window.TO_PARSER?.navigateToMessages();
          }
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 350);
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1100);
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 2200);
          break;
        case 'select-dm': {
          const dmId = el.dataset.dmId;
          if (!dmId) break;
          this.dmActiveConvId = dmId;
          this.dmPendingFiles = [];
          const conv = this.dmConversations.find((c) => c.id === dmId);
          if (conv) this.dmActiveTitle = conv.name;
          const opened = window.TO_PARSER?.openDmConversation(dmId, conv?.href);
          if (!opened) {
            // Single-column view unmounted the list; navigate back to /messages root to reload
            window.TO_PARSER?.navigateToMessages();
            this.showToast(t('正在載入對話清單，請再點一次對象'));
          }
          this.renderMailList();
          this.renderReadingPane();
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 350);
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1000);
          break;
        }
        case 'open-dm-shared': {
          const cardId = el.dataset.cardId;
          if (!cardId) break;
          const ok = window.TO_PARSER?.openDmSharedCard(cardId);
          if (ok) {
            this.showToast(t('正在開啟原貼文…'));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 500);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1400);
          } else {
            this.showToast(t('找不到原貼文卡片，請重新同步或切換原版私訊'));
          }
          break;
        }
        case 'attach-dm': {
          const res = window.TO_PARSER?.triggerDmFilePicker((names) => {
            this.dmPendingFiles = names;
            this._lastReadingFp = '';
            this.renderReadingPane();
            this.showToast(t('已附加 {n} 個檔案，按「傳送」即可送出', { n: names.length }));
          });
          if (!res?.ok) {
            this.showToast(t('找不到圖片上傳欄位，請先選擇對話或點「原版私訊」'));
          }
          break;
        }
        case 'send-dm': {
          const now = Date.now();
          if (this._lastDmSendAt && now - this._lastDmSendAt < 350) break;
          const input = this.root.querySelector('#to-dm-reply-input');
          const text = (input?.value || this.dmDraft || '').trim();
          const hasAttachment = this.dmPendingFiles.length > 0;
          if (!text && !hasAttachment) break;
          this._lastDmSendAt = now;
          const ok = window.TO_PARSER?.sendDmMessage(text, { allowEmpty: hasAttachment });
          if (ok) {
            this.dmDraft = '';
            this.dmPendingFiles = [];
            if (input) input.value = '';
            this._lastReadingFp = '';
            this.renderReadingPane();
            this.showToast(hasAttachment ? t('已傳送圖片與訊息') : t('已傳送訊息'));
            setTimeout(() => {
              this.root?.querySelector('#to-dm-reply-input')?.focus();
            }, 220);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 600);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1600);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 2800);
          } else {
            this.showToast(t('找不到私訊輸入框，請先選擇對話或切換原版檢視'));
          }
          break;
        }
        case 'toggle-raw-dm':
          window.TO_CONTENT?.syncMessagesView?.(true);
          break;
        case 'exit-messages':
          this.bossMode = false;
          window.TO_CONTENT?.syncMessagesView?.(false);
          window.TO_CONTENT?.forceRescrape();
          break;
        case 'menu-view':
          this.openDropdown(el, [
            ...[
              ['outlook', t('切換至 Outlook（深色）')],
              ['gmail', t('切換至 Gmail（淺色）')],
              ['github', t('切換至 GitHub（深色）')]
            ]
              .filter(([theme]) => theme !== (this.settings.theme || 'outlook'))
              .map(([theme, label]) => ({ label, onClick: () => window.TO_CONTENT?.updateOption('theme', theme) })),
            { label: `${this.settings.blurMedia ? '✓ ' : ''}${t('預設模糊圖片與影片')}`, onClick: () => window.TO_CONTENT?.updateOption('blurMedia', !this.settings.blurMedia) },
            { label: `${this.settings.hoverPeek ? '✓ ' : ''}${t('滑鼠懸停微預覽圖片')}`, onClick: () => window.TO_CONTENT?.updateOption('hoverPeek', !this.settings.hoverPeek) },
            { label: `${this.settings.externalPrefix ? '✓ ' : ''}${t('主旨顯示 [外部郵件] 前綴')}`, onClick: () => window.TO_CONTENT?.updateOption('externalPrefix', !this.settings.externalPrefix) },
            { label: `${this.folderCollapsed ? '' : '✓ '}${t('顯示左側資料夾窗格')}`, onClick: () => { this.folderCollapsed = !this.folderCollapsed; this.renderFolders(); } }
          ]);
          break;
        case 'menu-help':
          this.helpOpen = true;
          this.renderModal();
          break;
        case 'close-modal':
          if (el.classList.contains('to-modal-backdrop') && e.target !== el) return;
          this.helpOpen = false;
          this.lightbox = null;
          this.renderModal();
          break;
        case 'boss-toggle':
          this.toggleBossMode();
          break;
        case 'rail-switch': {
          const view = el.dataset.rail;
          if (view === 'boss') {
            this.toggleBossMode();
            return;
          }
          if (view === 'apps') {
            this.openDropdown(el, [
              { label: t('切換回原版 Threads'), onClick: () => window.TO_CONTENT?.setEnabled(false) },
              { label: t('快速鍵說明'), onClick: () => { this.helpOpen = true; this.renderModal(); } }
            ]);
            return;
          }
          this.activeRail = view;
          if (view === 'mail') {
            this.authorFilter = '';
            if (!this.bossMode && window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed()) {
              this.goHomeFeed();
              return;
            }
          }
          this.renderAll();
          break;
        }
        case 'select-side':
          this.selectedSideId = el.dataset.sideId;
          this.renderMailList();
          this.renderReadingPane();
          break;
        case 'side-open': {
          const item = this.getSelectedSideItem();
          if (!item) break;
          const ok = window.TO_PARSER?.openSidebarItem(item.id);
          if (!ok) {
            this.showToast(t('項目已不在頁面上，請重新同步'));
            break;
          }
          this.activeFolder = 'inbox';
          if (item.kind === 'suggested') {
            this.topicFilter = null;
            this.authorFilter = item.username;
          } else {
            this.authorFilter = '';
            this.topicFilter = { label: item.title, knownIds: new Set(this.feedOrder) };
          }
          this.renderAll();
          this.showToast(item.kind === 'suggested' ? t('正在載入 {name} 的郵件…', { name: item.username }) : t('正在載入「{title}」相關郵件…', { title: item.title }));
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 600);
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1600);
          break;
        }
        case 'side-follow': {
          const item = this.getSelectedSideItem();
          if (!item) break;
          if (window.TO_PARSER?.followSidebarSuggestion(item.id)) {
            this.showToast(item.isFollowing ? t('已更新追蹤狀態') : t('已將 {name} 加入連絡人', { name: item.username }));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 600);
          } else {
            this.showToast(t('找不到原始追蹤按鈕，請重新同步'));
          }
          break;
        }
        case 'select-folder':
          this.activeRail = 'mail';
          this.activeFolder = el.dataset.folder;
          this.authorFilter = '';
          this.topicFilter = null;
          this.rawMessagesMode = false;
          window.TO_CONTENT?.syncMessagesView?.(false);
          if ((el.dataset.folder === 'inbox' || window.TO_PARSER?.isMessagesPage?.()) &&
              !this.bossMode && window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed()) {
            this.goHomeFeed();
            return;
          }
          this.renderAll();
          break;
        case 'select-mail':
          this.selectPost(el.dataset.postId);
          break;
        case 'close-reading':
          this.returnToFeedIfOpened();
          if (this.bossMode) this.bossSelectedId = null;
          else this.selectedPostId = null;
          this.renderRibbon();
          this.renderMailList();
          this.renderReadingPane();
          break;
        case 'new-mail':
          this.activeRail = 'compose';
          this.renderReadingPane();
          break;
        case 'new-mail-menu':
          this.openDropdown(el, [
            { label: t('開啟偽裝撰寫草稿（工作筆記）'), onClick: () => { this.activeRail = 'compose'; this.renderReadingPane(); } },
            { label: t('切換至原版 Threads 發文'), onClick: () => { window.TO_CONTENT?.setEnabled(false); setTimeout(() => window.TO_PARSER?.triggerNativeCreate(), 200); } }
          ]);
          break;
        case 'quick-steps':
          this.openDropdown(el, [
            { label: t('⚡ 立即同步 / 載入更多貼文'), onClick: () => this.requestMoreFeedPosts() },
            { label: t('🛡️ 立即啟用老闆鍵 (Esc)'), onClick: () => this.toggleBossMode(true) },
            { label: t('👁️ 切換全部圖片模糊設定'), onClick: () => window.TO_CONTENT?.updateOption('blurMedia', !this.settings.blurMedia) },
            { label: t('↩️ 暫時關閉 Outlook 模式'), onClick: () => window.TO_CONTENT?.setEnabled(false) }
          ]);
          break;
        case 'mark-read-toggle': {
          const sel = this.getSelectedPost();
          if (this.bossMode) {
            this.showToast(t('已更新讀取狀態'));
            return;
          }
          if (sel) {
            if (this.readIds.has(sel.id)) {
              this.readIds.delete(sel.id);
              this.showToast(t('已標記為未讀取'));
            } else {
              this.readIds.add(sel.id);
              this.showToast(t('已標記為已讀取'));
            }
          } else {
            this.getVisiblePosts().forEach((p) => this.readIds.add(p.id));
            this.showToast(t('已將目前清單全部標記為已讀取'));
          }
          this.renderFolders();
          this.renderMailList();
          break;
        }
        case 'delete-selected': {
          const sel = this.getSelectedPost();
          if (!sel || this.bossMode) return;
          if (this.deletedIds.has(sel.id)) {
            this.deletedIds.delete(sel.id);
            this.showToast(this.isGitHub() ? 'Pull request reopened' : t('已還原至收件匣'));
          } else {
            this.deletedIds.add(sel.id);
            this.selectedPostId = null;
            this.showToast(this.isGitHub() ? 'Pull request closed' : t('已移至「已刪除的項目」'));
          }
          this.renderAll();
          break;
        }
        case 'flag-selected': {
          const postId = el.dataset.postId || this.selectedPostId;
          if (!postId || this.bossMode) return;
          if (this.flaggedIds.has(postId)) {
            this.flaggedIds.delete(postId);
            this.showToast(t('已取消旗標'));
          } else {
            this.flaggedIds.add(postId);
            this.showToast(t('已加上重點旗標'));
          }
          this.renderFolders();
          this.renderMailList();
          this.renderReadingPane();
          break;
        }
        case 'toggle-summary': {
          const postId = el.dataset.postId;
          if (this.summaryOpenIds.has(postId)) this.summaryOpenIds.delete(postId);
          else this.summaryOpenIds.add(postId);
          this.renderReadingPane();
          break;
        }
        case 'toggle-reveal-media':
          this.toggleRevealMedia(el.dataset.postId);
          break;
        case 'open-lightbox': {
          const postId = el.dataset.postId;
          const idx = Number(el.dataset.index || 0);
          const post = this.feedPosts.get(postId) ||
            Array.from(this.repliesByPostId.values()).flat().find((r) => r.id === postId);
          if (post && post.images?.length) {
            this.lightbox = { images: post.images, index: idx };
            this.renderModal();
          }
          break;
        }
        case 'lightbox-prev':
          e.stopPropagation();
          this.stepLightbox(-1);
          break;
        case 'lightbox-next':
          e.stopPropagation();
          this.stepLightbox(1);
          break;
        case 'like-post': {
          const postId = el.dataset.postId;
          if (this.bossMode) return;
          const res = window.TO_PARSER?.triggerAction(postId, 'like');
          if (res?.ok) {
            this.showToast(t('已同步讚狀態至 Threads'));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 350);
          } else {
            this.showToast(t('請確認已在 Threads 登入後再互動'));
          }
          break;
        }
        case 'repost-post': {
          const postId = el.dataset.postId;
          if (this.bossMode) return;
          const res = window.TO_PARSER?.triggerAction(postId, 'repost');
          if (res?.ok) {
            this.showToast(t('已觸發 Threads 轉發'));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 400);
          } else {
            this.showToast(t('請先開啟原始貼文或登入 Threads'));
          }
          break;
        }
        case 'load-replies':
          this.toggleReplies(el.dataset.postId);
          break;
        case 'filter-author': {
          const author = el.dataset.author;
          this.authorFilter = this.authorFilter === author ? '' : author;
          this.activeRail = 'mail';
          this.renderAll();
          if (this.authorFilter) this.showToast(t('僅顯示來自 {name} 的郵件', { name: author }));
          break;
        }
        case 'clear-author-filter':
          this.authorFilter = '';
          this.topicFilter = null;
          this.renderMailList();
          break;
        case 'list-refresh':
          if (this.isMessagesFolder()) {
            window.TO_CONTENT?.forceRescrape();
            this.showToast(t('已重新同步私訊'));
            break;
          }
          this.requestMoreFeedPosts();
          window.TO_CONTENT?.forceRescrape();
          break;
        case 'list-filter':
          this.openDropdown(el, [
            { label: `${this.filterMode === 'all' ? '✓ ' : ''}${t('全部郵件')}`, onClick: () => { this.filterMode = 'all'; this.renderMailList(); } },
            { label: `${this.filterMode === 'unread' ? '✓ ' : ''}${t('僅顯示未讀取')}`, onClick: () => { this.filterMode = 'unread'; this.renderMailList(); } },
            { label: `${this.filterMode === 'media' ? '✓ ' : ''}${t('僅顯示含附件 (圖片/影片)')}`, onClick: () => { this.filterMode = 'media'; this.renderMailList(); } }
          ]);
          break;
        case 'list-sort':
          this.openDropdown(el, [
            { label: `${this.sortMode === 'default' ? '✓ ' : ''}${t('依原始時間順序')}`, onClick: () => { this.sortMode = 'default'; this.renderMailList(); } },
            { label: `${this.sortMode === 'likes' ? '✓ ' : ''}${t('依熱門度 (讚數)')}`, onClick: () => { this.sortMode = 'likes'; this.renderMailList(); } },
            { label: `${this.sortMode === 'replies' ? '✓ ' : ''}${t('依討論度 (回覆數)')}`, onClick: () => { this.sortMode = 'replies'; this.renderMailList(); } }
          ]);
          break;
        case 'load-more':
          this.requestMoreFeedPosts();
          break;
        case 'expand-sub-replies': {
          const replyId = el.dataset.replyId;
          const res = window.TO_PARSER?.triggerExpandSubReplies(replyId);
          if (res?.ok) {
            this.showToast(t('正在展開樓中樓回覆…'));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 450);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1300);
          } else {
            const replyObj = Array.from(this.repliesByPostId.values()).flat().find((r) => r.id === replyId);
            if (replyObj) {
              this.markOpenedFromFeed(replyObj.id);
              this.loadingRepliesId = replyObj.id;
              this.selectedPostId = replyObj.id;
              window.TO_PARSER?.navigateToPostDetail(replyObj);
              this.showToast(t('正在開啟子討論串…'));
            }
          }
          break;
        }
        case 'open-reply-thread': {
          const replyId = el.dataset.replyId;
          const replyObj = Array.from(this.repliesByPostId.values()).flat().find((r) => r.id === replyId);
          if (!replyObj) return;
          const inlineRes = window.TO_PARSER?.triggerExpandSubReplies(replyId);
          if (inlineRes?.ok) {
            this.showToast(t('正在展開子回覆…'));
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 500);
            setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1300);
            return;
          }
          this.markOpenedFromFeed(replyObj.id);
          this.loadingRepliesId = replyObj.id;
          this.selectedPostId = replyObj.id;
          window.TO_PARSER?.navigateToPostDetail(replyObj);
          this.showToast(t('正在開啟此留言的子回覆串…'));
          break;
        }
        case 'load-more-replies':
          window.TO_PARSER?.loadMoreReplies();
          this.showToast(t('正在載入更多回覆…'));
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 700);
          setTimeout(() => window.TO_CONTENT?.forceRescrape(), 1700);
          break;
        case 'copy-link': {
          const url = el.dataset.url;
          if (url && navigator.clipboard) {
            navigator.clipboard.writeText(url).then(() => this.showToast(t('已複製貼文連結'))).catch(() => {});
          }
          break;
        }
        case 'discard-compose':
          this.activeRail = 'mail';
          this.renderReadingPane();
          break;
        case 'save-draft':
          // GitHub's "Create" only pretends: nothing leaves the page.
          this.showToast(this.isGitHub() ? 'Issue draft saved' : t('已將草稿儲存至「草稿」資料夾'));
          break;
        case 'live-video-toggle': {
          e.stopPropagation();
          const videoKey = el.dataset.videoKey;
          const wrap = el.closest('.to-live-video');
          if (videoKey && wrap) this.startOrToggleLiveVideo(videoKey, wrap);
          break;
        }
        case 'live-video-mute': {
          e.stopPropagation();
          const videoKey = el.dataset.videoKey;
          const wrap = el.closest('.to-live-video');
          if (videoKey && wrap) this.toggleLiveVideoMute(videoKey, wrap);
          break;
        }
        case 'live-video-fullscreen': {
          e.stopPropagation();
          const wrap = el.closest('.to-live-video');
          if (wrap) this.toggleLiveVideoFullscreen(wrap);
          break;
        }
      }
    }

    openDropdown(anchorEl, items) {
      const rect = anchorEl.getBoundingClientRect();
      this.dropdown = {
        top: Math.min(window.innerHeight - 160, rect.bottom + 4),
        left: Math.min(window.innerWidth - 220, Math.max(8, rect.left)),
        items
      };
      this.renderDropdown();
    }

    showToast(msg) {
      if (!this.root) return;
      const el = this.root.querySelector('#to-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    renderAll() {
      if (!this.root) return;
      this._lastReadingFp = '';
      this._lastListFp = '';
      this._invalidateReadingLayers();
      const searchInput = this.root.querySelector('.to-search-input');
      if (searchInput) {
        searchInput.placeholder = this.isGitHub()
          ? 'Type / to search'
          : this.isGmail() ? t('搜尋郵件') : t('搜尋郵件、寄件者或主題...');
      }
      if (this.isGitHub()) {
        const { org, repo } = this.ghRepo();
        const crumb = this.root.querySelector('#to-gh-crumb');
        if (crumb) {
          setHtml(crumb, `<button data-action="menu-home">${escapeHtml(org)}</button><span>/</span><button class="repo" data-action="menu-home">${escapeHtml(repo)}</button>`);
        }
        const ghAvatar = this.root.querySelector('#to-gh-avatar');
        if (ghAvatar) {
          const acct = I18N.setting('accountEmail', this.settings.accountEmail);
          ghAvatar.textContent = (acct[0] || 'W').toUpperCase();
          ghAvatar.style.background = `hsl(${hashString(acct) % 360} 45% 42%)`;
        }
      }
      const avatar = this.root.querySelector('#to-gm-avatar');
      if (avatar) {
        const acct = I18N.setting('accountEmail', this.settings.accountEmail);
        avatar.textContent = (acct[0] || 'W').toUpperCase();
        avatar.title = `${t('Google 帳戶')}\n${acct}`;
      }
      const badge = this.root.querySelector('#to-status-badge');
      if (badge) {
        badge.textContent = this.bossMode ? t('工作模式 (Esc 返回)') : t('已同步');
        badge.classList.toggle('boss-on', this.bossMode);
      }
      this.renderRail();
      this.renderRibbon();
      this.renderFolders();
      this.renderMailList();
      this.renderReadingPane();
      this.renderModal();
      this.renderDropdown();
    }

    renderRail() {
      const rail = this.root.querySelector('#to-app-rail');
      if (!rail) return;
      if (this.isGitHub()) {
        // GitHub has no app rail; the repository tabs live in the ribbon row.
        setHtml(rail, '');
        return;
      }
      if (this.isGmail()) {
        // Gmail's right-hand side panel (Calendar / Keep / Tasks / Contacts).
        setHtml(rail, `
          <button class="to-rail-btn ${this.activeRail === 'calendar' ? 'active' : ''}" data-action="rail-switch" data-rail="calendar" title="${t('日曆')}">${GM.railCalendar}</button>
          <button class="to-rail-btn" data-action="select-folder" data-folder="hot" title="Keep">${GM.railKeep}</button>
          <button class="to-rail-btn ${this.activeRail === 'todo' ? 'active' : ''}" data-action="rail-switch" data-rail="todo" title="Tasks">${GM.railTasks}</button>
          <button class="to-rail-btn ${this.activeRail === 'contacts' ? 'active' : ''}" data-action="rail-switch" data-rail="contacts" title="${t('聯絡人')}">${GM.railContacts}</button>
          <div class="to-gm-rail-sep"></div>
          <button class="to-rail-btn" data-action="rail-switch" data-rail="apps" data-has-dropdown="1" title="${t('取得外掛程式')}">${GM.plus}</button>
        `);
        return;
      }
      setHtml(rail, `
        <button class="to-rail-btn ${this.activeRail === 'mail' ? 'active' : ''}" data-action="rail-switch" data-rail="mail" title="${t('郵件')}">${ICONS.mailRail}</button>
        <button class="to-rail-btn ${this.activeRail === 'calendar' ? 'active' : ''}" data-action="rail-switch" data-rail="calendar" title="${t('行事曆')}">${ICONS.calendarRail}</button>
        <button class="to-rail-btn" data-action="rail-switch" data-rail="boss" title="${t('Copilot / 老闆鍵 (Esc)')}">${ICONS.copilot}</button>
        <button class="to-rail-btn ${this.activeRail === 'contacts' ? 'active' : ''}" data-action="rail-switch" data-rail="contacts" title="${t('連絡人')}">${ICONS.peopleRail}</button>
        <button class="to-rail-btn ${this.activeRail === 'todo' ? 'active' : ''}" data-action="rail-switch" data-rail="todo" title="${t('To Do (已標記旗標)')}">${ICONS.todoRail}</button>
        <button class="to-rail-btn" data-action="select-folder" data-folder="hot" title="${t('重點討論')}">${ICONS.notesRail}</button>
        <button class="to-rail-btn" data-action="select-folder" data-folder="external" title="${t('OneDrive (含附件貼文)')}">${ICONS.cloudRail}</button>
        <div class="to-rail-spacer"></div>
        <button class="to-rail-btn" data-action="rail-switch" data-rail="apps" data-has-dropdown="1" title="${t('更多應用程式與設定')}">${ICONS.appsRail}</button>
      `);
    }

    renderRibbon() {
      const row = this.root.querySelector('#to-ribbon-row');
      if (!row) return;
      const sel = this.getSelectedPost();
      const hasSel = Boolean(sel);
      const isFlagged = sel && !this.bossMode && this.flaggedIds.has(sel.id);

      if (this.isGitHub()) {
        // Repository navigation: Code / Issues / Pull requests (active) / Actions …
        const open = this.bossMode
          ? this.bossList().filter((m) => this.ghState(m) === 'open').length
          : this.feedOrder.filter((id) => !this.deletedIds.has(id)).length;
        const tab = (icon, label, opts = {}) => `
          <button class="to-gh-tab ${opts.active ? 'active' : ''}" data-action="${opts.action || 'menu-home'}" ${opts.attrs || ''}>
            ${icon}<span>${label}</span>${opts.count ? `<span class="to-gh-counter">${opts.count}</span>` : ''}
          </button>`;
        setHtml(row, `
          <nav class="to-gh-tabs">
            ${tab(GH.code, 'Code', { action: 'menu-file', attrs: 'data-has-dropdown="1"' })}
            ${tab(GH.issue, 'Issues', { action: 'select-folder', attrs: 'data-folder="hot"', count: this.bossMode ? 37 : (this.flaggedIds.size || '') })}
            ${tab(GH.pr, 'Pull requests', { active: true, action: 'select-folder', attrs: 'data-folder="inbox"', count: open || '' })}
            ${tab(GH.discussion, 'Discussions', { action: 'open-messages' })}
            ${tab(GH.play, 'Actions', { action: 'list-refresh' })}
            ${tab(GH.table, 'Projects', { action: 'rail-switch', attrs: 'data-rail="calendar"', count: 3 })}
            ${tab(GH.book, 'Wiki', { action: 'menu-help' })}
            ${tab(GH.shield, 'Security', { action: 'boss-toggle' })}
            ${tab(GH.graph, 'Insights', { action: 'select-folder', attrs: 'data-folder="trending"' })}
            ${tab(GH.gear, 'Settings', { action: 'menu-view', attrs: 'data-has-dropdown="1"' })}
          </nav>
        `);
        return;
      }

      setHtml(row, `
        <div class="to-ribbon">
          <div class="to-new-mail-group">
            <button class="to-new-mail-btn" data-action="new-mail">${ICONS.compose}<span>${t('新郵件')}</span></button>
            <button class="to-new-mail-caret" data-action="new-mail-menu" data-has-dropdown="1" title="${t('更多選項')}">${ICONS.caretDown}</button>
          </div>
          <div class="to-ribbon-sep"></div>
          <button class="to-ribbon-btn" data-action="delete-selected" ${hasSel ? '' : 'disabled'} title="${this.activeFolder === 'deleted' ? t('還原項目') : t('刪除 / 隱藏此貼文')}">${ICONS.trash}</button>
          <button class="to-ribbon-btn" data-action="delete-selected" ${hasSel ? '' : 'disabled'} title="${t('封存')}">${ICONS.archive}</button>
          <button class="to-ribbon-btn" data-action="mark-read-toggle" title="${t('清理')}">${ICONS.sweep}</button>
          <div class="to-ribbon-sep"></div>
          <button class="to-ribbon-btn" data-action="load-replies" data-post-id="${sel?.id || ''}" ${hasSel && !this.bossMode ? '' : 'disabled'} title="${t('展開回覆串')}">${ICONS.reply}</button>
          <button class="to-ribbon-btn" data-action="repost-post" data-post-id="${sel?.id || ''}" ${hasSel && !this.bossMode ? '' : 'disabled'} title="${t('轉寄 / 轉發')}">${ICONS.forward}</button>
          <div class="to-ribbon-sep"></div>
          <button class="to-ribbon-btn" data-action="quick-steps" data-has-dropdown="1">${ICONS.bolt}<span>${t('快速步驟')}</span>${ICONS.caretDown}</button>
          <div class="to-ribbon-sep"></div>
          <button class="to-ribbon-btn" data-action="mark-read-toggle">${ICONS.markRead}<span>${hasSel ? t('已讀取/未讀取') : t('全部標記為已讀取')}</span></button>
          <button class="to-ribbon-btn ${isFlagged ? 'active' : ''}" data-action="flag-selected" data-post-id="${sel?.id || ''}" ${hasSel && !this.bossMode ? '' : 'disabled'} title="${t('標記旗標')}">${isFlagged ? ICONS.flagFilled : ICONS.flag}</button>
          <div class="to-ribbon-sep"></div>
          <button class="to-ribbon-btn" data-action="list-refresh" title="${t('同步最新郵件')}">${ICONS.refresh}<span>${t('同步')}</span></button>
        </div>
        <button class="to-copilot-orb ${this.bossMode ? 'boss-active' : ''}" data-action="boss-toggle" title="${t('Copilot / 老闆鍵 (Esc)')}">
          ${ICONS.copilot}
        </button>
      `);
    }

    renderFolders() {
      const pane = this.root.querySelector('#to-folder-pane');
      if (!pane) return;
      pane.classList.toggle('collapsed', this.folderCollapsed);

      const allActive = this.feedOrder
        .map((id) => this.feedPosts.get(id))
        .filter((p) => p && !this.deletedIds.has(p.id));

      const unreadCount = this.bossMode
        ? this.bossList().filter((m) => m.unread).length
        : allActive.filter((p) => !this.readIds.has(p.id)).length;
      const mediaCount = this.bossMode ? 142 : allActive.filter((p) => p.hasMedia || p.linkCards.length > 0).length;
      const hotCount = this.bossMode ? 18 : allActive.filter((p) => this.flaggedIds.has(p.id) || p.likeCountNum >= 100 || p.hasReplyCountNum >= 20).length;
      const delCount = this.bossMode ? 6 : this.deletedIds.size;
      const accountLabel = escapeHtml(I18N.setting('accountEmail', this.settings.accountEmail));

      if (this.isGitHub()) {
        const onMail = this.activeRail === 'mail';
        const { org } = this.ghRepo();
        const item = (opts) => `
          <button class="to-folder-item ${opts.active ? 'active' : ''}" data-action="${opts.action}" ${opts.attrs || ''}>
            ${opts.icon}
            <span class="to-folder-name">${opts.label}</span>
            <span class="to-folder-count">${opts.count || ''}</span>
          </button>`;
        const folder = (id) => `data-folder="${id}"`;
        const repos = ['web-platform', 'design-system', 'payments-service', 'infra-terraform', 'mobile-app'];
        setHtml(pane, `
          <div class="to-gh-side-title">Pull requests</div>
          ${item({ label: 'Review requests', icon: GH.eye, action: 'select-folder', attrs: folder('inbox'), active: onMail && this.activeFolder === 'inbox', count: unreadCount })}
          ${item({ label: 'Assigned', icon: GH.person, action: 'rail-switch', attrs: 'data-rail="todo"', active: this.activeRail === 'todo', count: this.bossMode ? 4 : this.flaggedIds.size })}
          ${item({ label: 'Participating', icon: GH.comment, action: 'select-folder', attrs: folder('hot'), active: onMail && this.activeFolder === 'hot', count: hotCount })}
          ${item({ label: 'Created', icon: GH.pr, action: 'select-folder', attrs: folder('sent'), active: onMail && this.activeFolder === 'sent' })}
          ${item({ label: 'With attachments', icon: GH.diff, action: 'select-folder', attrs: folder('external'), active: onMail && this.activeFolder === 'external', count: mediaCount })}
          ${item({ label: 'Closed', icon: GH.prClosed, action: 'select-folder', attrs: folder('deleted'), active: onMail && this.activeFolder === 'deleted', count: delCount })}
          ${this.bossMode ? '' : `
          <div class="to-gh-side-title">Activity</div>
          ${item({ label: 'Mentioned', icon: GH.mention, action: 'select-folder', attrs: folder('trending'), active: onMail && this.activeFolder === 'trending', count: this.sidebarTrending.length })}
          ${item({ label: 'Suggested reviewers', icon: GH.star, action: 'select-folder', attrs: folder('suggested'), active: onMail && this.activeFolder === 'suggested', count: this.sidebarSuggested.length })}
          ${item({ label: 'Discussions', icon: GH.discussion, action: 'open-messages', active: onMail && this.activeFolder === 'messages', count: this.dmConversations.filter((c) => c.unread).length })}`}
          <div class="to-gh-side-title">Repositories</div>
          ${repos.map((r, i) => `
            <button class="to-folder-item to-gh-repo" data-action="${i ? 'boss-toggle' : 'select-folder'}" ${i ? '' : folder('inbox')}>
              <span class="to-gh-repo-avatar">${escapeHtml(org[0] || 'a')}</span>
              <span class="to-folder-name">${escapeHtml(org)}/${r}</span>
            </button>`).join('')}
        `);
        return;
      }

      if (this.isGmail()) {
        const onMail = this.activeRail === 'mail';
        const nav = (opts) => `
          <button class="to-folder-item ${opts.active ? 'active' : ''} ${opts.bold ? 'bold' : ''}" data-action="${opts.action}" ${opts.attrs || ''}>
            ${opts.icon}
            <span class="to-folder-name">${opts.label}</span>
            <span class="to-folder-count">${opts.count || ''}</span>
          </button>`;
        const folder = (id) => `data-folder="${id}"`;
        setHtml(pane, `
          <button class="to-gm-compose" data-action="new-mail">${GM.pencil}<span>${t('撰寫')}</span></button>
          ${nav({ label: t('收件匣'), icon: GM.inbox, action: 'select-folder', attrs: folder('inbox'), active: onMail && this.activeFolder === 'inbox', count: unreadCount, bold: unreadCount > 0 })}
          ${nav({ label: t('已加星號'), icon: GM.star, action: 'rail-switch', attrs: 'data-rail="todo"', active: this.activeRail === 'todo' })}
          ${nav({ label: t('已延後'), icon: GM.clock, action: 'select-folder', attrs: folder('hot'), active: onMail && this.activeFolder === 'hot' })}
          ${nav({ label: t('寄件備份', { ctx: 'gmail' }), icon: GM.send, action: 'select-folder', attrs: folder('sent'), active: onMail && this.activeFolder === 'sent' })}
          ${nav({ label: t('草稿'), icon: GM.draft, action: 'new-mail', active: this.activeRail === 'compose', count: 1 })}
          ${nav({ label: t('垃圾桶'), icon: GM.trash, action: 'select-folder', attrs: folder('deleted'), active: onMail && this.activeFolder === 'deleted', count: delCount })}
          <div class="to-gm-labels-head"><span>${t('標籤')}</span><button class="to-gm-iconbtn small" data-action="menu-view" data-has-dropdown="1" title="${t('建立新標籤')}">${GM.plus}</button></div>
          ${nav({ label: t('01_重點追蹤'), icon: GM.labelDot('#f28b82'), action: 'select-folder', attrs: folder('hot'), count: hotCount })}
          ${nav({ label: t('02_專案通知'), icon: GM.labelDot('#fdcfe8'), action: 'select-folder', attrs: folder('external'), active: onMail && this.activeFolder === 'external', count: mediaCount })}
          ${this.bossMode ? '' : nav({ label: t('03_最新趨勢話題'), icon: GM.labelDot('#aecbfa'), action: 'select-folder', attrs: folder('trending'), active: onMail && this.activeFolder === 'trending', count: this.sidebarTrending.length })}
          ${this.bossMode ? '' : nav({ label: t('04_追蹤建議'), icon: GM.labelDot('#a8dab5'), action: 'select-folder', attrs: folder('suggested'), active: onMail && this.activeFolder === 'suggested', count: this.sidebarSuggested.length })}
          ${this.bossMode ? '' : nav({ label: t('05_即時通訊 (私訊)'), icon: GM.labelDot('#f6aea9'), action: 'open-messages', active: onMail && this.activeFolder === 'messages', count: this.dmConversations.filter((c) => c.unread).length })}
          ${nav({ label: '99_noreply', icon: GM.labelDot('#8ab4f8'), action: 'boss-toggle', count: 5 })}
        `);
        return;
      }

      setHtml(pane, `
        <div class="to-folder-section-title">${ICONS.caretDown}<span>${t('我的最愛')}</span></div>
        <button class="to-folder-item ${this.activeFolder === 'inbox' && this.activeRail === 'mail' ? 'active' : ''}" data-action="select-folder" data-folder="inbox">
          ${ICONS.inbox}
          <span class="to-folder-name">${t('收件匣')}</span>
          <span class="to-folder-count">${unreadCount || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'sent' ? 'active' : ''}" data-action="select-folder" data-folder="sent">
          ${ICONS.sent}
          <span class="to-folder-name">${t('寄件備份')}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'deleted' ? 'active' : ''}" data-action="select-folder" data-folder="deleted">
          ${ICONS.trash}
          <span class="to-folder-name">${t('已刪除的項目')}</span>
          <span class="to-folder-count">${delCount || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'hot' ? 'active' : ''}" data-action="select-folder" data-folder="hot">
          ${ICONS.folder}
          <span class="to-folder-name">${t('01_重點追蹤')}</span>
          <span class="to-folder-count">${hotCount || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'external' ? 'active' : ''}" data-action="select-folder" data-folder="external">
          ${ICONS.folderPink}
          <span class="to-folder-name">${t('02_專案通知')}</span>
          <span class="to-folder-count">${mediaCount || ''}</span>
        </button>
        ${this.bossMode ? '' : `
        <button class="to-folder-item ${this.activeFolder === 'trending' ? 'active' : ''}" data-action="select-folder" data-folder="trending">
          ${ICONS.folder}
          <span class="to-folder-name">${t('03_最新趨勢話題')}</span>
          <span class="to-folder-count">${this.sidebarTrending.length || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'suggested' ? 'active' : ''}" data-action="select-folder" data-folder="suggested">
          ${ICONS.folder}
          <span class="to-folder-name">${t('04_追蹤建議')}</span>
          <span class="to-folder-count">${this.sidebarSuggested.length || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'messages' ? 'active' : ''}" data-action="open-messages">
          ${ICONS.inbox}
          <span class="to-folder-name">${t('05_即時通訊 (私訊)')}</span>
          <span class="to-folder-count">${this.dmConversations.filter((c) => c.unread).length || ''}</span>
        </button>`}

        <div class="to-folder-divider"></div>

        <div class="to-folder-section-title">${ICONS.caretDown}<span title="${accountLabel}">${accountLabel}</span></div>
        <button class="to-folder-item ${this.activeFolder === 'inbox' && this.activeRail === 'mail' ? 'active' : ''}" data-action="select-folder" data-folder="inbox">
          ${ICONS.inbox}
          <span class="to-folder-name">${t('收件匣')}</span>
          <span class="to-folder-count">${unreadCount || ''}</span>
        </button>
        <button class="to-folder-item ${this.activeRail === 'compose' ? 'active' : ''}" data-action="new-mail">
          ${ICONS.draft}
          <span class="to-folder-name">${t('草稿')}</span>
          <span class="to-folder-count muted">[1]</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'sent' ? 'active' : ''}" data-action="select-folder" data-folder="sent">
          ${ICONS.sent}
          <span class="to-folder-name">${t('寄件備份')}</span>
        </button>
        <button class="to-folder-item ${this.activeFolder === 'deleted' ? 'active' : ''}" data-action="select-folder" data-folder="deleted">
          ${ICONS.trash}
          <span class="to-folder-name">${t('已刪除的項目')}</span>
          <span class="to-folder-count">${delCount || ''}</span>
        </button>
        <button class="to-folder-item" data-action="boss-toggle">
          ${ICONS.folder}
          <span class="to-folder-name">${t('00_系統公告')}</span>
          <span class="to-folder-count muted">5</span>
        </button>
      `);
    }

    renderMailList() {
      const header = this.root.querySelector('#to-list-header');
      const scrollEl = this.root.querySelector('#to-list-scroll');
      if (!header || !scrollEl) return;

      const folderTitles = {
        inbox: t('收件匣'),
        external: t('02_專案通知'),
        hot: t('01_重點追蹤'),
        trending: t('03_最新趨勢話題'),
        suggested: t('04_追蹤建議'),
        messages: t('05_即時通訊 (私訊)'),
        sent: t('寄件備份'),
        deleted: t('已刪除的項目')
      };
      const titleText =
        this.activeRail === 'todo' ? t('已標記旗標') :
        this.activeRail === 'contacts' ? t('聯絡人清單') :
        this.authorFilter ? `@${this.authorFilter}` :
        this.topicFilter ? `# ${this.topicFilter.label}` :
        folderTitles[this.activeFolder] || t('收件匣');

      setHtml(header, this.isGitHub() ? this.buildGitHubHeaderHtml(titleText) : this.isGmail() ? this.buildGmailHeaderHtml(titleText) : `
        <div class="to-list-title-wrap">
          <span class="to-list-title">${escapeHtml(titleText)}</span>
          ${ICONS.star}
          ${this.authorFilter || this.topicFilter ? `<button class="to-outline-btn" data-action="clear-author-filter" style="height:22px;font-size:11px">${t('全部')}</button>` : ''}
        </div>
        <div class="to-list-actions">
          <button class="to-icon-btn" data-action="list-refresh" title="${t('載入最新/更多郵件')}">${ICONS.refresh}</button>
          <button class="to-icon-btn ${this.filterMode !== 'all' ? 'active' : ''}" data-action="list-filter" data-has-dropdown="1" title="${t('篩選郵件')}">${ICONS.filter}</button>
          <button class="to-icon-btn ${this.sortMode !== 'default' ? 'active' : ''}" data-action="list-sort" data-has-dropdown="1" title="${t('排序方式')}">${ICONS.sort}</button>
        </div>
      `);

      if (this.isMessagesFolder()) {
        const q = this.searchQuery.toLowerCase();
        const items = q
          ? this.dmConversations.filter((c) => `${c.name} ${c.preview}`.toLowerCase().includes(q))
          : this.dmConversations;

        if (!items.length) {
          setHtml(scrollEl, `
            <div class="to-empty-list">
              <div>${this.dmConversations.length ? t('沒有符合搜尋條件的私訊對話') : t('正在同步私訊對話清單…')}</div>
              <div style="margin-top:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
                <button class="to-outline-btn" data-action="list-refresh">${t('重新同步')}</button>
                <button class="to-outline-btn" data-action="toggle-raw-dm">${t('切換原版私訊檢視')}</button>
              </div>
            </div>
          `);
          return;
        }

        patchKeyedChildren(scrollEl, items.map((c) => {
          const isSelected = c.id === this.dmActiveConvId || (!this.dmActiveConvId && c.active);
          if (this.isGmail()) {
            return {
              key: `dm:${c.id}`,
              html: `
                <div class="to-mail-row to-gm-row ${c.unread ? 'unread' : ''} ${isSelected ? 'selected' : ''}" data-action="select-dm" data-dm-id="${escapeHtml(c.id)}">
                  <span class="to-gm-row-icons">
                    <span class="to-gm-cb">${GM.checkbox}</span>
                    <span class="to-gm-imp">${GM.important}</span>
                  </span>
                  <span class="to-mail-sender">${escapeHtml(c.name)}</span>
                  <span class="to-gm-snippet"><span class="to-gm-subject">${t('即時訊息')}</span><span class="to-gm-preview"> - ${escapeHtml(c.preview)}</span></span>
                  <span class="to-mail-badges"></span>
                  <span class="to-mail-time">${escapeHtml(c.timeLabel)}</span>
                </div>
              `
            };
          }
          return {
            key: `dm:${c.id}`,
            html: `
              <div class="to-mail-row ${c.unread ? 'unread' : ''} ${isSelected ? 'selected' : ''}" data-action="select-dm" data-dm-id="${escapeHtml(c.id)}">
                <div class="to-mail-chevron">${ICONS.caretRight}</div>
                <div class="to-mail-content">
                  <div class="to-mail-top">
                    <span class="to-mail-sender">${escapeHtml(c.name)}</span>
                  </div>
                  <div class="to-mail-mid">
                    <span class="to-mail-subject">${t('Re: {name} 的訊息', { name: escapeHtml(c.name) })}</span>
                    <span class="to-mail-time">${escapeHtml(c.timeLabel)}</span>
                  </div>
                  <div class="to-mail-preview">${escapeHtml(c.preview)}</div>
                </div>
              </div>
            `
          };
        }));
        return;
      }

      if (this.isSideFolder()) {
        const items = this.getSideItems();
        if (!items.length) {
          setHtml(scrollEl, `
            <div class="to-empty-list">
              <div>${this.activeFolder === 'trending' ? t('尚未同步到趨勢話題') : t('尚未同步到追蹤建議')}</div>
              <div style="margin-top:8px;font-size:12px;color:var(--to-text-muted)">${t('請回到「收件匣」首頁並將視窗放寬，Threads 才會載入右側資訊')}</div>
            </div>
          `);
          return;
        }
        patchKeyedChildren(scrollEl, items.map((it) => {
          const isSelected = it.id === this.selectedSideId;
          const sender = it.kind === 'trending' ? it.title : it.username;
          const subject = it.kind === 'trending' ? it.summary : (it.displayName || it.username);
          const preview = it.kind === 'trending' ? '' : it.bio;
          const meta = it.kind === 'trending' ? it.countLabel : (it.isFollowing ? t('追蹤中') : it.followersLabel);
          return {
            key: it.id,
            html: `
              <div class="to-mail-row ${isSelected ? 'selected' : ''}" data-action="select-side" data-side-id="${escapeHtml(it.id)}">
                <div class="to-mail-chevron">${ICONS.caretRight}</div>
                <div class="to-mail-content">
                  <div class="to-mail-top">
                    <span class="to-mail-sender">${escapeHtml(sender)}</span>
                  </div>
                  <div class="to-mail-mid">
                    <span class="to-mail-subject">${escapeHtml(subject)}</span>
                    <span class="to-mail-time">${escapeHtml(meta)}</span>
                  </div>
                  ${preview ? `<div class="to-mail-preview">${escapeHtml(preview)}</div>` : ''}
                </div>
              </div>
            `
          };
        }));
        return;
      }

      if (this.activeRail === 'contacts' && !this.bossMode) {
        const authors = new Map();
        for (const id of this.feedOrder) {
          const p = this.feedPosts.get(id);
          if (!p) continue;
          authors.set(p.author, (authors.get(p.author) || 0) + 1);
        }
        const entries = Array.from(authors.entries());
        setHtml(scrollEl, entries.length
          ? entries.map(([name, cnt]) => `
              <div class="to-mail-row" data-action="filter-author" data-author="${escapeHtml(name)}">
                <div class="to-reply-avatar" style="background:${this.feedPosts.get(this.feedOrder.find(i => this.feedPosts.get(i)?.author === name))?.avatarColor || '#1b4d7a'}">${escapeHtml((name[0] || 'U').toUpperCase())}</div>
                <div class="to-mail-content">
                  <div class="to-mail-top">
                    <span class="to-mail-sender">${escapeHtml(name)}</span>
                    <span class="to-mail-time">${t('{n} 封', { n: cnt })}</span>
                  </div>
                  <div class="to-mail-preview">${escapeHtml(name)}@threads.mail</div>
                </div>
              </div>
            `).join('')
          : `<div class="to-empty-list">${t('尚未同步到任何聯絡人')}</div>`);
        return;
      }

      const posts = this.getVisiblePosts();
      if (!posts.length) {
        setHtml(scrollEl, `
          <div class="to-empty-list">
            <div>${this.isGitHub()
              ? (this.feedOrder.length === 0 ? 'Loading pull requests…' : 'No results matched your search.')
              : (this.feedOrder.length === 0 ? t('正在從伺服器同步郵件中…') : t('此資料夾目前沒有符合條件的郵件'))}</div>
            <div style="margin-top:12px">
              <button class="to-load-more-btn" data-action="load-more">${this.isGitHub() ? 'Reload' : t('重新同步 / 載入更多')}</button>
            </div>
          </div>
        `);
        return;
      }

      const bucketsOrder = ['今天', '昨天', '本週', '更早'];
      const normBucket = (p) => (bucketsOrder.includes(p.bucket) ? p.bucket : '今天');

      // groups: [{ bucket, items }]
      let groups;
      if (!this.bossMode && this.sortMode === 'default') {
        // Feed order ("stack"): Threads' For-you feed isn't chronological, so
        // fixed date buckets would insert newly loaded posts into the top
        // groups and shove the whole list around. Keep feed order and start a
        // new header only when the bucket changes, so new posts append at the end.
        groups = [];
        for (const p of posts) {
          const b = normBucket(p);
          const last = groups[groups.length - 1];
          if (last && last.bucket === b) last.items.push(p);
          else groups.push({ bucket: b, items: [p] });
        }
      } else {
        const grouped = new Map(bucketsOrder.map((b) => [b, []]));
        for (const p of posts) grouped.get(normBucket(p)).push(p);
        groups = bucketsOrder
          .map((b) => ({ bucket: b, items: grouped.get(b) }))
          .filter((g) => g.items.length);
      }

      const selectedId = this.bossMode ? this.bossSelectedId : this.selectedPostId;
      const isOffHome = !this.bossMode && Boolean(window.TO_PARSER && !window.TO_PARSER.isOnHomeFeed());
      const blocks = [];

      if (isOffHome) {
        blocks.push({
          key: 'banner',
          html: `
          <div class="to-subpage-banner">
            <span>${this.isGitHub() ? 'You are viewing a single pull request' : t('目前位於單一討論串／子頁面')}</span>
            <button class="to-subpage-btn" data-action="go-home-feed">${this.isGitHub() ? 'View all pull requests' : t('返回收件匣載入全部')}</button>
          </div>
        `
        });
      }

      const gmail = this.isGmail();
      const github = this.isGitHub();
      for (const { bucket: bucketName, items } of groups) {
        // Gmail's inbox and GitHub's pull-request list have no date group headers.
        if (!gmail && !github) {
          // Keyed by the first post of the group so the header node survives appends.
          blocks.push({
            key: `h:${bucketName}:${items[0].id}`,
            html: `<div class="to-bucket-header">${ICONS.caretDown}<span>${t(bucketName)}</span></div>`
          });
        }

        for (const p of items) {
          if (github) {
            blocks.push({ key: `p:${p.id}`, html: this.buildGitHubRowHtml(p, p.id === selectedId) });
            continue;
          }
          if (gmail) {
            blocks.push({ key: `p:${p.id}`, html: this.buildGmailRowHtml(p, p.id === selectedId) });
            continue;
          }
          const isUnread = p.isBossMock ? Boolean(p.unread) : !this.readIds.has(p.id);
          const isSelected = p.id === selectedId;
          const isFlagged = !p.isBossMock && this.flaggedIds.has(p.id);
          const subject = this.formatSubject(p);

          blocks.push({
            key: `p:${p.id}`,
            html: `
            <div class="to-mail-row ${isUnread ? 'unread' : ''} ${isSelected ? 'selected' : ''}" data-action="select-mail" data-post-id="${escapeHtml(p.id)}">
              <div class="to-mail-chevron">${ICONS.caretRight}</div>
              <div class="to-mail-content">
                <div class="to-mail-top">
                  <span class="to-mail-sender">${escapeHtml(p.author)}</span>
                  <span class="to-mail-badges">
                    ${p.hasMedia ? ICONS.clip : ''}
                    ${isFlagged ? ICONS.flagFilled : ''}
                  </span>
                </div>
                <div class="to-mail-mid">
                  <span class="to-mail-subject">${escapeHtml(subject)}</span>
                  <span class="to-mail-time">${escapeHtml(p.timeLabel)}</span>
                </div>
                <div class="to-mail-preview">${escapeHtml(p.preview)}</div>
              </div>
            </div>
          `
          });
        }
      }

      if (!this.bossMode) {
        blocks.push({
          key: 'footer',
          html: `
          <div class="to-list-footer">
            <button class="to-load-more-btn" data-action="${isOffHome ? 'go-home-feed' : 'load-more'}">
              ${
                this.isGitHub()
                  ? (this.loadingMore ? 'Loading…' : isOffHome ? 'Back to all pull requests' : 'Load more pull requests')
                  : this.loadingMore
                    ? t('正在從伺服器同步更多郵件…')
                    : isOffHome
                      ? t('返回「收件匣」載入其他郵件')
                      : t('載入更多郵件')
              }
            </button>
          </div>
        `
        });
      }

      // Patch rows in place instead of rewriting innerHTML: appended posts are
      // just inserted at the end, so scroll position / momentum is untouched.
      patchKeyedChildren(scrollEl, blocks);
    }

    renderReadingPane() {
      const pane = this.root.querySelector('#to-reading-pane');
      if (!pane) return;

      if (this.activeRail === 'calendar') {
        const fp = 'rail:calendar';
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;
        this._invalidateReadingLayers();
        this.stopActiveLiveVideo();
        pane.classList.remove('empty-wallpaper');
        const items = window.TO_FAKE_CALENDAR || [];
        pane.innerHTML = `
          <div class="to-reading-card">
            <div class="to-reading-subject-bar">
              <div class="to-reading-subject">${t('今日行事曆排程 — {date}', { date: new Date().toLocaleDateString(I18N.locale, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }) })}</div>
            </div>
            <div class="to-calendar-view">
              ${items.map((ev) => `
                <div class="to-cal-item">
                  <div class="to-cal-bar" style="background:${ev.color}"></div>
                  <div>
                    <div style="font-size:12px;color:var(--to-text-muted)">${escapeHtml(ev.time)}</div>
                    <div style="font-size:14.5px;font-weight:600;margin:2px 0">${escapeHtml(ev.title)}</div>
                    <div style="font-size:12.5px;color:var(--to-text-secondary)">${escapeHtml(ev.location)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        return;
      }

      if (this.activeRail === 'compose') {
        const fp = 'rail:compose';
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;
        this._invalidateReadingLayers();
        this.stopActiveLiveVideo();
        pane.classList.remove('empty-wallpaper');
        if (this.isGitHub()) {
          // GitHub: a "new issue" form instead of a mail draft. Nothing is sent anywhere.
          pane.innerHTML = `
            <div class="to-reading-card">
              <div class="to-reading-subject-bar">
                <div class="to-reading-subject">Create new issue</div>
                <div class="to-gh-prhead"><span class="to-gh-prhead-text">in <b>${escapeHtml(this.ghRepo().full)}</b></span></div>
              </div>
              <div class="to-compose-view to-gh-issue-form">
                <label class="to-gh-field-label">Add a title <span>*</span></label>
                <input class="to-gh-input" type="text" placeholder="Title" />
                <label class="to-gh-field-label">Add a description</label>
                <textarea class="to-compose-textarea to-gh-input" placeholder="Type your description here…"></textarea>
                <div class="to-gh-merge-actions">
                  <button class="to-gh-btn" data-action="discard-compose">Cancel</button>
                  <button class="to-gh-btn primary" data-action="save-draft">Create</button>
                </div>
              </div>
            </div>
          `;
          return;
        }
        pane.innerHTML = `
          <div class="to-reading-card">
            <div class="to-reading-subject-bar" style="display:flex;justify-content:space-between;align-items:center">
              <div class="to-reading-subject">${t('新郵件草稿')}</div>
              <div style="display:flex;gap:8px">
                <button class="to-outline-btn" data-action="save-draft">${t('儲存草稿')}</button>
                <button class="to-outline-btn" data-action="discard-compose">${t('關閉')}</button>
              </div>
            </div>
            <div class="to-compose-view">
              <div class="to-compose-field"><label>${t('收件者')}</label><input type="text" placeholder="${t('輸入收件者信箱...')}" /></div>
              <div class="to-compose-field"><label>${t('副本')}</label><input type="text" placeholder="${t('選填')}" /></div>
              <div class="to-compose-field"><label>${t('主旨')}</label><input type="text" placeholder="${t('新增主旨')}" /></div>
              <textarea class="to-compose-textarea" placeholder="${t('在此輸入郵件內容或工作筆記...')}"></textarea>
            </div>
          </div>
        `;
        return;
      }

      if (this.isMessagesFolder()) {
        const activeConv = this.dmConversations.find((c) => c.id === this.dmActiveConvId) ||
          this.dmConversations.find((c) => c.active) || null;
        const title = this.dmActiveTitle || activeConv?.name || t('即時通訊 (私訊)');
        const isRevealed = !this.settings.blurMedia || this.revealedMediaIds.has(`dm:${this.dmActiveConvId || 'default'}`);
        const fp = JSON.stringify({
          mode: 'dm',
          id: this.dmActiveConvId,
          title,
          msgs: this.dmMessages,
          comp: this.dmHasComposer,
          rev: isRevealed,
          files: this.dmPendingFiles
        });
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;

        const recipient = escapeHtml(I18N.setting('recipientName', this.settings.recipientName));
        const dmRevealKey = `dm:${this.dmActiveConvId || 'default'}`;
        const hasImages = this.dmMessages.some((m) => m.images?.length || m.sharedPost?.images?.length);
        const blurClass = isRevealed ? '' : `blurred ${this.settings.hoverPeek ? 'hover-peek' : ''}`;

        const messagesHtml = !this.dmMessages.length ? `
          <div class="to-sender-card" style="text-align:center;color:var(--to-text-muted);padding:32px 18px">
            <div>${this.dmActiveConvId ? t('尚未讀取到訊息內容（或對話尚未載入）') : t('請從左側清單選擇一則私訊對話')}</div>
            <div style="margin-top:10px;font-size:12px">${t('若 Threads 要求輸入端對端加密 PIN 碼，請先點右上角「原版私訊」解鎖後再返回。')}</div>
          </div>
        ` : this.dmMessages.map((m) => `
          <div class="to-dm-msg-card ${m.isMine ? 'mine' : 'theirs'}">
            <div class="to-dm-msg-meta">
              <span class="to-dm-msg-sender">${m.isMine ? recipient : escapeHtml(title)}</span>
              ${m.timeLabel ? `<span class="to-dm-msg-time">${escapeHtml(m.timeLabel)}</span>` : ''}
            </div>
            ${m.text ? `<div class="to-dm-msg-text">${linkifyText(m.text)}</div>` : ''}
            ${m.sharedPost ? `
              <div class="to-quoted-card" style="margin-top:6px">
                <div class="to-quoted-meta" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <span>${t('轉寄貼文')}${m.sharedPost.author ? ` · <strong>${escapeHtml(m.sharedPost.author)}</strong>` : ''}</span>
                  ${m.sharedPost.url
                    ? `<a href="${escapeHtml(m.sharedPost.url)}" target="_blank" rel="noopener noreferrer">${t('開啟原貼文 ↗')}</a>`
                    : (m.sharedPost.cardId ? `<button type="button" class="to-outline-btn" style="height:22px;font-size:11px" data-action="open-dm-shared" data-card-id="${escapeHtml(m.sharedPost.cardId)}">${t('開啟原貼文')}</button>` : '')
                  }
                </div>
                ${m.sharedPost.text ? `<div class="to-dm-msg-text">${linkifyText(m.sharedPost.text)}</div>` : ''}
                ${m.sharedPost.images?.length ? `
                  <div class="to-media-grid" style="margin-top:8px">
                    ${m.sharedPost.images.map((img) => `
                      <div class="to-media-item ${blurClass}"
                           data-action="toggle-reveal-media"
                           data-post-id="${escapeHtml(dmRevealKey)}">
                        ${mediaCanvas(img.src, img.alt || t('圖片附件'))}
                        <span class="to-media-unavailable">${t('圖片未載入，請切換原版私訊')}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            ` : ''}
            ${m.images?.length ? `
              <div class="to-media-grid" style="margin-top:8px">
                ${m.images.map((img) => `
                  <div class="to-media-item ${blurClass}"
                       data-action="toggle-reveal-media"
                       data-post-id="${escapeHtml(dmRevealKey)}">
                    ${mediaCanvas(img.src, img.alt || t('圖片附件'))}
                    <span class="to-media-unavailable">${t('圖片未載入，請切換原版私訊')}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `).join('');

        const attachHtml = this.dmPendingFiles.length
          ? `<span>${ICONS.clip} ${t('已附加 {n} 個檔案：{names}（按「傳送」即可送出）', { n: this.dmPendingFiles.length, names: escapeHtml(I18N.list(this.dmPendingFiles)) })}</span>`
          : '';

        // Reuse existing DM card & textarea so background scrapes never interrupt IME typing.
        const existingCard = pane.querySelector('.to-dm-reading-card');
        if (existingCard) {
          const subjEl = existingCard.querySelector('.to-reading-subject');
          if (subjEl) subjEl.textContent = `Re: ${title}`;
          const imgBtn = existingCard.querySelector('#to-dm-toggle-img-btn');
          if (imgBtn) {
            imgBtn.style.display = hasImages ? '' : 'none';
            imgBtn.dataset.postId = dmRevealKey;
            imgBtn.textContent = isRevealed ? t('隱藏圖片') : t('顯示圖片');
          }
          const dmScroll = existingCard.querySelector('.to-dm-scroll');
          const dmPreviews = dmScroll ? paintedMedia(dmScroll) : [];
          if (dmScroll && setHtml(dmScroll, messagesHtml)) {
            dmScroll.scrollTop = dmScroll.scrollHeight;
          }
          paintMediaCanvases(dmScroll, loadedImages(), dmPreviews);
          const attachBar = existingCard.querySelector('#to-dm-attach-bar');
          if (attachBar) {
            attachBar.style.display = attachHtml ? 'flex' : 'none';
            setHtml(attachBar, attachHtml);
          }
          const inp = existingCard.querySelector('#to-dm-reply-input');
          const sendBtn = existingCard.querySelector('.to-dm-send-btn');
          const attachBtn = existingCard.querySelector('.to-dm-attach-btn');
          if (inp) {
            inp.disabled = !this.dmHasComposer;
            inp.placeholder = this.dmHasComposer
              ? t('回覆此郵件…（Enter 傳送、Shift+Enter 換行、Ctrl+V 貼上圖片）')
              : t('請先從左側選擇對話即可回覆…');
          }
          if (sendBtn) sendBtn.disabled = !this.dmHasComposer;
          if (attachBtn) attachBtn.disabled = !this.dmHasComposer;
          return;
        }

        pane.classList.remove('empty-wallpaper');

        pane.innerHTML = `
          <div class="to-reading-card to-dm-reading-card">
            <div class="to-reading-subject-bar" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
              <div class="to-reading-subject">Re: ${escapeHtml(title)}</div>
              <div style="display:flex;gap:6px;flex-shrink:0">
                <button id="to-dm-toggle-img-btn" class="to-outline-btn" data-action="toggle-reveal-media" data-post-id="${escapeHtml(dmRevealKey)}" style="${hasImages ? '' : 'display:none'}">${isRevealed ? t('隱藏圖片') : t('顯示圖片')}</button>
                <button class="to-outline-btn" data-action="list-refresh">${t('重新同步')}</button>
                <button class="to-outline-btn" data-action="toggle-raw-dm" title="${t('若需輸入 PIN 或傳送附件可暫時切換')}">${t('原版私訊')}</button>
              </div>
            </div>
            <div class="to-reading-scroll to-dm-scroll">${messagesHtml}</div>
            <div class="to-dm-attach-bar" id="to-dm-attach-bar" style="${attachHtml ? 'display:flex' : 'display:none'}">${attachHtml}</div>
            <div class="to-dm-composer">
              <button type="button" class="to-outline-btn to-dm-attach-btn" data-action="attach-dm" title="${t('附加圖片或影片（也支援直接 Ctrl+V 貼上圖片）')}" ${this.dmHasComposer ? '' : 'disabled'}>${ICONS.clip}<span>${t('圖片')}</span></button>
              <textarea id="to-dm-reply-input" class="to-dm-reply-input" rows="2" placeholder="${this.dmHasComposer ? t('回覆此郵件…（Enter 傳送、Shift+Enter 換行、Ctrl+V 貼上圖片）') : t('請先從左側選擇對話即可回覆…')}" ${this.dmHasComposer ? '' : 'disabled'}>${escapeHtml(this.dmDraft)}</textarea>
              <button type="button" class="to-outline-btn to-dm-send-btn" data-action="send-dm" ${this.dmHasComposer ? '' : 'disabled'}>${t('傳送')}</button>
            </div>
          </div>
        `;

        const dmScroll = pane.querySelector('.to-dm-scroll');
        paintMediaCanvases(dmScroll);
        if (dmScroll) dmScroll.scrollTop = dmScroll.scrollHeight;

        const nextInput = pane.querySelector('#to-dm-reply-input');
        if (nextInput) {
          let imeComposing = false;
          let lastImeEnd = 0;
          nextInput.addEventListener('compositionstart', () => {
            imeComposing = true;
          });
          nextInput.addEventListener('compositionend', () => {
            imeComposing = false;
            lastImeEnd = Date.now();
          });
          nextInput.addEventListener('input', () => {
            this.dmDraft = nextInput.value;
          });
          nextInput.addEventListener('paste', (e) => {
            const files = Array.from(e.clipboardData?.files || []).filter((f) =>
              f.type.startsWith('image/') || f.type.startsWith('video/')
            );
            if (!files.length) return;
            e.preventDefault();
            // Threads listens for paste on the document and would attach the
            // same files a second time.
            e.stopPropagation();
            const ok = window.TO_PARSER?.attachDmFiles(files);
            if (ok) {
              this.dmPendingFiles = files.map((f, i) => f.name || t('剪貼簿圖片_{n}.png', { n: i + 1 }));
              this._lastReadingFp = '';
              this.renderReadingPane();
              this.showToast(t('已貼上 {n} 張圖片，按「傳送」即可送出', { n: files.length }));
            } else {
              this.showToast(t('貼上圖片失敗，請改點左側「圖片」按鈕上傳'));
            }
          });
          nextInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (e.repeat || imeComposing || e.isComposing || e.keyCode === 229 || (Date.now() - lastImeEnd) < 250) {
                return;
              }
              e.preventDefault();
              this.handleAction('send-dm', nextInput, e);
            }
          });
        }
        return;
      }

      if (this.isSideFolder()) {
        const item = this.getSelectedSideItem();
        const fp = item ? `side:${JSON.stringify(item)}` : 'empty';
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;
        this._invalidateReadingLayers();
        this.stopActiveLiveVideo();
        if (!item) {
          pane.classList.add('empty-wallpaper');
          pane.innerHTML = '';
          return;
        }
        pane.classList.remove('empty-wallpaper');
        const isTopic = item.kind === 'trending';
        const name = isTopic ? t('趨勢摘要通知') : item.username;
        const letter = isTopic ? '#' : item.avatarLetter;
        const color = isTopic ? '#1e6091' : item.avatarColor;
        const subject = isTopic ? item.title : t('連絡人建議：{name}', { name: item.displayName || item.username });
        const body = isTopic
          ? `<p>${escapeHtml(item.summary || t('（無摘要）'))}</p><p style="color:var(--to-text-muted)">${escapeHtml(item.countLabel)}</p>`
          : `<p><b>${escapeHtml(item.displayName || item.username)}</b> (@${escapeHtml(item.username)})</p>
             ${item.bio ? `<p style="white-space:pre-line">${escapeHtml(item.bio)}</p>` : ''}
             ${item.followersLabel ? `<p style="color:var(--to-text-muted)">${escapeHtml(item.followersLabel)}</p>` : ''}`;
        pane.innerHTML = `
          <div class="to-reading-card">
            <div class="to-reading-subject-bar">
              <div class="to-reading-subject-line">
                <span class="to-reading-subject">${escapeHtml(subject)}</span>
              </div>
            </div>
            <div class="to-reading-scroll">
              <div class="to-sender-card">
                <div class="to-sender-header">
                  <div class="to-sender-left">
                    <div class="to-avatar-circle" style="background:${color}">${escapeHtml(letter)}</div>
                    <div class="to-sender-meta">
                      <div class="to-sender-name-row">
                        <span class="to-sender-name">${escapeHtml(name)}</span>
                        ${isTopic ? '' : `<span class="to-sender-email">&lt;${escapeHtml(item.username)}@threads.mail&gt;</span>`}
                      </div>
                    </div>
                  </div>
                </div>
                <div class="to-email-body">
                  ${body}
                  <div style="display:flex;gap:8px;margin-top:16px">
                    <button class="to-outline-btn" data-action="side-open">${isTopic ? t('載入相關郵件') : t('檢視此寄件者的郵件')}</button>
                    ${isTopic ? '' : `<button class="to-outline-btn" data-action="side-follow">${item.isFollowing ? t('追蹤中 ✓') : t('加入連絡人 (追蹤)')}</button>`}
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
        return;
      }

      const post = this.getSelectedPost();
      if (!post) {
        const fp = 'empty';
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;
        this._invalidateReadingLayers();
        this.stopActiveLiveVideo();
        pane.classList.add('empty-wallpaper');
        pane.innerHTML = '';
        return;
      }

      const subject = this.formatSubject(post);
      const recipient = escapeHtml(I18N.setting('recipientName', this.settings.recipientName));

      if (post.isBossMock) {
        const fp = `boss:${post.id}:${recipient}`;
        if (this._lastReadingFp === fp) return;
        this._lastReadingFp = fp;
        this._invalidateReadingLayers();
        this.stopActiveLiveVideo();
        pane.classList.remove('empty-wallpaper');
        pane.innerHTML = `
          <div class="to-reading-card">
            <div class="to-reading-subject-bar">
              <div class="to-reading-subject-line">
                <span class="to-reading-subject">${escapeHtml(subject)}</span>
                ${this.isGitHub() ? `<span class="to-gh-num">#${this.ghMeta(post).number}</span>` : ''}
                <button class="to-summary-pill" data-action="boss-toggle">${ICONS.summary}<span>${t('摘要此電子郵件')}</span></button>
              </div>
              ${this.buildGitHubPrHeadHtml(post)}
            </div>
            <div class="to-reading-scroll">
              <div class="to-sender-card">
                <div class="to-sender-header">
                  <div class="to-sender-left">
                    <div class="to-avatar-circle" style="background:${post.avatarColor}">${escapeHtml(post.avatarLetter)}</div>
                    <div class="to-sender-meta">
                      <div class="to-sender-name-row">
                        <span class="to-sender-name">${escapeHtml(post.author)}</span>
                        <span class="to-sender-email">&lt;${escapeHtml(post.email)}&gt;</span>
                        ${this.isGitHub() ? `<span class="to-gh-commented">commented ${escapeHtml(ghRelativeTime(post.timestamp))}</span>` : ''}
                      </div>
                      <div class="to-recipient-row">
                        <span>${t('收件者:')}</span>
                        <span class="to-online-dot"></span>
                        <span>${recipient}</span>
                      </div>
                    </div>
                  </div>
                  <div class="to-sender-right">
                    <div class="to-mail-actions-row">
                      <button class="to-action-pill" title="${t('反應')}">${ICONS.smile}</button>
                      <button class="to-action-pill" title="${t('回覆')}">${ICONS.reply}</button>
                      <button class="to-action-pill" title="${t('轉寄')}">${ICONS.forward}</button>
                      <button class="to-action-pill" data-action="close-reading" title="${t('關閉預覽窗格')}">${ICONS.close}</button>
                    </div>
                    <div class="to-sender-date">${escapeHtml(post.fullTimeLabel)}</div>
                  </div>
                </div>
                ${post.blockedBanner ? `
                  <div class="to-blocked-banner">
                    <div class="to-blocked-banner-left">${ICONS.info}<span>${t('已封鎖影像和指令碼。')}</span></div>
                    <div class="to-blocked-banner-btns">
                      <button class="to-outline-btn">${t('顯示內容')}</button>
                      <button class="to-outline-btn">${t('報告')} ${ICONS.caretDown}</button>
                    </div>
                  </div>
                ` : ''}
                ${post.bodyHtml}
              </div>
              ${this.buildGitHubMergeBoxHtml(post)}
            </div>
          </div>
        `;
        return;
      }

      const isRevealed = !this.settings.blurMedia || this.revealedMediaIds.has(post.id);
      const isSummaryOpen = this.summaryOpenIds.has(post.id);
      const isFlagged = this.flaggedIds.has(post.id);
      const replies = this.repliesByPostId.get(post.id) || [];
      const isRepliesOpen = this.expandedRepliesIds.has(post.id);
      // Still "loading" while the empty-replies retry loop is pending, so the
      // pane shows the loading message instead of a premature empty state.
      const isLoadingReplies = this.loadingRepliesId === post.id ||
        (isRepliesOpen && !replies.length && this._emptyReplyRetries?.postId === post.id && !this._emptyReplyRetries.done);

      const replySig = isRepliesOpen
        ? replies.map((r) => `${r.id}:${r.replyDepth}:${r.likeCount}:${r.isLiked}:${r.hasExpandReplies}:${r.linkCards?.length || 0}`).join('|')
        : '';
      // Two-layer fingerprint: the main card and the replies slot change on
      // different schedules. While Threads streams replies in batches, only
      // the slot is patched — rewriting the whole pane on every pass was the
      // visible flicker.
      const mainFp = [
        post.id,
        subject,
        recipient,
        post.bodyText,
        post.images.map((i) => i.src).join(','),
        post.videos.map((v) => v.src || v.videoKey || '').join(','),
        (post.linkCards || []).map((c) => c.url).join(','),
        post.likeCount,
        post.replyCount,
        post.repostCount,
        post.isLiked,
        isRevealed,
        this.settings.hoverPeek,
        isSummaryOpen,
        isFlagged,
        isRepliesOpen
      ].join('§');
      const repliesFp = isRepliesOpen ? `${isLoadingReplies ? 'L' : ''}${replySig}` : '';

      // The mail view is tracked by the two layers above; still move
      // _lastReadingFp off the previous screen's value, or returning to that
      // screen (close-reading -> 'empty', new-mail -> 'rail:compose') would be
      // skipped as "unchanged".
      this._lastReadingFp = 'mail';

      if (this._lastMainFp === mainFp) {
        if (this._lastRepliesFp === repliesFp) return;
        // Only the replies changed: patch the slot in place, keep scroll.
        this._lastRepliesFp = repliesFp;
        const scrollEl = pane.querySelector('.to-reading-scroll');
        const prevTop = scrollEl ? scrollEl.scrollTop : 0;
        const slot = pane.querySelector('#to-replies-slot');
        if (slot) {
          const previews = paintedMedia(slot);
          const session = this.activeLiveVideo && slot.contains(this.activeLiveVideo.containerEl)
            ? this.detachLiveVideoForRerender()
            : null;
          setHtml(slot, this.renderRepliesHtml(replies, isLoadingReplies, isRevealed, post.id));
          this.resumeLiveVideoAfterRender(session, slot);
          paintMediaCanvases(slot, loadedImages(), previews);
        }
        if (scrollEl) scrollEl.scrollTop = prevTop;
        return;
      }
      this._lastMainFp = mainFp;
      this._lastRepliesFp = repliesFp;
      pane.classList.remove('empty-wallpaper');

      const prevReadingScrollEl = pane.querySelector('.to-reading-scroll');
      const samePost = this._lastRenderedReadingId === post.id;
      const prevReadingScrollTop =
        prevReadingScrollEl && samePost
          ? prevReadingScrollEl.scrollTop
          : 0;

      // Preserve an actively playing live video across same-post re-renders
      // (e.g. liking or toggling summary); stop & mute it on post change or re-blur.
      let resumeLiveSession = null;
      if (this.activeLiveVideo) {
        if (samePost && isRevealed) {
          resumeLiveSession = this.detachLiveVideoForRerender();
        } else {
          this.stopActiveLiveVideo();
        }
      }

      const previews = samePost ? paintedMedia(pane) : [];
      this._lastRenderedReadingId = post.id;
      const postHasLinkThumbs = (post.linkCards || []).some((c) => Boolean(c.thumb));
      const repliesHaveVisualMedia = replies.some(
        (r) => r.hasMedia || (r.linkCards || []).some((c) => Boolean(c.thumb))
      );
      const showMediaBanner = post.hasMedia || postHasLinkThumbs || (isRepliesOpen && repliesHaveVisualMedia);

      const mediaSummaryParts = [];
      if (post.images.length) mediaSummaryParts.push(t('{n} 張圖片', { n: post.images.length }));
      if (post.videos.length) mediaSummaryParts.push(t('{n} 段影片', { n: post.videos.length }));
      if (postHasLinkThumbs || (isRepliesOpen && repliesHaveVisualMedia)) {
        mediaSummaryParts.push(t('外部縮圖／回覆附件'));
      }

      pane.innerHTML = `
        <div class="to-reading-card">
          <div class="to-reading-subject-bar">
            <div class="to-reading-subject-line">
              <span class="to-reading-subject">${escapeHtml(subject)}</span>
              ${this.isGitHub() ? `<span class="to-gh-num">#${this.ghMeta(post).number}</span>` : ''}
              <button class="to-summary-pill" data-action="toggle-summary" data-post-id="${escapeHtml(post.id)}">
                ${ICONS.summary}<span>${t('摘要此電子郵件')}</span>
              </button>
            </div>
            ${isSummaryOpen ? `
              <div class="to-summary-box">
                <span>${t('👍 讚數：')}<strong>${escapeHtml(post.likeCount || '0')}</strong></span>
                <span>${t('💬 回覆：')}<strong>${escapeHtml(post.replyCount || '0')}</strong></span>
                <span>${t('🔁 轉發：')}<strong>${escapeHtml(post.repostCount || '0')}</strong></span>
                ${post.topicTag ? `<span>${t('🏷️ 分類：')}<strong>${escapeHtml(post.topicTag)}</strong></span>` : ''}
                <a href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer">${t('在新分頁開啟原文 ↗')}</a>
              </div>
            ` : ''}
            ${this.buildGitHubPrHeadHtml(post)}
          </div>

          <div class="to-reading-scroll">
            <div class="to-sender-card">
              <div class="to-sender-header">
                <div class="to-sender-left">
                  <div class="to-avatar-circle" style="background:${post.avatarColor}">${escapeHtml(post.avatarLetter)}</div>
                  <div class="to-sender-meta">
                    <div class="to-sender-name-row">
                      <button class="to-sender-name" data-action="filter-author" data-author="${escapeHtml(post.author)}" title="${t('篩選此作者的貼文')}">${escapeHtml(post.author)}</button>
                      <span class="to-sender-email">&lt;${escapeHtml(post.email)}&gt;</span>
                      ${this.isGitHub() ? `<span class="to-gh-commented">commented ${escapeHtml(ghRelativeTime(post.timestamp))}</span>` : ''}
                    </div>
                    <div class="to-recipient-row">
                      <span>${t('收件者:')}</span>
                      <span class="to-online-dot"></span>
                      <span>${recipient}</span>
                    </div>
                  </div>
                </div>
                <div class="to-sender-right">
                  <div class="to-mail-actions-row">
                    <button class="to-action-pill ${post.isLiked ? 'liked' : ''}" data-action="like-post" data-post-id="${escapeHtml(post.id)}" title="${t('按讚')}">
                      ${ICONS.smile}${post.likeCount ? `<span>${escapeHtml(post.likeCount)}</span>` : ''}
                    </button>
                    <button class="to-action-pill" data-action="load-replies" data-post-id="${escapeHtml(post.id)}" title="${t('檢視回覆串')}">
                      ${ICONS.reply}${post.replyCount ? `<span>${escapeHtml(post.replyCount)}</span>` : ''}
                    </button>
                    <button class="to-action-pill" data-action="repost-post" data-post-id="${escapeHtml(post.id)}" title="${t('轉發')}">
                      ${ICONS.forward}${post.repostCount ? `<span>${escapeHtml(post.repostCount)}</span>` : ''}
                    </button>
                    <button class="to-action-pill ${isFlagged ? 'flagged' : ''}" data-action="flag-selected" data-post-id="${escapeHtml(post.id)}" title="${t('標記旗標')}">
                      ${isFlagged ? ICONS.flagFilled : ICONS.flag}
                    </button>
                    <button class="to-action-pill" data-action="copy-link" data-url="${escapeHtml(post.url)}" title="${t('複製連結')}">
                      ${ICONS.external}
                    </button>
                    <button class="to-action-pill" data-action="close-reading" title="${t('關閉預覽窗格 (返回桌布)')}">
                      ${ICONS.close}
                    </button>
                  </div>
                  <div class="to-sender-date">${escapeHtml(post.fullTimeLabel)}</div>
                </div>
              </div>

              ${showMediaBanner ? `
                <div class="to-blocked-banner">
                  <div class="to-blocked-banner-left">
                    ${ICONS.info}
                    <span>${isRevealed ? t('已顯示附件內容（{parts}）。', { parts: I18N.list(mediaSummaryParts) }) : t('已封鎖影像和指令碼。（含 {parts}，按空白鍵或點擊顯示）', { parts: I18N.list(mediaSummaryParts) })}</span>
                  </div>
                  <div class="to-blocked-banner-btns">
                    <button class="to-outline-btn" data-action="toggle-reveal-media" data-post-id="${escapeHtml(post.id)}">
                      ${isRevealed ? t('隱藏內容') : t('顯示內容')}
                    </button>
                    ${post.images.length ? `
                      <button class="to-outline-btn" data-action="open-lightbox" data-post-id="${escapeHtml(post.id)}" data-index="0">
                        ${t('燈箱檢視')}
                      </button>
                    ` : ''}
                  </div>
                </div>
              ` : ''}

              <div class="to-email-body">
                ${post.topicTag ? `<div><span class="to-tag-pill"># ${escapeHtml(post.topicTag)}</span></div>` : ''}
                <div class="to-email-text">${post.bodyText ? linkifyText(post.bodyText) : `<span style="color:var(--to-text-muted)">${t('（此貼文無文字內容）')}</span>`}</div>
                ${this.renderMediaHtml(post, isRevealed, post.id)}
                ${this.renderQuotedHtml(post.quotedPost, isRevealed, post.id)}
                ${this.renderLinkCardsHtml(post.linkCards, isRevealed)}

                <div class="to-thread-controls">
                  <button class="to-thread-btn" data-action="load-replies" data-post-id="${escapeHtml(post.id)}">
                    ${ICONS.reply}
                    <span>${
                      isLoadingReplies
                        ? t('正在載入回覆串…')
                        : isRepliesOpen && replies.length
                          ? t('收合回覆串 ({n} 則)', { n: replies.length })
                          : (post.replyCount ? t('檢視回覆串 ({n} 則)', { n: escapeHtml(post.replyCount) }) : t('檢視回覆串'))
                    }</span>
                  </button>
                  <a href="${escapeHtml(post.url)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:var(--to-text-muted)">${t('開啟原文 ↗')}</a>
                </div>
              </div>
            </div>

            ${isRepliesOpen ? `<div id="to-replies-slot">${this.renderRepliesHtml(replies, isLoadingReplies, isRevealed, post.id)}</div>` : ''}
            ${this.buildGitHubMergeBoxHtml(post)}
          </div>
        </div>
      `;

      paintMediaCanvases(pane, loadedImages(), previews);
      const nextReadingScrollEl = pane.querySelector('.to-reading-scroll');
      if (nextReadingScrollEl && prevReadingScrollTop > 0) {
        nextReadingScrollEl.scrollTop = prevReadingScrollTop;
      }

      this.resumeLiveVideoAfterRender(resumeLiveSession, pane);
    }

    resumeLiveVideoAfterRender(session, container) {
      if (!session) return;
      const nextWrap = Array.from(container.querySelectorAll('.to-live-video'))
        .find((el) => el.dataset.videoKey === session.videoKey);
      if (nextWrap && this.bindLiveVideoSession(session, nextWrap)) return;
      this.activeLiveVideo = session;
      this.stopActiveLiveVideo();
    }

    renderMediaHtml(post, isRevealed, revealTargetId) {
      if (!post.images?.length && !post.videos?.length) return '';
      const blurClass = isRevealed ? '' : `blurred ${this.settings.hoverPeek ? 'hover-peek' : ''}`;
      const revealId = revealTargetId || post.id;

      const imgHtml = (post.images || []).map((img, idx) => `
        <div class="to-media-item ${blurClass}"
             data-action="${isRevealed ? 'open-lightbox' : 'toggle-reveal-media'}"
             data-post-id="${escapeHtml(isRevealed ? post.id : revealId)}"
             data-index="${idx}"
             title="${isRevealed ? t('點擊放大檢視 (← → 切換)') : t('點擊解除模糊')}">
          ${mediaCanvas(img.src, img.alt || t('圖片附件 #{n}', { n: idx + 1 }))}
          <span class="to-media-unavailable">${t('圖片未載入，請開啟原文')}</span>
          ${!isRevealed ? `<div class="to-media-badge"><span>${t('圖片附件 #{n}（點擊顯示）', { n: idx + 1 })}</span></div>` : ''}
        </div>
      `).join('');

      const vidHtml = (post.videos || []).map((v, idx) => {
        const vKey = escapeHtml(v.videoKey || '');
        return `
          <div class="to-media-item to-live-video ${blurClass}"
               data-video-key="${vKey}"
               ${!isRevealed ? `data-action="toggle-reveal-media" data-post-id="${escapeHtml(revealId)}"` : ''}>
            <video class="to-live-video-el" autoplay muted playsinline ${isRevealed ? `data-action="live-video-toggle" data-video-key="${vKey}"` : ''}></video>
            ${v.poster ? mediaCanvas(v.poster, '', 'to-live-video-poster') : ''}
            ${isRevealed ? `
              <div class="to-live-controls">
                <button class="to-live-ctrl-btn" data-action="live-video-toggle" data-video-key="${vKey}" data-role="play-btn" title="${t('播放 / 暫停')}">${ICONS.play}</button>
                <input class="to-live-seek" type="range" min="0" max="1000" value="0" step="1" data-role="seek" aria-label="${t('播放進度')}" disabled />
                <span class="to-live-time" data-role="time">0:00</span>
                <button class="to-live-ctrl-btn" data-action="live-video-mute" data-video-key="${vKey}" data-role="mute-btn" title="${t('靜音 / 取消靜音')}">${ICONS.volumeOff}</button>
                <button class="to-live-ctrl-btn" data-action="live-video-fullscreen" data-video-key="${vKey}" title="${t('全螢幕')}">${ICONS.fullscreen}</button>
              </div>
            ` : `<div class="to-media-badge"><span>${t('影片附件 #{n}（預設靜音）', { n: idx + 1 })}</span></div>`}
          </div>
        `;
      }).join('');

      return `<div class="to-media-grid">${imgHtml}${vidHtml}</div>`;
    }

    startOrToggleLiveVideo(videoKey, containerEl) {
      const cur = this.activeLiveVideo;
      if (cur && cur.videoKey === videoKey && cur.containerEl === containerEl) {
        if (!cur.origVideo || !document.contains(cur.origVideo)) {
          this.stopActiveLiveVideo();
        } else {
          if (cur.origVideo.paused || cur.origVideo.ended) {
            cur.wantPlay = true;
            try { cur.origVideo.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (_) {}
            if (cur.origVideo.ended) {
              try { cur.origVideo.currentTime = 0; } catch (_) {}
            }
            cur.attachStream?.();
            cur.origVideo.play().catch(() => {});
            cur.mirrorVideo?.play().catch(() => {});
          } else {
            cur.wantPlay = false;
            cur.origVideo.pause();
          }
          cur.syncUI?.();
          return;
        }
      }

      this.stopActiveLiveVideo();

      const origVideo = window.TO_PARSER?.getLiveVideo(videoKey);
      if (!origVideo) {
        this.showToast(t('原始影片已不在目前頁面，請點擊「開啟原文」觀看'));
        return;
      }

      const captureFn = origVideo.captureStream || origVideo.mozCaptureStream;
      if (typeof captureFn !== 'function') {
        this.showToast(t('瀏覽器不支援串流鏡像，請點擊「開啟原文」觀看'));
        return;
      }

      try {
        origVideo.scrollIntoView({ block: 'center', behavior: 'instant' });
      } catch (_) {}

      // Default muted for office/stealth safety; user can unmute via the control bar.
      origVideo.muted = true;
      if (origVideo.readyState >= 1 && !origVideo.paused && origVideo.currentTime > 0.5) {
        try { origVideo.currentTime = 0; } catch (_) {}
      }

      const session = {
        videoKey,
        origVideo,
        captureFn,
        stream: null,
        mirrorVideo: null,
        containerEl: null,
        wantPlay: true,
        seeking: false,
        attachStream: null,
        syncUI: null,
        cleanup: null
      };

      const ok = this.bindLiveVideoSession(session, containerEl);
      if (!ok) {
        this.stopActiveLiveVideo();
        this.showToast(t('此影片無法直接鏡像播放，請點擊「開啟原文」觀看'));
        return;
      }

      origVideo.play().catch(() => {});
      session.syncUI?.();
    }

    bindLiveVideoSession(session, containerEl) {
      const mirrorVideo = containerEl.querySelector('.to-live-video-el');
      if (!mirrorVideo) return false;

      const playBtn = containerEl.querySelector('[data-role="play-btn"]');
      const muteBtn = containerEl.querySelector('[data-role="mute-btn"]');
      const seekEl = containerEl.querySelector('[data-role="seek"]');
      const timeEl = containerEl.querySelector('[data-role="time"]');
      const { origVideo, captureFn } = session;

      session.containerEl = containerEl;
      session.mirrorVideo = mirrorVideo;
      this.activeLiveVideo = session;

      const attachStream = () => {
        const hasLiveTrack =
          session.stream &&
          session.stream.getVideoTracks().some((t) => t.readyState === 'live');
        if (hasLiveTrack && mirrorVideo.srcObject === session.stream) {
          if (mirrorVideo.paused) mirrorVideo.play().catch(() => {});
          return true;
        }
        try {
          if (session.stream && !hasLiveTrack) {
            session.stream.getTracks().forEach((t) => t.stop());
            session.stream = null;
          }
          if (!session.stream) {
            session.stream = captureFn.call(origVideo);
            session.stream.addEventListener?.('addtrack', () => {
              session.mirrorVideo?.play().catch(() => {});
            });
          }
          // Always keep mirror muted; audio plays once directly from origVideo.
          mirrorVideo.muted = true;
          mirrorVideo.srcObject = session.stream;
          mirrorVideo.play().catch(() => {});
          return true;
        } catch (_) {
          return false;
        }
      };

      const syncUI = () => {
        const isPlaying = !origVideo.paused && !origVideo.ended;
        if (playBtn) {
          playBtn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
          playBtn.title = isPlaying ? t('暫停') : t('播放');
        }
        if (muteBtn) {
          const muted = origVideo.muted || origVideo.volume === 0;
          muteBtn.innerHTML = muted ? ICONS.volumeOff : ICONS.volumeOn;
          muteBtn.title = muted ? t('取消靜音') : t('靜音');
        }
        const dur = origVideo.duration;
        const curTime = origVideo.currentTime || 0;
        const hasDur = Number.isFinite(dur) && dur > 0;
        if (seekEl) {
          seekEl.disabled = !hasDur;
          if (!session.seeking && hasDur) {
            seekEl.value = String(Math.min(1000, Math.max(0, Math.round((curTime / dur) * 1000))));
          }
        }
        if (timeEl) {
          timeEl.textContent = hasDur
            ? `${formatVideoTime(curTime)} / ${formatVideoTime(dur)}`
            : formatVideoTime(curTime);
        }
      };

      const onMediaReady = () => {
        attachStream();
        if (session.wantPlay && origVideo.paused && !origVideo.ended) {
          origVideo.play().catch(() => {});
        }
        syncUI();
      };

      const onPlay = () => {
        attachStream();
        syncUI();
      };
      const showVideoFrame = () => containerEl.classList.add('to-live-has-frame');

      const onEnded = () => {
        if (!origVideo.loop) session.wantPlay = false;
        syncUI();
      };

      const onSeekStart = () => { session.seeking = true; };
      const onSeekEnd = () => { session.seeking = false; };
      const onSeekInput = () => {
        const dur = origVideo.duration;
        if (!Number.isFinite(dur) || dur <= 0) return;
        const nextTime = (Number(seekEl.value) / 1000) * dur;
        try { origVideo.currentTime = nextTime; } catch (_) {}
        if (timeEl) {
          timeEl.textContent = `${formatVideoTime(nextTime)} / ${formatVideoTime(dur)}`;
        }
      };

      origVideo.addEventListener('loadedmetadata', onMediaReady);
      origVideo.addEventListener('loadeddata', onMediaReady);
      origVideo.addEventListener('canplay', onMediaReady);
      origVideo.addEventListener('playing', onPlay);
      origVideo.addEventListener('play', onPlay);
      origVideo.addEventListener('pause', syncUI);
      origVideo.addEventListener('ended', onEnded);
      origVideo.addEventListener('timeupdate', syncUI);
      origVideo.addEventListener('durationchange', syncUI);
      origVideo.addEventListener('volumechange', syncUI);
      mirrorVideo.addEventListener('loadeddata', showVideoFrame);

      if (seekEl) {
        seekEl.addEventListener('pointerdown', onSeekStart);
        seekEl.addEventListener('pointerup', onSeekEnd);
        seekEl.addEventListener('pointercancel', onSeekEnd);
        seekEl.addEventListener('input', onSeekInput);
        seekEl.addEventListener('change', onSeekEnd);
      }

      session.attachStream = attachStream;
      session.syncUI = syncUI;
      session.cleanup = () => {
        origVideo.removeEventListener('loadedmetadata', onMediaReady);
        origVideo.removeEventListener('loadeddata', onMediaReady);
        origVideo.removeEventListener('canplay', onMediaReady);
        origVideo.removeEventListener('playing', onPlay);
        origVideo.removeEventListener('play', onPlay);
        origVideo.removeEventListener('pause', syncUI);
        origVideo.removeEventListener('ended', onEnded);
        origVideo.removeEventListener('timeupdate', syncUI);
        origVideo.removeEventListener('durationchange', syncUI);
        origVideo.removeEventListener('volumechange', syncUI);
        mirrorVideo.removeEventListener('loadeddata', showVideoFrame);
        if (seekEl) {
          seekEl.removeEventListener('pointerdown', onSeekStart);
          seekEl.removeEventListener('pointerup', onSeekEnd);
          seekEl.removeEventListener('pointercancel', onSeekEnd);
          seekEl.removeEventListener('input', onSeekInput);
          seekEl.removeEventListener('change', onSeekEnd);
        }
      };

      const attached = attachStream();
      syncUI();
      return attached;
    }

    detachLiveVideoForRerender() {
      const s = this.activeLiveVideo;
      if (!s) return null;
      this.activeLiveVideo = null;
      try { s.cleanup?.(); } catch (_) {}
      try {
        if (s.mirrorVideo) {
          s.mirrorVideo.pause();
          s.mirrorVideo.srcObject = null;
        }
      } catch (_) {}
      s.cleanup = null;
      s.mirrorVideo = null;
      s.containerEl = null;
      return s;
    }

    stopActiveLiveVideo() {
      const s = this.activeLiveVideo;
      if (!s) return;
      this.activeLiveVideo = null;
      try { s.cleanup?.(); } catch (_) {}
      try {
        s.origVideo?.pause();
        if (s.origVideo) s.origVideo.muted = true;
      } catch (_) {}
      try {
        if (s.stream) {
          s.stream.getTracks().forEach((t) => t.stop());
        }
      } catch (_) {}
      try {
        if (s.mirrorVideo) {
          s.mirrorVideo.pause();
          s.mirrorVideo.srcObject = null;
        }
      } catch (_) {}
      if (s.containerEl) {
        s.containerEl.classList.remove('to-live-has-frame');
        const playBtn = s.containerEl.querySelector('[data-role="play-btn"]');
        const muteBtn = s.containerEl.querySelector('[data-role="mute-btn"]');
        const seekEl = s.containerEl.querySelector('[data-role="seek"]');
        const timeEl = s.containerEl.querySelector('[data-role="time"]');
        if (playBtn) {
          playBtn.innerHTML = ICONS.play;
          playBtn.title = t('播放 / 暫停');
        }
        if (muteBtn) {
          muteBtn.innerHTML = ICONS.volumeOff;
          muteBtn.title = t('靜音 / 取消靜音');
        }
        if (seekEl) {
          seekEl.value = '0';
          seekEl.disabled = true;
        }
        if (timeEl) timeEl.textContent = '0:00';
      }
    }

    toggleLiveVideoMute(videoKey, containerEl) {
      if (!this.activeLiveVideo || this.activeLiveVideo.videoKey !== videoKey) {
        this.startOrToggleLiveVideo(videoKey, containerEl);
      }
      const s = this.activeLiveVideo;
      if (!s || s.videoKey !== videoKey || !s.origVideo) return;
      s.origVideo.muted = !s.origVideo.muted;
      if (!s.origVideo.muted && s.origVideo.volume === 0) {
        s.origVideo.volume = 1;
      }
      s.syncUI?.();
    }

    toggleLiveVideoFullscreen(containerEl) {
      if (document.fullscreenElement === containerEl) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        containerEl.requestFullscreen?.().catch(() => {});
      }
    }

    renderQuotedHtml(quoted, isRevealed, revealTargetId) {
      if (!quoted) return '';
      return `
        <div class="to-quoted-card">
          <div class="to-quoted-meta">
            ${t('轉寄自')} <strong>${escapeHtml(quoted.author)}</strong> &lt;${escapeHtml(quoted.email)}&gt; · ${escapeHtml(quoted.fullTimeLabel)}
          </div>
          <div class="to-email-text">${linkifyText(quoted.bodyText || t('（引用內容）'))}</div>
          ${this.renderMediaHtml(quoted, isRevealed, revealTargetId)}
        </div>
      `;
    }

    renderLinkCardsHtml(cards, isRevealed = true) {
      if (!cards?.length) return '';
      const blurClass = isRevealed ? '' : `blurred ${this.settings.hoverPeek ? 'hover-peek' : ''}`;
      return cards.map((c) => `
        <a class="to-link-card" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">
          ${c.thumb ? `
            <div class="to-link-card-thumb ${blurClass}">
              ${mediaCanvas(c.thumb, '')}
            </div>
          ` : ''}
          <div class="to-link-card-info">
            <div class="to-link-card-domain">${escapeHtml(c.domain)}</div>
            <div class="to-link-card-title">${escapeHtml(c.title)}</div>
            ${c.subtitle ? `<div class="to-link-card-sub">${escapeHtml(c.subtitle)}</div>` : ''}
          </div>
        </a>
      `).join('');
    }

    renderRepliesHtml(replies, isLoading, isRevealed, rootPostId) {
      if (isLoading && !replies.length) {
        return `<div class="to-replies-section"><div class="to-reply-card" style="color:var(--to-text-muted)">${t('正在從伺服器擷取郵件回覆串，請稍候…')}</div></div>`;
      }
      if (!replies.length) {
        return `<div class="to-replies-section"><div class="to-reply-card" style="color:var(--to-text-muted)">${t('目前尚無可顯示的回覆內容。')}</div></div>`;
      }

      return `
        <div class="to-replies-section">
          ${replies.map((r) => `
            <div class="to-reply-card ${r.replyDepth > 0 ? 'nested' : ''}">
              ${r.replyDepth > 0 && r.parentAuthor ? `
                <div class="to-reply-parent-hint">↳ ${t('回覆 @{name}', { name: escapeHtml(r.parentAuthor) })}</div>
              ` : ''}
              <div class="to-reply-header">
                <div class="to-reply-author">
                  <span class="to-reply-avatar" style="background:${r.avatarColor}">${escapeHtml(r.avatarLetter)}</span>
                  <div class="to-reply-author-meta">
                    <span class="to-sender-name" style="font-size:13px">${escapeHtml(r.author)}</span>
                    ${r.isAuthor ? `<span class="to-author-badge">${t('作者')}</span>` : ''}
                    <span class="to-sender-email" style="font-size:12px">&lt;${escapeHtml(r.email)}&gt;</span>
                    ${this.isGitHub() ? `<span class="to-gh-commented">commented ${escapeHtml(ghRelativeTime(r.timestamp))}</span>` : ''}
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px">
                  <button class="to-action-pill ${r.isLiked ? 'liked' : ''}" data-action="like-post" data-post-id="${escapeHtml(r.id)}" title="${t('按讚')}">
                    ${ICONS.smile}${r.likeCount ? `<span>${escapeHtml(r.likeCount)}</span>` : ''}
                  </button>
                  ${r.replyCount ? `
                    <button class="to-action-pill" data-action="open-reply-thread" data-reply-id="${escapeHtml(r.id)}" title="${t('查看此留言的子回覆')}">
                      ${ICONS.reply}<span>${escapeHtml(r.replyCount)}</span>
                    </button>
                  ` : ''}
                  <span class="to-sender-date">${escapeHtml(r.fullTimeLabel)}</span>
                </div>
              </div>
              <div class="to-reply-body">
                <div class="to-email-text">${linkifyText(r.bodyText || t('（無文字）'))}</div>
                ${this.renderMediaHtml(r, isRevealed, rootPostId)}
                ${this.renderQuotedHtml(r.quotedPost, isRevealed, rootPostId)}
                ${this.renderLinkCardsHtml(r.linkCards, isRevealed)}
                ${r.hasExpandReplies ? `
                  <div class="to-expand-sub-wrap">
                    <button class="to-expand-sub-btn" data-action="expand-sub-replies" data-reply-id="${escapeHtml(r.id)}">
                      ↳ ${escapeHtml(r.expandRepliesLabel || t('顯示回覆'))}
                    </button>
                  </div>
                ` : ''}
              </div>
            </div>
          `).join('')}
          <div class="to-replies-footer">
            <button class="to-load-more-btn" data-action="load-more-replies">${t('載入更多回覆')}</button>
          </div>
        </div>
      `;
    }

    renderModal() {
      const slot = this.root.querySelector('#to-modal-slot');
      if (!slot) return;

      if (this.lightbox) {
        const { images, index } = this.lightbox;
        const cur = images[index];
        slot.innerHTML = `
          <div class="to-modal-backdrop" data-action="close-modal">
            <div class="to-lightbox-wrap">
              ${mediaCanvas(cur.src, cur.alt || t('圖片附件'), 'to-lightbox-img')}
              <span class="to-media-unavailable">${t('圖片未載入，請開啟原文')}</span>
              <div class="to-lightbox-bar">
                ${images.length > 1 ? `<button class="to-outline-btn" data-action="lightbox-prev">${t('← 上一張')}</button>` : ''}
                <span>${index + 1} / ${images.length}</span>
                ${images.length > 1 ? `<button class="to-outline-btn" data-action="lightbox-next">${t('下一張 →')}</button>` : ''}
                <button class="to-outline-btn" data-action="close-modal">${t('關閉 (Esc)')}</button>
              </div>
            </div>
          </div>
        `;
        paintMediaCanvases(slot, loadedImages(), paintedMedia(this.root));
        return;
      }

      if (this.helpOpen) {
        slot.innerHTML = `
          <div class="to-modal-backdrop" data-action="close-modal">
            <div class="to-help-dialog">
              <h3>${t('鍵盤快速鍵與操作說明')}</h3>
              <div class="to-shortcut-list">
                <div class="to-shortcut-row"><span>${t('老闆鍵（切換為模擬工作郵件 / 返回）')}</span><span class="to-kbd">Esc</span></div>
                <div class="to-shortcut-row"><span>${t('上一封 / 下一封郵件')}</span><span class="to-kbd">↑ / ↓</span></div>
                <div class="to-shortcut-row"><span>${t('開啟或收起目前郵件的回覆串')}</span><span class="to-kbd">O / Enter</span></div>
                <div class="to-shortcut-row"><span>${t('顯示或隱藏目前郵件的圖片與影片')}</span><span class="to-kbd">Space</span></div>
                <div class="to-shortcut-row"><span>${t('燈箱內切換上下張圖片')}</span><span class="to-kbd">← / →</span></div>
                <div class="to-shortcut-row"><span>${t('全站開關 Outlook 模式')}</span><span class="to-kbd">Alt + Shift + O</span></div>
              </div>
              <div style="text-align:right">
                <button class="to-outline-btn" data-action="close-modal">${t('知道了')}</button>
              </div>
            </div>
          </div>
        `;
        return;
      }

      slot.innerHTML = '';
    }

    renderDropdown() {
      const slot = this.root.querySelector('#to-dropdown-slot');
      if (!slot) return;
      if (!this.dropdown) {
        slot.innerHTML = '';
        return;
      }
      const { top, left, items } = this.dropdown;
      slot.innerHTML = `
        <div class="to-dropdown-menu">
          ${items.map((it, i) => `<button class="to-dropdown-item" data-dd-idx="${i}">${escapeHtml(it.label)}</button>`).join('')}
        </div>
      `;
      // Firefox may block style attributes in HTML inserted by a userscript.
      const menu = slot.querySelector('.to-dropdown-menu');
      menu.style.top = `${top}px`;
      menu.style.left = `${left}px`;
      slot.querySelectorAll('[data-dd-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.ddIdx);
          const item = items[idx];
          this.dropdown = null;
          this.renderDropdown();
          item?.onClick?.();
        });
      });
    }
  }

  window.TO_OUTLOOK_UI = OutlookUI;
})();
