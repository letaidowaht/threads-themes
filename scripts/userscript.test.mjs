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

test('the script respects disabled mode and saves settings through the manager', async () => {
  const settings = new Map([['enabled', false], ['theme', 'gmail']]);
  const window = {};
  window.top = window.self = window;
  const styles = [];
  const document = {
    readyState: 'complete',
    documentElement: { classList: { contains: () => false, remove() {} } },
    head: { appendChild: style => styles.push(style.textContent) },
    createElement: () => ({}),
    addEventListener() {}
  };
  runInNewContext(script, {
    window, document, location: { href: 'https://www.threads.com/' },
    localStorage: { getItem: () => '{"enabled":false}', setItem() {} },
    setInterval() {},
    GM: {
      getValue: async key => settings.get(key),
      setValue: async (key, value) => settings.set(key, value),
      registerMenuCommand() {}
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(styles.join(''), /#to-outlook-root/);
  assert.match(styles.join(''), /html\.to-theme-gmail/);
  assert.equal(window.TO_CONTENT.getUI(), null);
  assert.equal(window.TO_CONTENT.getSettings().enabled, false);
  assert.equal(window.TO_CONTENT.getSettings().theme, 'gmail');
  window.TO_CONTENT.updateOption('theme', 'outlook');
  assert.equal(settings.get('theme'), 'outlook');
});
