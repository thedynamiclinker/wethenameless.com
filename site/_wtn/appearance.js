(() => {
  const storageKey = 'wethenameless-appearance';
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let appearance = 'sun';

  try {
    if (localStorage.getItem(storageKey) === 'moon') appearance = 'moon';
  } catch {
    // The toggle also works when storage is unavailable.
  }

  function applyAppearance() {
    document.documentElement.dataset.appearance = appearance;
    themeColor.content = appearance === 'moon' ? '#1e211e' : '#f8f4ec';
  }

  applyAppearance();

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.appearance-toggle');
    const glyph = toggle.querySelector('span');

    function renderToggle() {
      const isMoon = appearance === 'moon';
      const label = `switch to ${isMoon ? '日' : '月'}`;
      glyph.textContent = isMoon ? '月' : '日';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }

    renderToggle();
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      appearance = appearance === 'moon' ? 'sun' : 'moon';
      applyAppearance();
      renderToggle();
      try {
        localStorage.setItem(storageKey, appearance);
      } catch {
        // Keep this page's appearance for the rest of the visit.
      }
    });
  }, { once: true });
})();
