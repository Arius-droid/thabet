// seal: يثبّت بصمة كل ملف، فلا يستطيع أحد تعديل نص معتمد بصمت
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ROOT, SHA, walk, assetDirs, read, C, arg } from './library-shared.mjs';

export function seal() {
  const only = arg('--asset');
  const today = new Date().toISOString().slice(0, 10);
  for (const dir of assetDirs()) {
    if (only && !dir.endsWith(only)) continue;
    const m = read(dir);
    const files = walk(dir)
      .map((p) => relative(dir, p).split(sep).join('/'))
      .filter((r) => r !== 'manifest.json')
      .map((r) => ({ path: r, sha256: SHA(readFileSync(join(dir, r))) }))
      .sort((a, b) => a.path.localeCompare(b.path));
    m.files = files;
    m.sealed_at = today;
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
    console.log(`${C('seal', 36)} ${relative(ROOT, dir)}  ${files.length} ملفاً مثبّتاً`);
  }
}

export function seal1(dir) {
  const m = read(dir);
  m.files = walk(dir).map((p) => relative(dir, p).split(sep).join('/')).filter((r) => r !== 'manifest.json')
    .map((r) => ({ path: r, sha256: SHA(readFileSync(join(dir, r))) })).sort((a, b) => a.path.localeCompare(b.path));
  m.sealed_at = new Date().toISOString().slice(0, 10);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
}
