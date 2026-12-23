// The onboarding test pattern (ConnectToEpicTestingModal in ps-admin-ui): Continue runs the
// test behind a modal that can't be dismissed, and the result arrives as a banner. A pass
// moves on; anything else keeps the customer on the step with what to do next.
//
// Prototype only: results are simulated. A page's `?result=` query value forces one.
window.wizardCheck = (() => {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="loader-card">
      <img class="hex-spinner" src="../assets/hex-spinner.svg" alt="" aria-hidden="true" />
      <p class="loader-card__text"></p>
    </div>`;

  const banner = document.createElement('div');
  banner.className = 'paui-banner-alert';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.innerHTML = `
    <div class="paui-banner-alert__header">
      <img class="paui-banner-alert__icon" alt="" aria-hidden="true" />
      <div class="paui-banner-alert__title-row">
        <span class="paui-banner-alert__title"></span>
        <button type="button" class="paui-banner-alert__close" aria-label="Dismiss">
          <img src="../assets/icon-close-small.svg" alt="" aria-hidden="true" />
        </button>
      </div>
    </div>
    <p class="paui-banner-alert__body"></p>`;

  // A pass is just a green check, shown briefly before the caller moves on. The text is
  // for screen readers only.
  const resultOverlay = document.createElement('div');
  resultOverlay.className = 'modal-overlay modal-overlay--clear';
  resultOverlay.hidden = true;
  resultOverlay.setAttribute('role', 'status');
  resultOverlay.innerHTML = `
    <div class="result-check">
      <img class="result-check__icon" src="../assets/icon-banner-success.svg" alt="" aria-hidden="true" />
      <span class="visually-hidden loader-card__text"></span>
    </div>`;

  document.addEventListener('DOMContentLoaded', () => {
    document.body.append(overlay);
    document.body.append(resultOverlay);
    document.querySelector('.wizard-stack').prepend(banner);
    banner.querySelector('.paui-banner-alert__close').addEventListener('click', hideBanner);
  });

  // Everything behind the modal (footer actions, header exit link, row copy buttons) is
  // disabled while the check runs — the overlay's z-index hides them visually, but without
  // this they're still reachable by keyboard (Tab skips stacking order) or a stray click.
  const setActionsDisabled = (disabled) => {
    document.querySelectorAll('.wizard-actions a, .wizard-actions button, .wizard-stepper__exit, .settings-row__copy').forEach((el) => {
      el.classList.toggle('is-disabled', disabled);
      el.setAttribute('aria-disabled', String(disabled));
      el.tabIndex = disabled ? -1 : 0;
      if (el.tagName === 'BUTTON') el.disabled = disabled;

      const icon = el.querySelector('img');
      if (icon && el.classList.contains('settings-row__copy') && el.dataset.tooltip !== 'Copied') {
        icon.src = disabled ? '../assets/icon-copy-grey.svg' : '../assets/icon-copy-blue.svg';
      }
    });
  };

  const ICONS = { success: 'icon-banner-success.svg', error: 'icon-banner-error.svg', info: 'icon-banner-info.svg' };

  // Options: `wide` uses the wider banner; `closable: false` hides the dismiss button.
  const showBanner = (kind, title, body, { wide = false, closable = true } = {}) => {
    banner.className = `paui-banner-alert paui-banner-alert--${kind}`;
    banner.classList.toggle('paui-banner-alert--wide', wide);
    banner.classList.toggle('paui-banner-alert--no-close', !closable);
    banner.querySelector('.paui-banner-alert__icon').src = `../assets/${ICONS[kind]}`;
    banner.querySelector('.paui-banner-alert__title').textContent = title;
    banner.querySelector('.paui-banner-alert__body').innerHTML = body;
    banner.hidden = false;
  };

  const hideBanner = () => {
    banner.hidden = true;
  };

  // Runs `decide` behind the modal and resolves with its result.
  const run = (label, decide) => new Promise((resolve) => {
    hideBanner();
    setActionsDisabled(true);
    overlay.querySelector('.loader-card__text').textContent = label;
    overlay.hidden = false;
    window.setTimeout(() => {
      overlay.hidden = true;
      setActionsDisabled(false);
      resolve(new URLSearchParams(location.search).get('result') || decide());
    }, 1500);
  });

  // Shows the green check for `duration` ms, fading in and out, then resolves.
  const showResult = (title, duration = 900) => new Promise((resolve) => {
    setActionsDisabled(true);
    resultOverlay.querySelector('.loader-card__text').textContent = title;
    resultOverlay.hidden = false;
    requestAnimationFrame(() => resultOverlay.classList.add('is-visible'));
    window.setTimeout(() => {
      resultOverlay.classList.remove('is-visible');
      window.setTimeout(() => {
        resultOverlay.hidden = true;
        setActionsDisabled(false);
        resolve();
      }, 200);
    }, duration);
  });

  return { run, showBanner, hideBanner, showResult };
})();
