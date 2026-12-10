// Home page desktop. Without this script every icon is a plain link.
// With it: a click on a folder opens its window (a second click, a double
// click or Open goes to the site), Writing and Experiments open a window that
// lists their latest entries, and the menu bar toggle switches between the
// folders and the world map, remembered per visitor.

const STORE = 'desk-view';
const VIEWS = ['folders', 'world'];

export function readView(storage) {
  try {
    const view = storage?.getItem(STORE);
    return VIEWS.includes(view) ? view : 'folders';
  } catch {
    return 'folders';
  }
}

export function writeView(storage, view) {
  try { storage?.setItem(STORE, view); } catch { /* private mode: the view just isn't remembered */ }
}

/** Should a click on an icon open its window instead of following the link? */
export function opensWindow(event, isOpen, narrow) {
  if (narrow || isOpen) return false;
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function init(doc = document, storage = globalThis.localStorage, media = globalThis.matchMedia) {
  const desk = doc.querySelector('.desk');
  if (!desk) return;
  const toggle = desk.querySelector('.desk-views');
  const stage = desk.querySelector('.world-stage');
  const win = desk.querySelector('.desk-window');
  const narrow = () => Boolean(media?.('(max-width: 760px)').matches);
  const iconUse = win.querySelector('.window-icon .glyph use');
  const sprite = iconUse.getAttribute('href').split('#')[0];
  const panes = [...win.querySelectorAll('[data-pane]')];
  let open = null;

  const close = () => {
    if (!open) return;
    open.classList.remove('is-open');
    win.hidden = true;
    open = null;
  };

  const setView = (view, remember) => {
    desk.dataset.view = view;
    for (const button of toggle.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
    }
    // Only the visible view's links take focus.
    for (const link of stage.querySelectorAll('a')) link.setAttribute('tabindex', view === 'world' ? '0' : '-1');
    if (view === 'world') close();
    if (remember) writeView(storage, view);
  };

  const show = (item, pane, host) => {
    close();
    open = item;
    item.classList.add('is-open');
    for (const p of panes) p.hidden = p.dataset.pane !== pane;
    win.querySelector('.window-host').textContent = host;
    win.querySelector('.window-open').href = item.href;
    win.className = pane === 'site' ? `desk-window f-${item.className.match(/f-([\w-]+)/)?.[1] ?? ''}` : 'desk-window is-list';
    win.hidden = false;
    win.querySelector('.window-open').focus();
  };

  const showFolder = folder => {
    const { name, summary, glyph, tip } = folder.dataset;
    win.querySelector('.window-name').textContent = name;
    win.querySelector('.window-summary').textContent = summary;
    iconUse.setAttribute('href', `${sprite}#${glyph}`);
    show(folder, 'site', tip);
  };

  const bind = (item, onOpen) => {
    item.addEventListener('click', event => {
      if (!opensWindow(event, open === item, narrow())) return;
      event.preventDefault();
      onOpen(item);
    });
    item.addEventListener('dblclick', () => { globalThis.location.href = item.href; });
  };

  for (const folder of desk.querySelectorAll('.folder')) bind(folder, showFolder);
  for (const item of desk.querySelectorAll('.doc[data-doc]')) {
    const key = item.dataset.doc;
    if (!panes.some(p => p.dataset.pane === key)) continue;
    bind(item, () => show(item, key, `sharifhsn.dev${new URL(item.href).pathname}`));
  }

  win.querySelector('.window-close').addEventListener('click', () => {
    const item = open;
    close();
    item?.focus();
  });
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !open) return;
    const item = open;
    close();
    item.focus();
  });
  doc.addEventListener('click', event => {
    if (open && !event.target.closest?.('.folder, .doc, .desk-window')) close();
  });

  for (const button of toggle.querySelectorAll('button')) {
    button.addEventListener('click', () => setView(button.dataset.view, true));
  }
  toggle.hidden = false;
  stage.hidden = false;
  setView(readView(storage), false);
}

if (typeof document !== 'undefined') init();
