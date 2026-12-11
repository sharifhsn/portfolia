const menu = document.querySelector('.view-switch');
if (menu) {
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
}

if (menu && new URLSearchParams(location.search).get('edit') === 'text') {
  import(menu.dataset.editor).then(({ editCopy }) => editCopy(document));
}
