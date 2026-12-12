const DEFAULT_SETTINGS = {
  enabled: true,
  blurMedia: true,
  hoverPeek: true,
  externalPrefix: true,
  disguiseTab: true,
  accountEmail: 'work@company.com.tw',
  recipientName: '目前使用者',
  tabTitle: '郵件 - Outlook',
  theme: 'outlook'
};

let settingsMigration;

function ensureLocalSettings() {
  settingsMigration ??= (async () => {
    const keys = Object.keys(DEFAULT_SETTINGS);
    const local = await chrome.storage.local.get([...keys, 'settingsMigrated']);
    if (local.settingsMigrated) return;
    const legacy = await chrome.storage.sync.get(keys);
    await chrome.storage.local.set({ ...DEFAULT_SETTINGS, ...legacy, ...local, settingsMigrated: true });
  })().catch((error) => {
    settingsMigration = undefined;
    throw error;
  });
  return settingsMigration;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'ENSURE_LOCAL_SETTINGS') return;
  ensureLocalSettings().then(
    () => sendResponse({ ok: true }),
    () => sendResponse({ ok: false })
  );
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-outlook-mode') return;
  await ensureLocalSettings();
  const { enabled = true } = await chrome.storage.local.get(['enabled']);
  const nextEnabled = !enabled;
  await chrome.storage.local.set({ enabled: nextEnabled });

  const tabs = await chrome.tabs.query({
    url: [
      'https://www.threads.com/*',
      'https://threads.com/*',
      'https://www.threads.net/*',
      'https://threads.net/*'
    ]
  });
  for (const tab of tabs) {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_UPDATED', settings: { enabled: nextEnabled } }).catch(() => {});
    }
  }
});
