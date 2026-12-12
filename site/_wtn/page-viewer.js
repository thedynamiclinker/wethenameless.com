const pageViewer = document.querySelector('#page-viewer');

if (typeof pageViewer?.showModal === 'function') {
  const title = pageViewer.querySelector('[data-page-title]');
  const image = pageViewer.querySelector('[data-page-image]');
  const original = pageViewer.querySelector('[data-page-original]');
  const previous = pageViewer.querySelector('[data-page-step="-1"]');
  const next = pageViewer.querySelector('[data-page-step="1"]');
  const pages = Array.from(document.querySelectorAll('a[data-page-order]'))
    .sort((left, right) => Number(left.dataset.pageOrder) - Number(right.dataset.pageOrder));
  let opener;
  let pageIndex;

  function showPage(index) {
    const page = pages[index];
    if (!page) return;

    pageIndex = index;
    title.textContent = page.dataset.page;
    image.alt = page.querySelector('img').alt;
    image.src = page.href;
    original.href = page.href;
    const focused = document.activeElement;
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    if (focused === previous && previous.disabled) next.focus();
    if (focused === next && next.disabled) previous.focus();
    pageViewer.scrollTop = 0;
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const link = event.target.closest('a[data-page-order]');
    const index = pages.indexOf(link);
    if (index === -1) return;

    opener = link;
    showPage(index);
    pageViewer.showModal();
    event.preventDefault();
  });

  previous.addEventListener('click', () => showPage(pageIndex - 1));
  next.addEventListener('click', () => showPage(pageIndex + 1));
  pageViewer.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showPage(pageIndex - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      showPage(pageIndex + 1);
    }
  });

  pageViewer.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
  });
}
