document.addEventListener('DOMContentLoaded', () => {
  const copyBtn = document.getElementById('copy-jwk-btn');
  const copyIcon = document.getElementById('copy-jwk-icon');
  const jwkValue = document.querySelector('.jwk-row__value');
  let copyResetTimer = null;
  let isCopyCoolingDown = false;

  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(jwkValue.textContent.trim());

    isCopyCoolingDown = true;
    copyIcon.src = '../assets/icon-copy-grey.svg';
    copyBtn.classList.add('is-disabled');
    copyBtn.setAttribute('aria-disabled', 'true');
    copyBtn.disabled = true;
    copyBtn.dataset.tooltip = 'Copied';
    window.appTooltip.show(copyBtn);
    window.appTooltip.lock();

    clearTimeout(copyResetTimer);
    copyResetTimer = window.setTimeout(() => {
      isCopyCoolingDown = false;
      copyIcon.src = '../assets/icon-copy-blue.svg';
      copyBtn.classList.remove('is-disabled');
      copyBtn.removeAttribute('aria-disabled');
      copyBtn.disabled = false;
      copyBtn.dataset.tooltip = 'Copy';
      window.appTooltip.unlock(copyBtn);
    }, 2000);
  });

  // ── Mandatory field validation ───────────────────────────────────────
  const nextBtn = document.getElementById('next-btn');
  const requiredInputs = [
    document.getElementById('hl7v2-endpoint'),
    document.getElementById('receiving-facility'),
    document.getElementById('receiving-application'),
  ];

  const updateNextState = () => {
    const hasError = requiredInputs.some((input) => input.closest('.field').classList.contains('has-error'));
    nextBtn.classList.toggle('is-disabled', hasError);
    if (hasError) {
      nextBtn.setAttribute('aria-disabled', 'true');
    } else {
      nextBtn.removeAttribute('aria-disabled');
    }
  };

  const hl7v2Input = document.getElementById('hl7v2-endpoint');
  const hl7v2Field = document.getElementById('hl7v2-endpoint-field');
  const hl7v2Error = document.getElementById('hl7v2-endpoint-error');

  requiredInputs.forEach((input) => {
    const field = input.closest('.field');

    input.addEventListener('input', () => {
      if (input.value.trim() !== '') {
        field.classList.remove('has-error');
      }
      if (input === hl7v2Input) {
        hl7v2Error.textContent = 'Mandatory field';
      }
      updateNextState();
    });

    input.addEventListener('blur', () => {
      if (input.value.trim() === '') {
        field.classList.add('has-error');
        if (input === hl7v2Input) {
          hl7v2Error.textContent = 'Mandatory field';
        }
      }
      updateNextState();
    });
  });

  const backBtn = document.getElementById('back-btn');
  const overlay = document.getElementById('testing-overlay');
  const failureBanner = document.getElementById('failure-banner');
  const nextHref = nextBtn.getAttribute('href');

  const setBackgroundDisabled = (disabled) => {
    requiredInputs.forEach((input) => {
      input.disabled = disabled;
    });
    if (disabled) {
      window.appTooltip.forceHide();
    }
    if (disabled || !isCopyCoolingDown) {
      copyBtn.disabled = disabled;
      copyBtn.classList.toggle('is-disabled', disabled);
      copyIcon.src = disabled ? '../assets/icon-copy-grey.svg' : '../assets/icon-copy-blue.svg';
      if (disabled) {
        copyBtn.setAttribute('aria-disabled', 'true');
      } else {
        copyBtn.removeAttribute('aria-disabled');
      }
    }
    backBtn.classList.toggle('is-disabled', disabled);
    if (disabled) {
      backBtn.setAttribute('aria-disabled', 'true');
    } else {
      backBtn.removeAttribute('aria-disabled');
    }
  };

  nextBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (nextBtn.classList.contains('is-disabled')) return;

    failureBanner.hidden = true;
    overlay.hidden = false;
    setBackgroundDisabled(true);
    nextBtn.classList.add('is-disabled');
    nextBtn.setAttribute('aria-disabled', 'true');

    window.setTimeout(() => {
      overlay.hidden = true;
      setBackgroundDisabled(false);

      if (hl7v2Input.value.trim().toLowerCase() === 'fail') {
        hl7v2Field.classList.add('has-error');
        hl7v2Error.textContent = 'The format is wrong';
        failureBanner.hidden = false;
        failureBanner.classList.remove('paui-banner-alert--fading');
        window.setTimeout(() => {
          failureBanner.classList.add('paui-banner-alert--fading');
          failureBanner.addEventListener('transitionend', () => {
            failureBanner.hidden = true;
            failureBanner.classList.remove('paui-banner-alert--fading');
          }, { once: true });
        }, 3000);
        updateNextState();
      } else {
        window.location.href = nextHref;
      }
    }, 1500);
  });

  backBtn.addEventListener('click', (event) => {
    if (backBtn.classList.contains('is-disabled')) {
      event.preventDefault();
    }
  });

  updateNextState();
});
