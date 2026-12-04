document.addEventListener('DOMContentLoaded', () => {
  const patients = [
    { name: 'Linda Moreno', mrn: 'LM-MRN-01' },
    { name: 'Isabella Johnson', mrn: 'IJ-MRN-01' },
    { name: 'Emma Sophia Johnson', mrn: 'EJ-MRN-01' },
  ];

  const nameEl = document.getElementById('selected-patient-name');
  const mrnEl = document.getElementById('selected-patient-mrn');
  const value = document.getElementById('test-patient-value');
  const panel = document.getElementById('test-patient-panel');
  const dropdown = document.getElementById('test-patient-select');
  const trigger = document.getElementById('test-patient-trigger');

  const closePanel = () => {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  };

  const openPanel = () => {
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  };

  const selectPatient = (patient) => {
    nameEl.textContent = patient.name;
    mrnEl.textContent = `MRN: ${patient.mrn}`;
    value.textContent = patient.name;
  };

  panel.innerHTML = '';
  patients.forEach((patient, index) => {
    const item = document.createElement('li');
    item.className = 'dropdown__item' + (index === 0 ? ' is-selected' : '');
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
    item.textContent = patient.name;
    item.addEventListener('click', () => {
      panel.querySelectorAll('.dropdown__item').forEach((other) => {
        other.classList.remove('is-selected');
        other.setAttribute('aria-selected', 'false');
      });
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
      selectPatient(patient);
      closePanel();
    });
    panel.appendChild(item);
  });

  selectPatient(patients[0]);

  trigger.addEventListener('click', () => {
    if (panel.hidden) {
      openPanel();
    } else {
      closePanel();
    }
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

  // ── Send test message ────────────────────────────────────────────────
  const backBtn = document.getElementById('back-btn');
  const skipBtn = document.getElementById('skip-btn');
  const sendBtn = document.getElementById('send-btn');
  const overlay = document.getElementById('sending-overlay');
  const sendHref = sendBtn.getAttribute('href');

  sendBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (sendBtn.classList.contains('is-disabled')) return;

    overlay.hidden = false;

    trigger.disabled = true;
    backBtn.classList.add('is-disabled');
    backBtn.setAttribute('aria-disabled', 'true');
    skipBtn.disabled = true;
    skipBtn.classList.add('is-disabled');
    sendBtn.classList.add('is-disabled');
    sendBtn.setAttribute('aria-disabled', 'true');

    window.setTimeout(() => {
      window.location.href = sendHref;
    }, 1500);
  });

  backBtn.addEventListener('click', (event) => {
    if (backBtn.classList.contains('is-disabled')) {
      event.preventDefault();
    }
  });
});
