const pageViewer = document.querySelector('#page-viewer');

if (typeof pageViewer?.showModal === 'function') {
  const title = pageViewer.querySelector('[data-page-title]');
  const image = pageViewer.querySelector('[data-page-image]');
  const original = pageViewer.querySelector('[data-page-original]');
  let opener;

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const link = event.target.closest('a[data-page]');
    if (!link) return;

    const preview = link.querySelector('img');
    if (!preview) return;

    title.textContent = link.dataset.page;
    image.alt = preview.alt;
    image.src = link.href;
    original.href = link.href;
    opener = link;
    pageViewer.showModal();
    pageViewer.scrollTop = 0;
    event.preventDefault();
  });

  pageViewer.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
  });
}
