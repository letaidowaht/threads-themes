// Runs at document_start, before Threads paints anything.
// Synchronously marks <html> so outlook.css can cover the page immediately,
// instead of waiting for document_idle + async chrome.storage.
(() => {
  'use strict';

  const BOOT_KEY = 'to-outlook-boot';
  const root = document.documentElement;

  let cache = { enabled: true, disguiseTab: true, theme: 'outlook', language: 'auto' };
  try {
    const stored = JSON.parse(localStorage.getItem(BOOT_KEY));
    if (stored) {
      cache = {
        enabled: stored.enabled !== false,
        disguiseTab: stored.disguiseTab !== false,
        theme: ['gmail', 'github'].includes(stored.theme) ? stored.theme : 'outlook',
        language: typeof stored.language === 'string' ? stored.language : 'auto'
      };
      if (Object.hasOwn(stored, 'tabTitle')) {
        localStorage.setItem(BOOT_KEY, JSON.stringify(cache));
      }
    }
  } catch (_) {}

  window.TO_I18N?.setLanguage(cache.language);
  if (!cache.enabled) return;

  root.classList.add('to-outlook-boot');
  if (cache.theme === 'gmail') root.classList.add('to-theme-gmail');
  if (cache.theme === 'github') root.classList.add('to-theme-github');

  // Keep the tab title disguised from the very first frame until content.js takes over.
  if (cache.disguiseTab) {
    const title = cache.theme === 'gmail'
      ? 'Inbox - Gmail'
      : cache.theme === 'github'
        ? 'Pull requests · GitHub'
        : (window.TO_I18N?.t('郵件 - Outlook') || '郵件 - Outlook');
    window.TO_BOOT_TITLE = title;
    const enforce = () => {
      if (document.title !== title) {
        if (document.title) window.TO_ORIGINAL_TITLE = document.title;
        document.title = title;
      }
    };
    const mo = new MutationObserver(() => {
      if (!root.classList.contains('to-outlook-boot')) {
        mo.disconnect();
        return;
      }
      enforce();
    });
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    enforce();
  }

  // Failsafe: if content.js never activates (error / extension reloaded),
  // don't leave the user staring at a blank overlay forever.
  setTimeout(() => {
    if (!root.classList.contains('to-outlook-active')) {
      root.classList.remove('to-outlook-boot', 'to-theme-gmail', 'to-theme-github', 'to-messages-view');
    }
  }, 10000);
})();
