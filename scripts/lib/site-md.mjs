// محوّل Markdown → HTML مصغّر — مستخرج حرفياً من site.mjs
/* ── Markdown → HTML (مصغّر، بلا اعتماديات) ───────────────────────────────── */
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
export function md2html(src) {
  const lines = src.replace(/^---[\s\S]*?---\n/, '').split('\n');
  const out = []; let list = null, inCode = false, code = [], table = null;
  const flushList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const flushTable = () => {
    if (!table) return;
    const [head, ...rows] = table.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r));
    const cells = (r) => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
    out.push('<table><thead><tr>' + cells(head).map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>'
      + rows.map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
    table = null;
  };
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    if (/^```/.test(l)) {
      if (inCode) { out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = []; inCode = false; }
      else { flushList(); flushTable(); inCode = true; }
      continue;
    }
    if (inCode) { code.push(raw); continue; }
    if (/^\s*\|.*\|/.test(l)) { flushList(); (table ||= []).push(l); continue; }
    flushTable();
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flushList(); out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); continue; }
    if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { flushList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = l.match(/^\s*(\d+)\.\s+(.*)/))) { if (list !== 'ol') { flushList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[2])}</li>`); continue; }
    if (/^>\s?/.test(l)) { flushList(); out.push(`<blockquote>${inline(l.replace(/^>\s?/, ''))}</blockquote>`); continue; }
    if (!l.trim()) { flushList(); continue; }
    flushList(); out.push(`<p>${inline(l)}</p>`);
  }
  flushList(); flushTable();
  if (inCode && code.length) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
  return out.join('\n');
}
