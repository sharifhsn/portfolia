// Résumé page. Without this script each dot links to that line's work further
// down. With it: a line, its dot or a tile opens that work in the pane, one
// plate at a time; on a narrow screen the pane opens under the line.

/** Index of the plate to show after moving `by` from `current`, clamped. */
export function step(current, by, count) {
  return Math.min(Math.max(current + by, 0), count - 1);
}

/** The key in a `#v-KEY` hash, or null. */
export function keyFromHash(hash) {
  const match = /^#v-([\w-]+)$/.exec(hash || '');
  return match ? match[1] : null;
}

function steps(doc, section, sprite) {
  const plates = [...section.querySelectorAll('.plate')];
  if (plates.length === 0) return null;
  let current = 0;
  const bar = doc.createElement('div');
  bar.className = 'steps';
  const make = (tag, className, html) => {
    const el = doc.createElement(tag);
    el.className = className;
    if (html) el.innerHTML = html;
    return el;
  };
  const icon = name => `<svg class="glyph" aria-hidden="true"><use href="${sprite}#${name}"></use></svg>`;
  const prev = make('button', 'step', `${icon('prev')}<span class="sr-only">Previous</span>`);
  const next = make('button', 'step', `${icon('next')}<span class="sr-only">Next</span>`);
  const dots = make('span', 'dots');
  const label = make('span', 'label');
  const dotButtons = plates.map((plate, i) => {
    const dot = make('button', 'dot');
    const name = make('span', 'sr-only');
    name.textContent = plate.querySelector('figcaption')?.textContent ?? String(i + 1);
    dot.append(name);
    dot.type = 'button';
    dot.addEventListener('click', () => go(i));
    dots.append(dot);
    return dot;
  });
  prev.type = next.type = 'button';
  const go = i => {
    current = i;
    plates.forEach((plate, j) => plate.classList.toggle('is-current', j === i));
    dotButtons.forEach((dot, j) => dot.setAttribute('aria-current', String(j === i)));
    label.textContent = plates[i].querySelector('figcaption')?.textContent ?? '';
    prev.disabled = i === 0;
    next.disabled = i === plates.length - 1;
  };
  prev.addEventListener('click', () => go(step(current, -1, plates.length)));
  next.addEventListener('click', () => go(step(current, 1, plates.length)));
  if (plates.length > 1) {
    bar.append(dots, label, make('span', 'spacer'), prev, next);
    plates[0].before(bar);
  }
  go(0);
  return by => go(step(current, by, plates.length));
}

export function init(doc = document, media = globalThis.matchMedia, win = globalThis) {
  const desk = doc.querySelector('.resume-desk');
  if (!desk) return;
  const pane = desk.querySelector('.resume-pane');
  const sections = new Map([...pane.querySelectorAll('.visual')].map(s => [s.dataset.visual, s]));
  const tiles = new Map([...pane.querySelectorAll('.tile')].map(t => [t.dataset.visual, t]));
  const lines = new Map([...desk.querySelectorAll('.resume-content a.entry')].map(a => [a.dataset.visual, a.closest('p')]));
  const sprite = pane.querySelector('use')?.getAttribute('href')?.split('#')[0] ?? '/static/img/desktop.svg';
  const steppers = new Map([...sections].map(([key, section]) => [key, steps(doc, section, sprite)]));
  const narrow = () => Boolean(media?.('(max-width: 960px)').matches);
  let open = null;

  desk.classList.add('is-live');

  const close = () => {
    if (!open) return;
    sections.get(open).classList.remove('is-open');
    lines.get(open)?.classList.remove('is-line');
    if (pane.parentElement !== desk) desk.append(pane);
    open = null;
    win.history?.replaceState?.(null, '', win.location?.pathname ?? '');
  };

  const show = key => {
    if (!sections.has(key)) return;
    close();
    open = key;
    const line = lines.get(key);
    sections.get(key).classList.add('is-open');
    line?.classList.add('is-line');
    if (narrow() && line) {
      // Under the line and its bullets.
      const end = line.nextElementSibling?.tagName === 'UL' ? line.nextElementSibling : line;
      end.after(pane);
    }
    pane.scrollTop = 0;
    win.history?.replaceState?.(null, '', `#v-${key}`);
    sections.get(key).querySelector('.visual-close')?.focus({ preventScroll: true });
  };

  for (const [key, line] of lines) {
    if (!line) continue;
    line.addEventListener('click', event => {
      // Real links inside the line (a project's site) keep working.
      const link = event.target.closest?.('a');
      if (link && !link.classList.contains('entry')) return;
      event.preventDefault();
      if (open === key) close(); else show(key);
    });
    const tile = tiles.get(key);
    line.addEventListener('mouseenter', () => tile?.classList.add('is-hint'));
    line.addEventListener('mouseleave', () => tile?.classList.remove('is-hint'));
  }
  for (const [key, tile] of tiles) {
    tile.addEventListener('click', event => {
      event.preventDefault();
      show(key);
      lines.get(key)?.scrollIntoView?.({ block: 'nearest' });
    });
    tile.addEventListener('mouseenter', () => lines.get(key)?.classList.add('is-hint'));
    tile.addEventListener('mouseleave', () => lines.get(key)?.classList.remove('is-hint'));
  }
  for (const section of sections.values()) {
    const button = section.querySelector('.visual-close');
    if (!button) continue;
    button.hidden = false;
    button.addEventListener('click', () => {
      const line = lines.get(open);
      close();
      line?.querySelector('a.entry')?.focus({ preventScroll: true });
    });
  }
  doc.addEventListener('keydown', event => {
    if (!open || event.target.closest?.('input, textarea, select')) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowLeft') steppers.get(open)?.(-1);
    else if (event.key === 'ArrowRight') steppers.get(open)?.(1);
  });

  const initial = keyFromHash(win.location?.hash);
  if (initial) show(initial);
}

if (typeof document !== 'undefined') init();
