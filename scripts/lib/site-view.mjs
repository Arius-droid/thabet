// عرض الأصل: نسخ ملفاته إلى site/d/ وتجهيز محتواها — مستخرج حرفياً من site.mjs
import { readFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { SITE, walk } from './site-shared.mjs';
import { md2html } from './site-md.mjs';

export function assetView(dir) {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const pub = join(SITE, 'd', m.slug);
  mkdirSync(pub, { recursive: true });
  for (const rel of walk(dir).map((p) => relative(dir, p))) {
    if (rel === 'manifest.json') continue;
    const dest = join(pub, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(dir, rel), dest);
  }
  const shown = (m.files || []).map((f) => f.path).filter((p) => !['SCOPE.md', 'EVIDENCE.md', 'README.md'].includes(p));
  const codeFiles = shown.length ? shown : (m.files || []).map((f) => f.path);
  const raw = Object.fromEntries(codeFiles.map((p) => [p, readFileSync(join(dir, p), 'utf8')]));
  const context = ['SCOPE.md', 'README.md'].filter((f) => existsSync(join(dir, f)))
    .map((f) => `\n\n=== ${f} ===\n` + readFileSync(join(dir, f), 'utf8')).join('');
  return { m, pub: `d/${m.slug}`, raw, context,
    scopeHtml: existsSync(join(dir, 'SCOPE.md')) ? md2html(readFileSync(join(dir, 'SCOPE.md'), 'utf8')) : '',
    evidHtml: existsSync(join(dir, 'EVIDENCE.md')) ? md2html(readFileSync(join(dir, 'EVIDENCE.md'), 'utf8')) : '',
    readmeHtml: existsSync(join(dir, 'README.md')) ? md2html(readFileSync(join(dir, 'README.md'), 'utf8')) : '' };
}
