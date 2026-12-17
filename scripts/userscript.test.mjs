import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { DIST_DIR, readManifest } from './lib.mjs';

const read = (name) => readFileSync(join(DIST_DIR, name), 'utf8');
const script = read('threads-themes.user.js');

test('the install page serves the same standalone userscript as Releases', () => {
  const manifest = readManifest();
  assert.match(read('site/index.html'), /href="\.\/threads-themes\.user\.js"/);
  assert.equal(read('site/threads-themes.user.js'), script);
  assert.ok(script.startsWith('// ==UserScript==\n'));
  assert.equal(script.match(/^\/\/ @version\s+(\S+)/m)[1], manifest.version);
  assert.deepEqual([...script.matchAll(/^\/\/ @match\s+(\S+)/gm)].map(m => m[1]), manifest.content_scripts[0].matches);
  assert.match(script, /^\/\/ @run-at\s+document-start$/m);
  assert.doesNotMatch(script, /^\/\/ @(require|resource)\s/m);
});

// Runs the built userscript against a minimal page. Returns its window and stored settings.
async function runScript({ stored = [], language = 'zh-TW' } = {}) {
  const settings = new Map(stored);
  const window = {};
  window.top = window.self = window;
  const styles = [];
  const menu = [];
  const classes = new Set();
  const document = {
    readyState: 'complete',
    documentElement: {
      classList: {
        contains: name => classes.has(name),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle: (name, on) => (on ? classes.add(name) : classes.delete(name))
      }
    },
    head: { appendChild: style => styles.push(style.textContent) },
    createElement: () => ({}),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  runInNewContext(script, {
    // The UI language comes from Intl; navigator.language is the web page preference.
    window, document, navigator: { language: 'zh-TW' },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ locale: language }) }) },
    location: { href: 'https://www.threads.com/' },
    localStorage: { getItem: () => '{"enabled":false}', setItem() {} },
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    GM: {
      getValue: async key => settings.get(key),
      setValue: async (key, value) => settings.set(key, value),
      registerMenuCommand: label => menu.push(label)
    }
  });
  for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve));
  return { window, settings, styles, menu, classes };
}

test('the script respects disabled mode and saves settings through the manager', async () => {
  const { window, settings, styles } = await runScript({ stored: [['enabled', false], ['theme', 'gmail']] });
  assert.match(styles.join(''), /#to-outlook-root/);
  assert.match(styles.join(''), /html\.to-theme-gmail/);
  assert.match(styles.join(''), /html\.to-theme-github/);
  assert.equal(window.TO_CONTENT.getUI(), null);
  assert.equal(window.TO_CONTENT.getSettings().enabled, false);
  assert.equal(window.TO_CONTENT.getSettings().theme, 'gmail');
  window.TO_CONTENT.updateOption('theme', 'outlook');
  assert.equal(settings.get('theme'), 'outlook');
});

test('the UI language follows the system unless the user picks one', async () => {
  const zh = await runScript({ stored: [['enabled', false]], language: 'zh-TW' });
  assert.equal(zh.window.TO_I18N.lang, 'zh-TW');
  assert.equal(zh.window.TO_I18N.t('收件匣'), '收件匣');
  assert.ok(zh.menu.includes('切換主題（Outlook／Gmail／GitHub）'));

  const en = await runScript({ stored: [['enabled', false]], language: 'en-US' });
  assert.equal(en.window.TO_I18N.lang, 'en');
  assert.equal(en.window.TO_I18N.t('收件匣'), 'Inbox');
  assert.equal(en.window.TO_I18N.t('{n} 張圖片', { n: 1 }), '1 image');
  assert.equal(en.window.TO_I18N.t('{n} 張圖片', { n: 3 }), '3 images');
  assert.ok(en.menu.includes('Switch theme (Outlook / Gmail / GitHub)'));
  assert.ok(en.classes.has('to-lang-en'));

  const picked = await runScript({ stored: [['enabled', false], ['language', 'zh-TW']], language: 'en-US' });
  assert.equal(picked.window.TO_I18N.lang, 'zh-TW');
  assert.ok(!picked.classes.has('to-lang-en'));
});
