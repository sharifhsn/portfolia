// Home page desktop. Without this script every icon is a plain link.
// With it: a click on a folder (or its plot in the Space, space.js) opens its
// window (a second click, a double click or Open goes to the site), and
// Writing and Experiments open a window that lists their latest entries.

/** Should a click on an icon open its window instead of following the link? */
export function opensWindow(event, isOpen, narrow) {
  if (narrow || isOpen) return false;
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function init(doc = document, media = globalThis.matchMedia) {
  const desk = doc.querySelector('.desk');
  if (!desk) return;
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
    if (open && !event.target.closest?.('.folder, .doc, .desk-window, .space')) close();
  });

}

if (typeof document !== 'undefined') init();
