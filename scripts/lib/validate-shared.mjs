// ثوابت الحارس وأدواته — مستخرجة من validate.mjs (تقسيم وحدات الرفع)
// تنبيه: هذا الملف في scripts/lib/ لذا ROOT يصعد درجتين لا واحدة
import { readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TYPES = ['component', 'prompt', 'template', 'workflow', 'pattern'];
export const AUTONOMY = ['L0', 'L1', 'L2', 'NA'];
export const STATUS = ['draft', 'testing', 'review', 'approved', 'retired', 'rejected'];
export const RISK = ['low', 'medium', 'high', 'critical'];
export const DOMAINS = ['cosmetic', 'rtl', 'security', 'content', 'automation', 'research', 'general'];
export const SHA = /^[a-f0-9]{64}$/;
export const BANNED = [/تدقيق\s+أمني/i, /security\s+audited/i, /bug\s*-?\s*free/i, /خالٍ\s+من\s+الثغرات/i,
  /مضمون\s*100/, /100%\s*(safe|secure)/i, /works\s+everywhere/i, /يعمل\s+في\s+كل/, /بلا\s+أي\s+قيود/i];
export const SECRET = /\b(sk-[A-Za-z0-9]{12,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|api[_-]?key\s*[:=]\s*['"][^'"]{12,}|Bearer\s+[A-Za-z0-9._-]{20,})\b/i;

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
export const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

export function physicalProps(path, raw, a) {
  const css = /\.css$/.test(path);
  // تعليق يشرح المشكلة ليس خاصية مستعملة
  raw = /\.css$/.test(path) ? raw.replace(/\/\*[\s\S]*?\*\//g, '') : raw;
  const re = css
    ? /(?:^|[\s{;])(?:margin|padding|border)-(?:left|right)\s*:|(?:^|[\s{;])(?:left|right|top|bottom)\s*:|text-align\s*:\s*(?:left|right)\s*;/g
    : /\.(?:style\s*\.)?(?:left|right|margin-left|margin-right|padding-left|padding-right)\s*=/g;
  raw.split('\n').forEach((line, i) => {
    if (/tb-allow:/.test(line)) return;
    const hit = line.match(re);
    if (hit) a.warn.push(`${relative(ROOT, path)}:${i + 1} خاصية فيزيائية (${hit[0].trim()}) → استخدم الخصائص المنطقية أو أضف /* tb-allow: سبب */`);
  });
}
