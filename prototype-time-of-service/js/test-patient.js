document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('patient-list');
  const patients = JSON.parse(window.sessionStorage.getItem('test-patients') || '[]');

  patients.forEach((patient) => {
    const row = document.createElement('div');
    row.className = 'summary-row summary-row--patient';
    row.innerHTML = `
      <div class="summary-row__details">
        <p class="summary-row__label">${patient.name}</p>
        <p class="summary-row__value">MRN: ${patient.mrn}</p>
      </div>
    `;
    list.appendChild(row);
  });

  const fadeOutBanner = (banner) => {
    window.setTimeout(() => {
      banner.classList.add('paui-banner-alert--fading');
      banner.addEventListener('transitionend', () => {
        banner.hidden = true;
        banner.classList.remove('paui-banner-alert--fading');
      }, { once: true });
    }, 3000);
  };

  const status = window.sessionStorage.getItem('test-patient-status');
  window.sessionStorage.removeItem('test-patient-status');

  if (status === 'error') {
    const errorBanner = document.getElementById('error-banner');
    errorBanner.hidden = false;
    fadeOutBanner(errorBanner);
  } else {
    const successBanner = document.getElementById('success-banner');
    successBanner.hidden = false;
    fadeOutBanner(successBanner);
  }

  const nextBtn = document.getElementById('next-btn');
  const hasPatients = patients.length > 0;
  nextBtn.classList.toggle('is-disabled', !hasPatients);
  if (hasPatients) {
    nextBtn.removeAttribute('aria-disabled');
  } else {
    nextBtn.setAttribute('aria-disabled', 'true');
  }

  document.getElementById('back-btn').addEventListener('click', () => {
    window.sessionStorage.setItem('test-patient-mode', 'edit');
  });

  document.getElementById('add-another-btn').addEventListener('click', () => {
    window.sessionStorage.removeItem('test-patient-mode');
  });

  nextBtn.addEventListener('click', (event) => {
    if (nextBtn.classList.contains('is-disabled')) {
      event.preventDefault();
    }
  });
});
