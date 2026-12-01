document.addEventListener('DOMContentLoaded', () => {
  const successBanner = document.getElementById('success-banner');
  window.setTimeout(() => {
    successBanner.classList.add('paui-banner-alert--fading');
    successBanner.addEventListener('transitionend', () => {
      successBanner.hidden = true;
      successBanner.classList.remove('paui-banner-alert--fading');
    }, { once: true });
  }, 3000);
});
