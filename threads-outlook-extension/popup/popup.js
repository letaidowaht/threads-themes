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
const t = (key, vars) => I18N.t(key, vars);

// The Chinese text in popup.html is the translation key. Remember it the first
// time so the page can switch language more than once.
const i18nKeys = new Map();
function localize(el, attr) {
  if (!i18nKeys.has(el)) i18nKeys.set(el, new Map());
  const keys = i18nKeys.get(el);
  if (!keys.has(attr)) keys.set(attr, attr ? el.getAttribute(attr) : el.textContent.trim());
  const text = t(keys.get(attr));
  if (attr) el.setAttribute(attr, text);
  else el.textContent = text;
}

function localizePage() {
  document.documentElement.lang = I18N.lang === 'en' ? 'en' : 'zh-Hant';
  document.querySelectorAll('[data-i18n]').forEach((el) => localize(el, null));
  document.querySelectorAll('[data-i18n-title]').forEach((el) => localize(el, 'title'));
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => localize(el, 'placeholder'));
  const email = document.getElementById('opt-accountEmail');
  if (email) email.placeholder = I18N.defaultText('accountEmail');
}

const BOOL_KEYS = ['enabled', 'blurMedia', 'hoverPeek', 'externalPrefix', 'disguiseTab'];
const TEXT_KEYS = ['accountEmail', 'recipientName', 'tabTitle'];

async function getActiveThreadsTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return null;
  if (/^https:\/\/(www\.)?threads\.(com|net)\//i.test(tab.url)) {
    return tab;
  }
  return null;
}

async function notifyThreadsTabs(patch) {
  const tabs = await chrome.tabs.query({
    url: [
      'https://www.threads.com/*',
      'https://threads.com/*',
      'https://www.threads.net/*',
      'https://threads.net/*'
    ]
  });
  for (const t of tabs) {
    if (t.id) {
      chrome.tabs.sendMessage(t.id, { type: 'SETTINGS_UPDATED', settings: patch }).catch(() => {});
    }
  }
}

async function initPopup() {
  await chrome.runtime.sendMessage({ type: 'ENSURE_LOCAL_SETTINGS' }).catch(() => {});
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  I18N.setLanguage(settings.language);
  localizePage();

  for (const k of BOOL_KEYS) {
    const el = document.getElementById(`opt-${k}`);
    if (!el) continue;
    el.checked = Boolean(settings[k]);
    el.addEventListener('change', async () => {
      const patch = { [k]: el.checked };
      await chrome.storage.local.set(patch);
      await notifyThreadsTabs(patch);
    });
  }

  const themeEl = document.getElementById('opt-theme');
  if (themeEl) {
    themeEl.value = ['gmail', 'github'].includes(settings.theme) ? settings.theme : 'outlook';
    themeEl.addEventListener('change', async () => {
      const patch = { theme: themeEl.value };
      await chrome.storage.local.set(patch);
      await notifyThreadsTabs(patch);
    });
  }

  const textInputs = [];
  const languageEl = document.getElementById('opt-language');
  if (languageEl) {
    languageEl.value = ['zh-TW', 'en'].includes(settings.language) ? settings.language : 'auto';
    languageEl.addEventListener('change', async () => {
      const patch = { language: languageEl.value };
      settings.language = languageEl.value;
      I18N.setLanguage(languageEl.value);
      localizePage();
      // Stock values follow the language; custom ones stay as typed.
      for (const [k, el] of textInputs) {
        if (I18N.isDefaultText(k, el.value.trim())) el.value = I18N.defaultText(k);
      }
      await chrome.storage.local.set(patch);
      await notifyThreadsTabs(patch);
    });
  }

  let debounceTimer = null;
  for (const k of TEXT_KEYS) {
    const el = document.getElementById(`opt-${k}`);
    if (!el) continue;
    el.value = I18N.setting(k, settings[k]);
    textInputs.push([k, el]);
    el.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        const val = el.value.trim() || DEFAULT_SETTINGS[k];
        const patch = { [k]: val };
        await chrome.storage.local.set(patch);
        await notifyThreadsTabs(patch);
      }, 250);
    });
  }

  const statusEl = document.getElementById('status-text');
  const bossBtn = document.getElementById('btn-boss');
  const activeTab = await getActiveThreadsTab();

  if (activeTab?.id) {
    try {
      const res = await chrome.tabs.sendMessage(activeTab.id, { type: 'GET_STATUS' });
      statusEl.textContent = res?.enabled
        ? t('運作中 · 已同步 {n} 則貼文', { n: res.postCount || 0 })
        : t('目前為原版 Threads 介面');
    } catch (_) {
      statusEl.textContent = t('請重新整理 Threads 分頁以啟用');
    }
  } else {
    statusEl.textContent = t('請前往 threads.com 分頁使用');
  }

  bossBtn.addEventListener('click', async () => {
    const tab = await getActiveThreadsTab();
    if (!tab?.id) {
      statusEl.textContent = t('目前分頁不是 Threads');
      return;
    }
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_BOSS_MODE' });
      statusEl.textContent = res?.bossMode ? t('🛡️ 老闆鍵已啟用') : t('已返回郵件同步檢視');
      document.getElementById('opt-enabled').checked = true;
    } catch (_) {
      statusEl.textContent = t('請重新整理 Threads 分頁');
    }
  });
}

document.addEventListener('DOMContentLoaded', initPopup);
