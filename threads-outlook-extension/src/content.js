(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    blurMedia: true,
    hoverPeek: true,
    externalPrefix: true,
    disguiseTab: true,
    accountEmail: 'work@company.com.tw',
    recipientName: '目前使用者',
    tabTitle: '郵件 - Outlook',
    theme: 'outlook',
    language: 'auto'
  };

  const I18N = window.TO_I18N;

  const OUTLOOK_FAVICON_DATA_URI =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='9' y='5' width='20' height='22' rx='2' fill='%2328a8ea'/%3E%3Cpath d='M9 11l10 7 10-7v14a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V11z' fill='%231490df'/%3E%3Cpath d='M9 9l10 7.5L29 9' fill='none' stroke='%230c549c' stroke-width='1.5'/%3E%3Crect x='2' y='7' width='18' height='18' rx='2.5' fill='%230f6cbd'/%3E%3Ccircle cx='11' cy='16' r='4.8' fill='none' stroke='%23ffffff' stroke-width='2.6'/%3E%3C/svg%3E";

  const GMAIL_FAVICON_DATA_URI =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M4 9v15a2 2 0 0 0 2 2h4V14z' fill='%234285f4'/%3E%3Cpath d='M22 26h4a2 2 0 0 0 2-2V9l-6 5z' fill='%2334a853'/%3E%3Cpath d='M22 8v6l6-5V8a3 3 0 0 0-4.8-2.4z' fill='%23fbbc04'/%3E%3Cpath d='M10 14V8l6 4.5L22 8v6l-6 4.5z' fill='%23ea4335'/%3E%3Cpath d='M4 8v1l6 5V8L8.8 5.6A3 3 0 0 0 4 8z' fill='%23c5221f'/%3E%3C/svg%3E";

  const GITHUB_FAVICON_DATA_URI =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='8' fill='%23f0f6fc'/%3E%3Cpath fill='%23010409' d='M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z'/%3E%3C/svg%3E";

  const THEMES = ['outlook', 'gmail', 'github'];

  let settings = { ...DEFAULT_SETTINGS };
  let ui = null;
  let observer = null;
  let titleObserver = null;
  let scrapeTimer = null;
  let originalTitle = window.TO_ORIGINAL_TITLE || document.title;
  let appliedTabTitle = null;
  let originalFaviconHrefs = [];
  let lastUrl = location.href;

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
  }

  async function loadSettings() {
    if (!hasChromeStorage()) return { ...DEFAULT_SETTINGS };
    await chrome.runtime.sendMessage({ type: 'ENSURE_LOCAL_SETTINGS' }).catch(() => {});
    const data = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
    return { ...DEFAULT_SETTINGS, ...data };
  }

  function saveSettings(partial) {
    settings = { ...settings, ...partial };
    if (hasChromeStorage()) {
      chrome.storage.local.set(partial);
    }
    syncBootCache();
  }

  // boot.js (document_start) can't wait for async chrome.storage, so mirror the
  // few settings it needs into synchronous localStorage.
  function syncBootCache() {
    try {
      localStorage.setItem(
        'to-outlook-boot',
        JSON.stringify({
          enabled: Boolean(settings.enabled),
          disguiseTab: Boolean(settings.disguiseTab),
          theme: themeName(),
          language: settings.language || 'auto'
        })
      );
    } catch (_) {}
  }

  function themeName() {
    return THEMES.includes(settings.theme) ? settings.theme : 'outlook';
  }

  function isGmail() {
    return themeName() === 'gmail';
  }

  function isGitHub() {
    return themeName() === 'github';
  }

  function applyThemeClass(active) {
    document.documentElement.classList.toggle('to-theme-gmail', Boolean(active) && isGmail());
    document.documentElement.classList.toggle('to-theme-github', Boolean(active) && isGitHub());
  }

  // Same org as the breadcrumb in outlook-ui.js (ghRepo()).
  function githubRepo() {
    const acct = I18N.setting('accountEmail', settings.accountEmail);
    const org = (acct.split('@')[1] || '').split('.')[0].replace(/[^\w.-]/g, '').toLowerCase() || 'acme';
    return `${org}/web-platform`;
  }

  function currentTabTitle() {
    // Keep a user-customised title; the stock one follows the theme and language.
    if (!I18N.isDefaultText('tabTitle', settings.tabTitle)) return settings.tabTitle;
    if (isGmail()) return `Inbox - ${I18N.setting('accountEmail', settings.accountEmail)} - Gmail`;
    if (isGitHub()) return `Pull requests · ${githubRepo()}`;
    return I18N.defaultText('tabTitle');
  }

  function currentFavicon() {
    if (isGitHub()) return GITHUB_FAVICON_DATA_URI;
    return isGmail() ? GMAIL_FAVICON_DATA_URI : OUTLOOK_FAVICON_DATA_URI;
  }

  function enforceTabDisguise() {
    const targetTitle = currentTabTitle();
    if (document.title !== targetTitle) {
      if (document.title && document.title !== appliedTabTitle) originalTitle = document.title;
      document.title = targetTitle;
    }
    appliedTabTitle = targetTitle;

    const fav = currentFavicon();
    const ourIcons = [OUTLOOK_FAVICON_DATA_URI, GMAIL_FAVICON_DATA_URI, GITHUB_FAVICON_DATA_URI];
    const icons = Array.from(document.querySelectorAll('link[rel*="icon"]'));
    for (const el of icons) {
      const href = el.getAttribute('href');
      if (href === fav) continue;
      // Remember the real Threads icon, never one of our own (theme switch).
      if (el.dataset.toDisguise !== '1' && !ourIcons.includes(href) &&
          !originalFaviconHrefs.some((o) => o.el === el)) {
        originalFaviconHrefs.push({ el, href });
      }
      el.setAttribute('href', fav);
    }
    if (!icons.length && document.head) {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = fav;
      link.dataset.toDisguise = '1';
      document.head.appendChild(link);
    }
  }

  function applyTabDisguise(active) {
    const shouldDisguise = active && settings.disguiseTab;

    if (shouldDisguise) {
      enforceTabDisguise();

      // Watch the whole <head>: Threads (React) replaces the <title> element and
      // re-inserts icon links on SPA navigation, so observing only the original
      // <title> node misses those changes and the real title flashes back.
      if (!titleObserver && document.head) {
        titleObserver = new MutationObserver(() => {
          if (settings.enabled && settings.disguiseTab) enforceTabDisguise();
        });
        titleObserver.observe(document.head, { childList: true, characterData: true, subtree: true });
      }
    } else {
      if (titleObserver) {
        titleObserver.disconnect();
        titleObserver = null;
      }
      if (appliedTabTitle && document.title === appliedTabTitle) {
        document.title = originalTitle && originalTitle !== appliedTabTitle ? originalTitle : 'Threads';
      }
      appliedTabTitle = null;
      if (originalFaviconHrefs.length) {
        originalFaviconHrefs.forEach(({ el, href }) => {
          if (el && href) el.setAttribute('href', href);
        });
      }
      document.querySelectorAll('link[data-to-disguise="1"]').forEach((el) => el.remove());
    }
  }

  function scheduleScrape(delay = 220) {
    if (!settings.enabled || !ui) return;
    clearTimeout(scrapeTimer);
    scrapeTimer = setTimeout(() => {
      if (!settings.enabled || !ui || !window.TO_PARSER) return;
      const scraped = window.TO_PARSER.scrapePage();
      ui.ingestScrapedData(scraped);
    }, delay);
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      if (!settings.enabled) return;
      // React hydration / re-render of <body> can wipe our injected root.
      // Without this the UI silently disappears and Threads shows through.
      if (ui && (!ui.root || !document.contains(ui.root))) {
        ui.root = null;
        ui.mount();
      }
      let relevant = false;
      for (const m of mutations) {
        if (m.target?.closest?.('#to-outlook-root')) continue;
        if (m.addedNodes.length === 0 && m.removedNodes.length === 0) continue;
        relevant = true;
        break;
      }
      if (relevant) scheduleScrape(420);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    clearTimeout(scrapeTimer);
  }

  function finishBoot() {
    if (!document.documentElement.classList.contains('to-outlook-boot')) return;
    originalTitle = window.TO_ORIGINAL_TITLE || originalTitle;
    appliedTabTitle = window.TO_BOOT_TITLE || appliedTabTitle;
    document.documentElement.classList.remove('to-outlook-boot');
  }

  function syncMessagesView(forceRaw) {
    if (typeof forceRaw === 'boolean') {
      ui?.setRawMessagesMode?.(forceRaw);
    }
    const onMessages = Boolean(settings.enabled) &&
      Boolean(window.TO_PARSER?.isMessagesPage?.());
    const showRaw = onMessages && Boolean(ui?.rawMessagesMode) && !ui?.bossMode;
    document.documentElement.classList.toggle('to-messages-view', showRaw);
    ui?.setMessagesView?.(onMessages, showRaw);
    return showRaw;
  }

  function activate() {
    document.documentElement.classList.add('to-outlook-active');
    finishBoot();
    applyThemeClass(true);
    if (!ui) {
      ui = new window.TO_OUTLOOK_UI(settings);
    } else {
      ui.updateSettings(settings);
    }
    ui.mount();
    syncMessagesView();
    applyTabDisguise(true);
    startObserver();
    scheduleScrape(50);
    // Secondary passes to catch async React hydration
    setTimeout(() => scheduleScrape(0), 900);
    setTimeout(() => scheduleScrape(0), 2200);
  }

  function deactivate() {
    finishBoot();
    document.documentElement.classList.remove('to-outlook-active', 'to-theme-gmail', 'to-theme-github', 'to-messages-view');
    ui?.setMessagesView?.(false);
    stopObserver();
    if (ui) {
      ui.unmount();
    }
    applyTabDisguise(false);
  }

  function applySettings(nextPartial) {
    const prevEnabled = settings.enabled;
    settings = { ...settings, ...nextPartial };
    syncBootCache();

    // A new language rebuilds the whole UI and rescrapes posts in that language.
    if (Object.hasOwn(nextPartial, 'language') && I18N.setLanguage(settings.language) && ui) {
      const wasActive = document.documentElement.classList.contains('to-outlook-active');
      if (wasActive) deactivate();
      ui = null;
      if (wasActive && settings.enabled) {
        activate();
        return;
      }
    }

    if (settings.enabled) {
      if (!prevEnabled || !document.documentElement.classList.contains('to-outlook-active')) {
        activate();
      } else {
        applyThemeClass(true);
        ui?.updateSettings(settings);
        applyTabDisguise(true);
      }
    } else if (prevEnabled || document.documentElement.classList.contains('to-outlook-active')) {
      deactivate();
    }
  }

  // Track SPA URL changes on Threads
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      if (settings.enabled) {
        const showRaw = syncMessagesView();
        if (!showRaw) {
          scheduleScrape(450);
          setTimeout(() => scheduleScrape(0), 1400);
        }
      }
    }
  }, 350);

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg) return;
      if (msg.type === 'SETTINGS_UPDATED') {
        applySettings(msg.settings || {});
        sendResponse?.({ ok: true });
      } else if (msg.type === 'TOGGLE_BOSS_MODE') {
        if (!settings.enabled) {
          saveSettings({ enabled: true });
          activate();
        }
        ui?.toggleBossMode();
        sendResponse?.({ ok: true, bossMode: Boolean(ui?.bossMode) });
      } else if (msg.type === 'GET_STATUS') {
        sendResponse?.({
          enabled: settings.enabled,
          bossMode: Boolean(ui?.bossMode),
          postCount: ui?.feedOrder?.length || 0
        });
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      const patch = Object.entries(changes)
        .filter(([key]) => Object.hasOwn(DEFAULT_SETTINGS, key))
        .map(([key, change]) => [key, change.newValue ?? DEFAULT_SETTINGS[key]]);
      if (patch.length) applySettings(Object.fromEntries(patch));
    });
  }

  window.TO_CONTENT = {
    setEnabled(val) {
      saveSettings({ enabled: Boolean(val) });
      applySettings({ enabled: Boolean(val) });
    },
    updateOption(key, val) {
      saveSettings({ [key]: val });
      applySettings({ [key]: val });
    },
    forceRescrape() {
      scheduleScrape(30);
    },
    getSettings() {
      return { ...settings };
    },
    syncMessagesView(forceRaw) {
      return syncMessagesView(forceRaw);
    },
    getUI() {
      return ui;
    }
  };

  async function init() {
    settings = await loadSettings();
    I18N.setLanguage(settings.language);
    syncBootCache();
    if (settings.enabled) {
      activate();
    } else {
      deactivate();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
