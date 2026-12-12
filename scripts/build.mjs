// Packages the extension and the install page into dist/:
//   dist/threads-themes-v<version>.zip   versioned release asset
//   dist/threads-themes.zip              stable name for ".../releases/latest/download/"
//   dist/threads-themes.user.js         standalone userscript for release and Pages
//   dist/site/                           static install page (GitHub Pages)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from './check.mjs';
import { DIST_DIR, EXT_DIR, ROOT, listFiles, repoSlug } from './lib.mjs';
import { buildUserscript } from './userscript.mjs';
import { createZip } from './zip.mjs';

const { manifest, pkg } = check();
const version = manifest.version;

rmSync(DIST_DIR, { recursive: true, force: true });
mkdirSync(DIST_DIR, { recursive: true });

// Only ship what Chrome needs: skip docs and dotfiles.
const files = listFiles(EXT_DIR).filter((f) => !f.endsWith('.md') && !f.split('/').some((p) => p.startsWith('.')));
const zip = createZip(files.map((name) => ({ name, data: readFileSync(join(EXT_DIR, name)) })));

const versionedName = `threads-themes-v${version}.zip`;
writeFileSync(join(DIST_DIR, versionedName), zip);
writeFileSync(join(DIST_DIR, 'threads-themes.zip'), zip);
console.log(`✔ ${versionedName} (${files.length} files, ${(zip.length / 1024).toFixed(1)} KiB)`);

const slug = repoSlug(pkg);
const userscript = join(DIST_DIR, 'threads-themes.user.js');
writeFileSync(userscript, buildUserscript(manifest, slug));
console.log('✔ threads-themes.user.js');

// Install page
const siteOut = join(DIST_DIR, 'site');
cpSync(join(ROOT, 'site'), siteOut, { recursive: true });
cpSync(userscript, join(siteOut, 'threads-themes.user.js'));
const indexPath = join(siteOut, 'index.html');
const html = readFileSync(indexPath, 'utf8')
  .replaceAll('{{VERSION}}', version)
  .replaceAll('{{REPO_URL}}', `https://github.com/${slug}`)
  .replaceAll('{{DOWNLOAD_URL}}', `https://github.com/${slug}/releases/latest/download/threads-themes.zip`);
writeFileSync(indexPath, html);
cpSync(join(EXT_DIR, 'icons', 'icon128.png'), join(siteOut, 'icon128.png'));
console.log('✔ dist/site/');
