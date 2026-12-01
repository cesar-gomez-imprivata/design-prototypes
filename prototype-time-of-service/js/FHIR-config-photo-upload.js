document.addEventListener('DOMContentLoaded', () => {
  const successBanner = document.getElementById('success-banner');
  window.setTimeout(() => {
    successBanner.classList.add('paui-banner-alert--fading');
    successBanner.addEventListener('transitionend', () => {
      successBanner.hidden = true;
      successBanner.classList.remove('paui-banner-alert--fading');
    }, { once: true });
  }, 3000);

  // ── Patient identifier dropdown ──────────────────────────────────────
  const dropdown = document.getElementById('patient-identifier');
  const trigger = document.getElementById('patient-identifier-trigger');
  const panel = dropdown.querySelector('.dropdown__panel');
  const value = dropdown.querySelector('.dropdown__value');
  const items = dropdown.querySelectorAll('.dropdown__item');

  const closePanel = () => {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  };

  const openPanel = () => {
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  };

  trigger.addEventListener('click', () => {
    if (panel.hidden) {
      openPanel();
    } else {
      closePanel();
    }
  });

  items.forEach((item) => {
    item.addEventListener('click', () => {
      items.forEach((other) => {
        other.classList.remove('is-selected');
        other.setAttribute('aria-selected', 'false');
      });
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
      value.textContent = item.dataset.value;
      closePanel();
    });
  });

  document.addEventListener('click', (event) => {
    if (!dropdown.contains(event.target)) {
      closePanel();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closePanel();
    }
  });

  // ── Mandatory field validation ───────────────────────────────────────
  const nextBtn = document.getElementById('next-btn');
  const requiredInputs = [
    document.getElementById('hl7-assigning-system'),
    document.getElementById('hl7-identifier-system'),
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

  requiredInputs.forEach((input) => {
    const field = input.closest('.field');

    input.addEventListener('input', () => {
      if (input.value.trim() !== '') {
        field.classList.remove('has-error');
      }
      updateNextState();
    });

    input.addEventListener('blur', () => {
      if (input.value.trim() === '') {
        field.classList.add('has-error');
      }
      updateNextState();
    });
  });

  nextBtn.addEventListener('click', (event) => {
    if (nextBtn.classList.contains('is-disabled')) {
      event.preventDefault();
    }
  });

  updateNextState();
});
