/* tb-tabs.js — تبديل الوصولية: ARIA + لوحة مفاتيح + احترام الاتجاه
   بلا اعتماديات. لا innerHTML. لا شبكة. لا تخزين. */
export function initTabs(root = document) {
  const scope = root.querySelectorAll ? root : root.parentElement;
  const tabs = Array.from(scope.querySelectorAll('.tb-tabs__tab[role="tab"]'));
  if (!tabs.length) return () => {};

  const panelFor = (tab) => {
    const id = tab.getAttribute('aria-controls');
    if (!id) {
      console.warn('[tb-tabs] تبويب بلا aria-controls — لن تُبدَّل لوحته:', tab);
      return null;
    }
    const panel = scope.getElementById ? scope.getElementById(id) : document.getElementById(id);
    if (!panel) console.warn('[tb-tabs] لوحة مفقودة بالمعرّف:', id);
    return panel;
  };
  const panels = tabs.map(panelFor);

  const onKey = (e) => {
    const host = e.currentTarget.closest('.tb-tabs');
    const rtl = getComputedStyle(host).direction === 'rtl';
    const nextKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = rtl ? 'ArrowRight' : 'ArrowLeft';
    const i = tabs.indexOf(e.currentTarget);
    if (e.key === nextKey) { e.preventDefault(); activate(tabs[(i + 1) % tabs.length]); }
    else if (e.key === prevKey) { e.preventDefault(); activate(tabs[(i - 1 + tabs.length) % tabs.length]); }
    else if (e.key === 'Home') { e.preventDefault(); activate(tabs[0]); }
    else if (e.key === 'End') { e.preventDefault(); activate(tabs[tabs.length - 1]); }
  };
  const onClick = (e) => activate(e.currentTarget, false);

  function activate(tab, moveFocus = true) {
    if (!tab) return;
    const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    // نقل التركيز قبل إخفاء اللوحة حتى لا يقفز التركيز إلى <body>
    const activePanel = active ? panels[tabs.indexOf(active)] : null;
    if (activePanel && !activePanel.hidden && activePanel.contains(document.activeElement)) tab.focus();

    tabs.forEach((t, i) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const p = panels[i];
      if (p) p.hidden = !on;
    });
    if (moveFocus) tab.focus();
    tab.dispatchEvent(new CustomEvent('tb-tabs:change', { bubbles: true, detail: { id: tab.id } }));
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', onClick);
    tab.addEventListener('keydown', onKey);
  });
  activate(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0], false);

  return () => tabs.forEach((tab) => {
    tab.removeEventListener('click', onClick);
    tab.removeEventListener('keydown', onKey);
  });
}

if (typeof window !== 'undefined') {
  const boot = () => document.querySelectorAll('.tb-tabs').forEach((el) => initTabs(el));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
}
