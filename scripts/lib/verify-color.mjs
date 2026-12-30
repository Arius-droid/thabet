// حساب التباين WCAG 2.1 — مستخرج حرفياً من verify.mjs
export const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };
export function parseColor(str, vars) {
  if (!str) return null;
  let s = String(str).trim().replace(/;$/, '');
  const vr = s.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\s*\)$/);
  if (vr) return parseColor(vars?.get(vr[1]) ?? vr[2], vars);
  if (NAMED[s.toLowerCase()]) return NAMED[s.toLowerCase()];
  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
  }
  const fn = s.match(/^(?:rgba?|hsla?)\(([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1].split(/[,\/]|(?:\s+)/).map((x) => x.trim()).filter(Boolean);
    if (/^hsl/i.test(fn[0])) {
      const [h, sat, lig] = parts.map((p) => parseFloat(p));
      const a = parts[3] !== undefined ? (parseFloat(parts[3]) > 1 ? parts[3] / 100 : parseFloat(parts[3])) : 1;
      return [...hsl2rgb(h, sat / 100, lig / 100), a];
    }
    const nums = parts.slice(0, 3).map((p) => p.endsWith('%') ? Math.round(parseFloat(p) * 2.55) : parseFloat(p));
    if (nums.some(Number.isNaN)) return null;
    const a = parts[3] !== undefined ? (parseFloat(parts[3]) > 1 ? parseFloat(parts[3]) / 255 : parseFloat(parts[3])) : 1;
    return [...nums, a];
  }
  return null;
}
export function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const seg = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6];
  return seg.map((v) => Math.round((v + m) * 255));
}
export const blend = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3])).concat(1);
export const lum = (c) => {
  const [r, g, b] = c.slice(0, 3).map((v) => {
    const s = Math.max(0, Math.min(255, v)) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
