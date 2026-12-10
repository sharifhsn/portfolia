// Home page desktop. Without this script the folders are plain links.
// With it: a click opens the folder's window (a second click, a double click
// or Open goes to the site), and the view toggle switches between the folders
// and the world map, remembered per visitor.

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

/** Should a click on a folder open its window instead of following the link? */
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
  let open = null;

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

  const close = () => {
    if (!open) return;
    open.classList.remove('is-open');
    win.hidden = true;
    open = null;
  };

  const show = folder => {
    close();
    open = folder;
    folder.classList.add('is-open');
    const { name, summary, glyph, tip } = folder.dataset;
    win.querySelector('.window-host').textContent = tip;
    win.querySelector('.window-name').textContent = name;
    win.querySelector('.window-summary').textContent = summary;
    win.querySelector('.window-open').href = folder.href;
    iconUse.setAttribute('href', `${sprite}#${glyph}`);
    win.className = `desk-window f-${folder.className.match(/f-([\w-]+)/)?.[1] ?? ''}`;
    win.hidden = false;
    win.querySelector('.window-open').focus();
  };

  for (const folder of desk.querySelectorAll('.folder')) {
    folder.addEventListener('click', event => {
      if (!opensWindow(event, open === folder, narrow())) return;
      event.preventDefault();
      show(folder);
    });
    folder.addEventListener('dblclick', () => { globalThis.location.href = folder.href; });
  }
  win.querySelector('.window-close').addEventListener('click', () => {
    const folder = open;
    close();
    folder?.focus();
  });
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !open) return;
    const folder = open;
    close();
    folder.focus();
  });
  doc.addEventListener('click', event => {
    if (open && !event.target.closest?.('.folder, .desk-window')) close();
  });

  for (const button of toggle.querySelectorAll('button')) {
    button.addEventListener('click', () => setView(button.dataset.view, true));
  }
  toggle.hidden = false;
  stage.hidden = false;
  setView(readView(storage), false);
}

if (typeof document !== 'undefined') init();
