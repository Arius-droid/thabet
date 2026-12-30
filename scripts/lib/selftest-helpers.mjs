// أدوات sandbox والتنفيذ لحالات selftest — مستخرجة حرفياً من selftest.mjs
import { readFileSync, writeFileSync, mkdtempSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;

export function sandbox() {
  const d = mkdtempSync(join(tmpdir(), 'thabet-test-'));
  for (const sub of ['assets', 'scripts', 'templates', 'standards']) cpSync(join(ROOT, sub), join(d, sub), { recursive: true });
  for (const f of ['llms.txt', 'INDEX.md']) if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(d, f));
  return d;
}
export function seal(dir) {
  try { execFileSync('node', ['scripts/library.mjs', 'seal'], { cwd: dir, encoding: 'utf8' }); } catch {}
}
export function exec(dir, script, args = []) {
  try { return { out: execFileSync('node', [script, ...args], { cwd: dir, encoding: 'utf8' }), code: 0 }; }
  catch (e) { return { out: (e.stdout || '') + (e.stderr || ''), code: e.status ?? 1 }; }
}
export const run = (dir, args = []) => exec(dir, 'scripts/validate.mjs', args);
export const M = {
  ripple: 'assets/components/tb-ripple-btn',
  tabs: 'assets/components/tb-tabs',
  stat: 'assets/components/tb-stat',
  prompt: 'assets/prompts/tb-scope-aware-review',
};
export const patch = (dir, rel, fn) => { const p = join(dir, rel); writeFileSync(p, fn(readFileSync(p, 'utf8'))); };
export const patchJson = (dir, rel, fn) => { const p = join(dir, rel); const m = JSON.parse(readFileSync(p, 'utf8')); fn(m); writeFileSync(p, JSON.stringify(m, null, 2)); };

/* كل حالة: ما الانحراف، وما النص الذي يجب أن يظهر في الرفض */
