(() => {
  const overlay = document.getElementById('page-loader');
  const mainEl = document.querySelector('main');
  const nextBtn = document.getElementById('next-btn');

  if (!overlay || !nextBtn) return;

  nextBtn.addEventListener('click', (event) => {
    if (nextBtn.classList.contains('is-disabled') || nextBtn.getAttribute('aria-disabled') === 'true') return;
    const href = nextBtn.getAttribute('href');
    if (!href || href === '#') return;
    event.preventDefault();
    if (mainEl) mainEl.hidden = true;
    overlay.hidden = false;
    window.setTimeout(() => {
      window.location.href = href;
    }, 1500);
  });
})();
