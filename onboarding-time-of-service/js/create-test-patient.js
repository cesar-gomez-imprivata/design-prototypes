document.addEventListener('DOMContentLoaded', () => {
  const testPatients = {
    'LM-MRN-01': 'Linda Moreno',
    'IJ-MRN-01': 'Isabella Johnson',
    'EJ-MRN-01': 'Emma Sophia Johnson',
  };

  // ── Identifier type dropdown ────────────────────────────────────────
  const dropdown = document.getElementById('identifier-type');
  const trigger = document.getElementById('identifier-type-trigger');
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

  // ── MRN required field ───────────────────────────────────────────────
  const mrnInput = document.getElementById('mrn');
  const mrnField = mrnInput.closest('.field');
  const nextBtn = document.getElementById('next-btn');

  const updateNextState = () => {
    const disabled = mrnInput.value.trim() === '';
    nextBtn.classList.toggle('is-disabled', disabled);
    if (disabled) {
      nextBtn.setAttribute('aria-disabled', 'true');
    } else {
      nextBtn.removeAttribute('aria-disabled');
    }
  };

  mrnInput.addEventListener('input', () => {
    if (mrnInput.value.trim() !== '') {
      mrnField.classList.remove('has-error');
    }
    updateNextState();
  });

  mrnInput.addEventListener('blur', () => {
    if (mrnInput.value.trim() === '') {
      mrnField.classList.add('has-error');
    }
  });

  const overlay = document.getElementById('fetching-overlay');
  const connectedBanner = document.getElementById('fhir-connected-banner');

  if (window.sessionStorage.getItem('test-patient-mode') === 'edit') {
    connectedBanner.hidden = true;
  } else {
    window.setTimeout(() => {
      connectedBanner.classList.add('paui-banner-alert--fading');
      connectedBanner.addEventListener('transitionend', () => {
        connectedBanner.hidden = true;
        connectedBanner.classList.remove('paui-banner-alert--fading');
      }, { once: true });
    }, 3000);
  }

  nextBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (nextBtn.classList.contains('is-disabled')) return;

    const mrn = mrnInput.value.trim();
    const patientName = testPatients[mrn];
    const cameFromBack = window.sessionStorage.getItem('test-patient-mode') === 'edit';
    window.sessionStorage.removeItem('test-patient-mode');

    overlay.hidden = false;
    connectedBanner.hidden = true;
    nextBtn.classList.add('is-disabled');
    nextBtn.setAttribute('aria-disabled', 'true');

    window.setTimeout(() => {
      if (!patientName) {
        window.sessionStorage.setItem('test-patient-status', 'error');
        window.location.href = 'test-patient.html';
        return;
      }

      let patients;
      if (cameFromBack) {
        patients = [{ name: patientName, mrn }];
      } else {
        patients = JSON.parse(window.sessionStorage.getItem('test-patients') || '[]');
        const existing = patients.find((patient) => patient.mrn === mrn);
        if (existing) {
          existing.name = patientName;
        } else {
          patients.push({ name: patientName, mrn });
        }
      }
      window.sessionStorage.setItem('test-patients', JSON.stringify(patients));
      window.sessionStorage.setItem('test-patient-status', 'success');
      window.location.href = 'test-patient.html';
    }, 1500);
  });

  updateNextState();
});
