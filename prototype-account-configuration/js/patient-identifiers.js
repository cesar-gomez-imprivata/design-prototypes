(() => {
  const banner = document.querySelector('.paui-banner-alert');
  if (banner) {
    setTimeout(() => {
      banner.classList.add('paui-banner-alert--fading');
      banner.addEventListener('transitionend', () => {
        banner.hidden = true;
      }, { once: true });
    }, 3000);
  }

  const inputs = Array.from(document.querySelectorAll('.field input'));
  const nextBtn = document.getElementById('next-btn');
  const nextHref = nextBtn.getAttribute('href');

  const updateNextState = () => {
    const hasAnyError = inputs.some((input) => input.value.trim() === '');
    nextBtn.classList.toggle('is-disabled', hasAnyError);
    if (hasAnyError) {
      nextBtn.setAttribute('aria-disabled', 'true');
      nextBtn.setAttribute('href', '#');
    } else {
      nextBtn.removeAttribute('aria-disabled');
      nextBtn.setAttribute('href', nextHref);
    }
  };

  inputs.forEach((input) => {
    input.addEventListener('input', () => {
      input.closest('.field').classList.toggle('has-error', input.value.trim() === '');
      updateNextState();
    });
  });

  updateNextState();
})();
