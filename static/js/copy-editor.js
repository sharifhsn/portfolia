// Personal drafts are applied only to a URL explicitly opened in edit mode.
export function editCopy(doc) {
  const key = 'portfolio-copy:' + location.pathname;
  let edits = {};
  try { edits = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
  const panel = doc.createElement('aside');
  panel.className = 'copy-editor';
  panel.setAttribute('aria-label', 'Text editor');
  panel.innerHTML = '<strong>Edit text</strong><span role="status">Click text to edit</span><button type="button">Export changes</button><a>Exit</a>';
  const status = panel.querySelector('[role=status]');
  const exit = new URL(location.href);
  exit.searchParams.delete('edit');
  panel.querySelector('a').href = exit.href;
  doc.body.append(panel);
  function bind(container) {
    const targets = 'h1,h2,h3,p,dt a,dd,.project-post h3 a,.index-links a,.hero-pre,.project-label,.view-pill,.space-name,.space-line,.dock-profile strong,.dock-profile span,.folder-name,.menu a';
    const found = [...container.querySelectorAll(targets)];
    if (container.matches?.(targets)) found.unshift(container);
    for (const target of found) {
      if (target.closest('.copy-editor,.view-switch,[data-site-mark],.sr-only')) continue;
      for (const [index,node] of [...target.childNodes].entries()) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const before = node.textContent;
        const identity = [target.closest('[id]')?.id || '',target.closest('a')?.getAttribute('href') || '',target.tagName,before,index].join('|');
        const span = doc.createElement('span');
        span.className = 'editable-copy';
        span.contentEditable = 'plaintext-only';
        span.tabIndex = 0;
        span.setAttribute('role','textbox');
        span.setAttribute('aria-label','Edit ' + before.trim());
        span.textContent = Object.hasOwn(edits,identity) ? edits[identity].after : before;
        node.replaceWith(span);
        span.addEventListener('input', () => {
          const after = span.textContent;
          if (after === before) delete edits[identity];
          else edits[identity] = {before, after};
          try { localStorage.setItem(key,JSON.stringify(edits)); status.textContent = 'Draft saved on this device'; }
          catch { status.textContent = 'Storage unavailable · export to save'; }
        });
      }
    }
  }
  bind(doc.body);
  const labels = doc.querySelector('.space-labels');
  if (labels) new MutationObserver(records => {
    for (const r of records) for (const el of r.addedNodes) if (el.nodeType === 1) bind(el);
  }).observe(labels,{childList:true,subtree:true});
  doc.addEventListener('click', e => {
    if (e.target.closest('.editable-copy')) { e.preventDefault(); e.stopPropagation(); e.target.focus(); }
  },true);
  doc.addEventListener('keydown', e => {
    if (e.target.closest('.editable-copy')) e.stopPropagation();
  },true);
  panel.querySelector('button').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({path:location.pathname,changes:Object.values(edits)},null,2)],{type:'application/json'}));
    const a = doc.createElement('a'); a.href=url; a.download='portfolio-'+(location.pathname.split('/').filter(Boolean).pop()||'home')+'-copy.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
}
