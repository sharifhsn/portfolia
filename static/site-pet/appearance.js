// One preference for the public pages. Keep each site's default until chosen.
(() => {
  const script = document.currentScript;
  const site = script.dataset.site;
  const root = document.documentElement;
  const targets = {
    main: '.site-header nav', riir: 'header .head nav', wedeo: 'header .meta-links',
    cargo: 'header .bar-right', vm: 'header nav', lev: 'header nav',
    triage: 'header.bar', juice: 'header', passkey: 'header nav'
  };
  const native = ['imre','bomain','softmap','areweguiyet'].includes(site);
  if ((!native && !Object.hasOwn(targets,site)) || root.hasAttribute('data-appearance')) return;
  root.dataset.appearance = site;
  function preference() {
    try {
      const cookie = document.cookie.match(/(?:^|;\s*)sharifAppearance=(light|dark)(?:;|$)/);
      if (cookie) return cookie[1];
    } catch {}
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
  }
  function save(mode) {
    if (mode !== 'light' && mode !== 'dark') return;
    try { localStorage.setItem('theme', mode); } catch {}
    if (/(^|\.)sharifhsn\.dev$/.test(location.hostname)) {
      try { document.cookie = 'sharifAppearance=' + mode + '; Domain=sharifhsn.dev; Path=/; Max-Age=31536000; Secure; SameSite=Lax'; } catch {}
    }
  }
  const media = matchMedia('(prefers-color-scheme: dark)');
  const fallback = () => site === 'triage' ? (media.matches ? 'dark' : 'light')
      : ['main','wedeo','cargo','imre'].includes(site) ? 'dark' : 'light';
  if (!native) root.dataset.theme = preference() || fallback();
  function install() {
    const existing = document.querySelector('header button.theme');
    if (native && !existing) return;
    const homeMenu = site === 'main' && document.querySelector('details.view-switch');
    const parent = document.querySelector(targets[site] || 'header');
    if (!existing && !homeMenu && !parent) return;
    const button = existing || document.createElement('button');
    if (!existing) {
      button.type = 'button';
      button.className = 'appearance-switch';
      if (homeMenu) homeMenu.before(button);
      else parent.append(button);
    }
    const icons = {
      dark: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
      light: '<path d="M21 13a9 9 0 0 1-10-10 9.1 9.1 0 1 0 10 10Z"/>'
    };
    function apply(mode) {
      const changed = root.dataset.theme !== mode;
      root.dataset.theme = mode;
      if (existing) {
        button.toggleAttribute('data-dark',mode === 'dark');
        try { if (localStorage.getItem('theme') !== mode) localStorage.setItem('theme',mode); } catch {}
      } else {
        root.style.colorScheme = mode;
        button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[mode] + '</svg>';
        const color = document.querySelector('meta[name="theme-color"]');
        if (color) color.content = mode === 'light' ? '#fafbf9' : '#101419';
      }
      button.title = mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      button.setAttribute('aria-label', button.title);
      if (changed) dispatchEvent(new Event('themechange'));
    }
    function sync() {
      const mode = preference();
      if (mode || !existing) apply(mode || fallback());
    }
    button.addEventListener('click', () => {
      if (existing) {
        queueMicrotask(() => { save(root.dataset.theme); sync(); });
      } else {
        const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        save(next);
        apply(next);
      }
    });
    sync();
    addEventListener('pageshow', sync);
    addEventListener('storage', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
    media.addEventListener('change', sync);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once:true });
  else install();
})();
