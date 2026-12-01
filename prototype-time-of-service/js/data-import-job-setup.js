document.addEventListener('DOMContentLoaded', () => {
  const successBanner = document.getElementById('success-banner');
  let bannerFadeTimer = window.setTimeout(() => {
    successBanner.classList.add('paui-banner-alert--fading');
    successBanner.addEventListener('transitionend', () => {
      successBanner.hidden = true;
      successBanner.classList.remove('paui-banner-alert--fading');
    }, { once: true });
  }, 3000);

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

  // ── Mandatory field validation (Display name / FHIR OID) ─────────
  const nextBtn = document.getElementById('next-btn');
  const displayNameInput = document.getElementById('display-name');
  const displayNameField = document.getElementById('display-name-field');
  const fhirOidInput = document.getElementById('fhir-oid');
  const fhirOidField = document.getElementById('fhir-oid-field');
  const fhirOidError = document.getElementById('fhir-oid-error');

  const isFhirOidValid = () => fhirOidInput.value.trim().startsWith('urn:oid:');

  const updateNextState = () => {
    const hasEmpty = displayNameInput.value.trim() === '' || fhirOidInput.value.trim() === '';
    const hasBadFormat = fhirOidInput.value.trim() !== '' && !isFhirOidValid();
    nextBtn.classList.toggle('is-disabled', hasEmpty || hasBadFormat);
  };

  displayNameInput.addEventListener('input', () => {
    if (displayNameInput.value.trim() !== '') {
      displayNameField.classList.remove('has-error');
    }
    updateNextState();
  });

  displayNameInput.addEventListener('blur', () => {
    if (displayNameInput.value.trim() === '') {
      displayNameField.classList.add('has-error');
    }
  });

  fhirOidInput.addEventListener('input', () => {
    const trimmed = fhirOidInput.value.trim();
    if (trimmed === '') {
      fhirOidError.textContent = 'Mandatory field';
    } else if (!isFhirOidValid()) {
      fhirOidError.textContent = 'Format must be urn:oid:';
    } else {
      fhirOidField.classList.remove('has-error');
    }
    updateNextState();
  });

  fhirOidInput.addEventListener('blur', () => {
    const trimmed = fhirOidInput.value.trim();
    if (trimmed === '' || !isFhirOidValid()) {
      fhirOidField.classList.add('has-error');
    }
  });

  updateNextState();

  // ── File remove button (inert for now) ────────────────────────────
  document.getElementById('remove-file-btn').addEventListener('click', () => {});

  // ── Processing window time picker ─────────────────────────────────
  const pad2 = (n) => String(n).padStart(2, '0');

  const timeFields = {
    start: {
      field: document.getElementById('window-start-field'),
      hour: document.getElementById('window-start-hour'),
      minute: document.getElementById('window-start-minute'),
    },
    end: {
      field: document.getElementById('window-end-field'),
      hour: document.getElementById('window-end-hour'),
      minute: document.getElementById('window-end-minute'),
    },
  };

  let activeField = 'start';

  Object.entries(timeFields).forEach(([key, { field }]) => {
    field.addEventListener('focusin', () => {
      activeField = key;
    });
  });

  const picker = document.getElementById('time-picker');
  const pickerTrigger = document.getElementById('time-picker-trigger');
  const hourCol = document.getElementById('time-picker-hours');
  const minuteCol = document.getElementById('time-picker-minutes');
  const doneBtn = document.getElementById('time-picker-done');

  const buildColumn = (container, count) => {
    for (let i = 0; i < count; i++) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'time-picker__item';
      item.textContent = pad2(i);
      item.dataset.value = pad2(i);
      container.appendChild(item);
    }
  };

  buildColumn(hourCol, 24);
  buildColumn(minuteCol, 60);

  const syncSelection = () => {
    const { hour, minute } = timeFields[activeField];
    hourCol.querySelectorAll('.time-picker__item').forEach((item) => {
      item.classList.toggle('is-selected', item.dataset.value === hour.value);
    });
    minuteCol.querySelectorAll('.time-picker__item').forEach((item) => {
      item.classList.toggle('is-selected', item.dataset.value === minute.value);
    });
  };

  const openPicker = () => {
    syncSelection();
    picker.hidden = false;
    pickerTrigger.setAttribute('aria-expanded', 'true');
  };

  const closePicker = () => {
    picker.hidden = true;
    pickerTrigger.setAttribute('aria-expanded', 'false');
  };

  pickerTrigger.addEventListener('click', () => {
    if (picker.hidden) {
      openPicker();
    } else {
      closePicker();
    }
  });

  hourCol.addEventListener('click', (event) => {
    const item = event.target.closest('.time-picker__item');
    if (!item) return;
    timeFields[activeField].hour.value = item.dataset.value;
    syncSelection();
  });

  minuteCol.addEventListener('click', (event) => {
    const item = event.target.closest('.time-picker__item');
    if (!item) return;
    timeFields[activeField].minute.value = item.dataset.value;
    syncSelection();
  });

  doneBtn.addEventListener('click', closePicker);

  document.addEventListener('click', (event) => {
    if (!picker.hidden && !event.target.closest('#processing-window')) {
      closePicker();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closePicker();
    }
  });

  [timeFields.start.hour, timeFields.start.minute, timeFields.end.hour, timeFields.end.minute].forEach((input) => {
    input.addEventListener('blur', () => {
      const num = parseInt(input.value, 10);
      const max = input === timeFields.start.hour || input === timeFields.end.hour ? 23 : 59;
      input.value = pad2(Number.isNaN(num) ? 0 : Math.min(Math.max(num, 0), max));
    });
  });

  [timeFields.start.hour, timeFields.end.hour].forEach((hourInput) => {
    hourInput.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const current = parseInt(hourInput.value, 10) || 0;
      const delta = event.key === 'ArrowUp' ? 1 : -1;
      hourInput.value = pad2((current + delta + 24) % 24);
    });
  });

  [timeFields.start.minute, timeFields.end.minute].forEach((minuteInput) => {
    minuteInput.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const current = parseInt(minuteInput.value, 10) || 0;
      const delta = event.key === 'ArrowUp' ? 1 : -1;
      minuteInput.value = pad2((current + delta + 60) % 60);
    });
  });

  // ── Next: test photo retrieval, then move to the final screen ─────
  const overlay = document.getElementById('testing-overlay');
  const backBtn = document.getElementById('back-btn');

  nextBtn.addEventListener('click', () => {
    if (nextBtn.classList.contains('is-disabled')) return;

    displayNameInput.disabled = true;
    fhirOidInput.disabled = true;
    trigger.disabled = true;
    timeFields.start.hour.disabled = true;
    timeFields.start.minute.disabled = true;
    timeFields.end.hour.disabled = true;
    timeFields.end.minute.disabled = true;
    pickerTrigger.disabled = true;
    document.getElementById('processing-window').classList.add('is-disabled');
    document.getElementById('upload-btn').classList.add('is-disabled');
    document.getElementById('uploaded-file-btn').classList.add('is-disabled');
    document.getElementById('remove-file-btn').disabled = true;
    nextBtn.classList.add('is-disabled');
    backBtn.classList.add('is-disabled');
    clearTimeout(bannerFadeTimer);
    successBanner.classList.remove('paui-banner-alert--fading');
    successBanner.hidden = true;

    overlay.hidden = false;

    window.setTimeout(() => {
      window.location.href = 'data-import-job-setup-final.html';
    }, 1500);
  });
});
