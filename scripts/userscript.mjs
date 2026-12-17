import { deepStrictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { EXT_DIR } from './lib.mjs';

// This function is shipped verbatim. Keep it independent of the Node build environment.
function runUserscript(css, boot, runContent) {
  'use strict';
  if (window.top !== window.self) return;

  function start() {
    const style = document.createElement('style');
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
    boot();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startContent, { once: true });
    } else {
      startContent();
    }
  }

  function startContent() {
    // Only expose the storage and runtime methods content.js uses. Never access
    // the userscript manager's own chrome.storage or chrome.runtime.
    const local = {
      async get(keys) {
        const data = {};
        try {
          await Promise.all(keys.map(async (key) => {
            const value = await GM.getValue(key);
            if (value !== undefined) data[key] = value;
          }));
        } catch (error) {
          console.warn('Threads Themes: 無法讀取設定', error);
        }
        return data;
      },
      async set(patch) {
        await Promise.all(Object.entries(patch).map(([key, value]) =>
          GM.setValue(key, value).catch((error) => console.warn('Threads Themes: 無法儲存設定', error))));
      }
    };
    // The extension's service worker moves legacy settings into local storage.
    // The manager already keeps one store, so there is nothing to migrate.
    const runtime = {
      sendMessage: async () => ({ ok: true })
    };

    runContent({ storage: { local }, runtime });
    const content = window.TO_CONTENT;
    const toggle = () => content.setEnabled(!content.getSettings().enabled);
    document.addEventListener('keydown', (event) => {
      if (event.code !== 'KeyO' || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) toggle();
    }, true);

    const t = (key, vars) => window.TO_I18N.t(key, vars);
    GM.registerMenuCommand(t('切換信箱／原版 Threads'), toggle);
    GM.registerMenuCommand(t('切換主題（Outlook／Gmail／GitHub）'), () => {
      const themes = ['outlook', 'gmail', 'github'];
      const next = themes[(themes.indexOf(content.getSettings().theme) + 1) % themes.length];
      content.updateOption('theme', next);
      if (!content.getSettings().enabled) content.setEnabled(true);
    });
    GM.registerMenuCommand(t('切換分頁偽裝'), () => {
      content.updateOption('disguiseTab', !content.getSettings().disguiseTab);
    });
    for (const [key, label] of [['accountEmail', '顯示信箱'], ['recipientName', '收件人名稱'], ['tabTitle', '分頁標題']]) {
      GM.registerMenuCommand(t('設定{label}', { label: t(label) }), () => {
        const current = window.TO_I18N.setting(key, content.getSettings()[key]);
        const value = window.prompt(t('{label}（留空恢復預設值）', { label: t(label) }), current);
        if (value !== null) content.updateOption(key, value.trim());
      });
    }
  }

  // A manager may inject at document-start before the parser creates <html>.
  if (document.documentElement) return start();
  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    start();
  });
  observer.observe(document, { childList: true });
}

export function buildUserscript(manifest, slug) {
  const early = manifest.content_scripts.find((entry) => entry.run_at === 'document_start');
  const late = manifest.content_scripts.find((entry) => entry.run_at === 'document_end');
  // Both phases share one @match list. Fail the build if the manifest diverges.
  if (manifest.content_scripts.length !== 2 || !early || !late || late.css?.length) {
    throw new Error('Expected document_start (CSS and boot) and document_end (content scripts)');
  }
  deepStrictEqual(early.matches, late.matches, 'Userscript phases must target the same sites');
  const bundle = (paths) => paths.map((path) => readFileSync(join(EXT_DIR, path), 'utf8')).join('\n');
  const source = `// ==UserScript==
// @name         Threads Themes
// @namespace    https://github.com/${slug}
// @version      ${manifest.version}
// @description  將 Threads 變成 Outlook、Gmail 信箱或 GitHub 的 PR 列表，支援圖片模糊與 Esc 老闆鍵。
// @homepageURL  https://github.com/${slug}
// @license      MIT
${early.matches.map((pattern) => '// @match        ' + pattern).join('\n')}
// @run-at       document-start
// @noframes
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.registerMenuCommand
// ==/UserScript==

(${runUserscript})(${JSON.stringify(bundle(early.css))}, function boot() {
${bundle(early.js)}
}, function runContent(chrome) {
${bundle(late.js)}
});
`;
  new Script(source, { filename: 'threads-themes.user.js' });
  return source;
}
