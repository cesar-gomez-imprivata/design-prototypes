(function () {
  const loader = document.getElementById('loader');
  const capturePanel = document.getElementById('capture-panel');
  const video = capturePanel.querySelector('video');
  const feedback = capturePanel.querySelector('.liveness-feedback');

  const urlParams = new URLSearchParams(window.location.search);
  const patientId = urlParams.get('patient');
  const initialMode = urlParams.get('mode');
  const isIsabella = isIsabellaPatient(patientId);
  if (patientId) {
    populatePatientCardFromRecord(patientId, { swapPhoto: patientId !== 'linda-moreno' });
  }

  if (patientId && patientId !== 'linda-moreno' && video) {
    const source = video.querySelector('source');
    if (isIsabella) {
      if (source) { source.src = 'assets/videos/isabella.mp4'; video.load(); }
      video.poster = '../assets/images/photo-isabella-johnson-enrolled.png';
      video.removeAttribute('style');
      video.style.objectPosition = 'center -50px';
    } else {
      if (source) { source.src = 'assets/videos/emma.mp4'; video.load(); }
      video.poster = 'assets/images/emma.png';
      video.style.objectPosition = '';
      video.style.width = '180%';
      video.style.height = '100%';
      video.style.objectFit = 'cover';
      video.style.objectPosition = '-180px -30px';
      video.style.display = 'block';
    }
  }

  function isIsabellaPatient(id) {
    if (!id) return false;
    let patients;
    try {
      patients = JSON.parse(localStorage.getItem('cosmosemr:patients') || '{}');
    } catch (_) {
      return false;
    }
    const record = patients[id];
    const name = (record && record.name) || '';
    return name.trim().toLowerCase() === 'isabella johnson';
  }

  function populatePatientCardFromRecord(id, options) {
    let patients;
    try {
      patients = JSON.parse(localStorage.getItem('cosmosemr:patients') || '{}');
    } catch (_) {
      return;
    }
    const record = patients[id];
    if (!record) return;

    const nameEl = document.getElementById('pc-name');
    const dobEl = document.getElementById('pc-dob');
    const addressEl = document.getElementById('pc-address');
    const mrnEl = document.getElementById('pc-mrn');
    const emailEl = document.getElementById('pc-email');
    const phoneEl = document.getElementById('pc-phone');
    const photoEl = document.getElementById('pc-enrollment-photo');

    if (nameEl) {
      const nameText = formatLastNameFirst(record.name);
      nameEl.textContent = nameText;
      if (nameText) nameEl.setAttribute('title', nameText);
    }
    if (dobEl) {
      const ageLabel = record.age === null || record.age === undefined ? '' : ' (' + record.age + ' yrs)';
      dobEl.textContent = (record.dob || '') + ageLabel;
    }
    if (addressEl) addressEl.textContent = formatAddress(record);
    if (mrnEl) {
      const mrnValue = record.mrn || '';
      mrnEl.textContent = 'MRN:' + mrnValue;
      mrnEl.dataset.mrn = mrnValue;
      if (mrnValue) mrnEl.setAttribute('title', 'MRN:' + mrnValue);
    }
    if (emailEl) {
      const emailText = record.email || '';
      emailEl.textContent = emailText;
      if (emailText) emailEl.setAttribute('title', emailText);
    }
    if (phoneEl) phoneEl.textContent = record.phone || '';
    if (photoEl && options && options.swapPhoto) {
      photoEl.src = (record.name || '').trim().toLowerCase() === 'isabella johnson'
        ? '../assets/images/photo-isabella-johnson-enrolled.png'
        : 'assets/images/emma.png';
      photoEl.alt = 'Enrollment photo of ' + (record.name || '');
    }
  }

  function formatLastNameFirst(name) {
    if (!name) return '';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return name;
    const last = parts[parts.length - 1];
    const first = parts.slice(0, parts.length - 1).join(' ');
    return last + ', ' + first;
  }

  function formatAddress(record) {
    const street = [record.address1, record.address2].filter(Boolean).join(' ');
    const cityLine = [record.city, record.state].filter(Boolean).join(', ');
    return [street, cityLine, record.zip].filter(Boolean).join(' ').trim();
  }
  const CENTER_TEXT = 'Center face and look at the camera';
  const CAPTURING_TEXT = 'Capturing image, hold still';
  let timer;
  let feedbackTimer;

  const headerActions = document.querySelector('.header-actions');

  function showLoader() {
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    loader.hidden = false;
    loader.style.display = '';
    capturePanel.hidden = true;
    capturePanel.style.display = 'none';
    if (headerActions) headerActions.hidden = true;
    capturePanel.classList.remove('capturing', 'processing', 'verified');
    const leftPanel = document.getElementById('left-panel');
    if (leftPanel) {
      leftPanel.classList.remove('verified');
    }
    const banner = document.getElementById('success-banner');
    if (banner) {
      banner.hidden = true;
    }
    const captureBtn = document.getElementById('capture-btn');
    if (captureBtn) {
      captureBtn.disabled = false;
      captureBtn.removeAttribute('aria-disabled');
    }
    if (video) {
      try { video.pause(); } catch (_) {}
      try { video.currentTime = 0; } catch (_) {}
    }
    if (feedback) {
      feedback.textContent = CENTER_TEXT;
    }
  }

  function showCapture() {
    loader.hidden = true;
    loader.style.display = 'none';
    capturePanel.hidden = false;
    capturePanel.style.display = '';
    if (headerActions) headerActions.hidden = false;
    capturePanel.classList.remove('capturing', 'processing', 'capture-end', 'submit', 'verified');
    const leftPanel = document.getElementById('left-panel');
    if (leftPanel) {
      leftPanel.classList.remove('verified');
    }
    const banner = document.getElementById('success-banner');
    if (banner) {
      banner.hidden = true;
    }
    const captureBtn = document.getElementById('capture-btn');
    if (captureBtn) {
      captureBtn.disabled = false;
      captureBtn.removeAttribute('aria-disabled');
    }
    if (video) {
      video.play().catch(() => {});
    }
    if (feedback) {
      feedback.textContent = CENTER_TEXT;
      clearTimeout(feedbackTimer);
    }
    if (captureBtn && !captureBtn.disabled) {
      captureBtn.classList.add('force-focus-ring');
      captureBtn.focus({ preventScroll: true });
    }
  }

  function showLiveness() {
    capturePanel.classList.add('capturing');
    const tips = document.getElementById('photo-tips-banner');
    if (tips) tips.hidden = true;
    const captureBtn = document.getElementById('capture-btn');
    if (captureBtn) {
      captureBtn.classList.remove('force-focus-ring');
      captureBtn.disabled = true;
      captureBtn.setAttribute('aria-disabled', 'true');
    }
    if (feedback) {
      feedback.textContent = CENTER_TEXT;
    }
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () {
      if (feedback) {
        feedback.textContent = CAPTURING_TEXT;
      }
      feedbackTimer = setTimeout(showCapturing, 1000);
    }, 1500);
  }

  function isUpdatePhotoMode() {
    const appWindow = document.querySelector('.app-window');
    return !!(appWindow && appWindow.classList.contains('update-photo'));
  }

  function showCapturing() {
    capturePanel.classList.remove('capturing');
    capturePanel.classList.add('processing');
    if (video) {
      try { video.pause(); } catch (_) {}
    }
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () {
      if (isUpdatePhotoMode()) {
        showCaptureEnd();
      } else {
        showVerified();
      }
    }, 2000);
  }

  function showCaptureEnd() {
    capturePanel.classList.remove('processing', 'capturing', 'submit');
    capturePanel.classList.add('capture-end');
    const recaptureBtn = document.getElementById('recapture-btn');
    const submitBtn = document.getElementById('submit-btn');
    if (recaptureBtn) {
      recaptureBtn.disabled = false;
      recaptureBtn.removeAttribute('aria-disabled');
    }
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.removeAttribute('aria-disabled');
      submitBtn.classList.add('force-focus-ring');
      submitBtn.focus({ preventScroll: true });
    }
  }

  function showSubmit() {
    capturePanel.classList.remove('capture-end');
    capturePanel.classList.add('submit');
    const recaptureBtn = document.getElementById('recapture-btn');
    const submitBtn = document.getElementById('submit-btn');
    if (recaptureBtn) {
      recaptureBtn.disabled = true;
      recaptureBtn.setAttribute('aria-disabled', 'true');
    }
    if (submitBtn) {
      submitBtn.classList.remove('force-focus-ring');
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-disabled', 'true');
    }
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(showVerified, 2000);
  }

  function showVerified() {
    capturePanel.classList.remove('processing', 'capturing', 'capture-end', 'submit');
    capturePanel.classList.add('verified');
    const leftPanel = document.getElementById('left-panel');
    if (leftPanel) {
      leftPanel.classList.add('verified');
    }
    const banner = document.getElementById('success-banner');
    if (banner) {
      banner.hidden = false;
    }
    const isUpdatePhoto = document.querySelector('.app-window')?.classList.contains('update-photo');
    const bannerTitle = document.querySelector('#success-banner .success-banner-title');
    if (bannerTitle) {
      bannerTitle.textContent = isUpdatePhoto
        ? 'Enrollment photo successfully updated'
        : 'Patient successfully verified';
    }
    const doneBtn = document.getElementById('done-btn');
    if (doneBtn) {
      doneBtn.classList.add('force-focus-ring');
      doneBtn.focus({ preventScroll: true });
    }
  }

  function start() {
    const launching = document.getElementById('launching-screen');
    if (launching) launching.hidden = false;
    showLoader();
    clearTimeout(timer);
    if (initialMode === 'update-photo') {
      timer = setTimeout(function () {
        if (launching) launching.hidden = true;
        startUpdatePhotoFlow();
      }, 1000);
    } else {
      timer = setTimeout(function () {
        if (launching) launching.hidden = true;
        showCapture();
      }, 1000);
    }
  }

  start();
  window.addEventListener('pageshow', start);

  const captureBtn = document.getElementById('capture-btn');
  if (captureBtn) {
    captureBtn.addEventListener('click', showLiveness);
    window.addEventListener('focus', () => {
      if (!capturePanel.hidden && !captureBtn.disabled) {
        captureBtn.focus({ preventScroll: true });
      }
    });
  }

  const recaptureBtn = document.getElementById('recapture-btn');
  if (recaptureBtn) {
    recaptureBtn.addEventListener('click', function () {
      if (isUpdatePhotoMode()) {
        const tips = document.getElementById('photo-tips-banner');
        if (tips) tips.hidden = false;
      }
      showCapture();
      if (video) { try { video.play().catch(() => {}); } catch (_) {} }
    });
  }

  const submitBtn = document.getElementById('submit-btn');
  if (submitBtn) {
    submitBtn.addEventListener('click', showSubmit);
  }

  document.addEventListener('focusout', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('force-focus-ring')) {
      e.target.classList.remove('force-focus-ring');
    }
  });
  document.addEventListener('pointerdown', function (e) {
    document.querySelectorAll('.force-focus-ring').forEach(function (el) {
      if (el !== e.target && !el.contains(e.target)) {
        el.classList.remove('force-focus-ring');
      }
    });
  });

  function closeAppWindow() {
    const appWindow = document.querySelector('.app-window');
    if (appWindow) {
      appWindow.classList.add('closing');
    }
  }

  function dismiss(reason) {
    if (reason === 'open-patient') {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ source: 'gd-coach', progressOrder: 8, resumePatientId: patientId || null }, '*');
        }
      } catch (_) {}
    }
    closeAppWindow();
    document.documentElement.style.overflow = 'hidden';
    if (window.parent !== window) {
      window.parent.postMessage({ source: 'identify-workflow', reason: reason }, '*');
    }
  }

  const doneBtn = document.getElementById('done-btn');
  if (doneBtn) {
    doneBtn.addEventListener('click', () => dismiss('open-patient'));
  }

  const closeWinBtn = document.querySelector('.win-btn-close');
  if (closeWinBtn) {
    closeWinBtn.addEventListener('click', () => dismiss('close'));
  }

  const copyBtn = document.querySelector('.copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const mrnEl = document.querySelector('.patient-mrn span');
      const mrn = mrnEl?.dataset?.mrn ?? mrnEl?.textContent?.replace(/^MRN:\s*/, '') ?? '';
      navigator.clipboard?.writeText(mrn).catch(() => {});
    });
  }

  function startUpdatePhotoFlow() {
    const appWindow = document.querySelector('.app-window');
    const pageTitle = document.getElementById('page-title-text');
    const tips = document.getElementById('photo-tips-banner');
    if (appWindow) appWindow.classList.add('update-photo');
    if (pageTitle) pageTitle.textContent = 'Update Enrollment Photo';
    if (tips) tips.hidden = false;
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    loader.hidden = false;
    loader.style.display = '';
    capturePanel.hidden = true;
    capturePanel.style.display = 'none';
    capturePanel.classList.remove('capturing', 'processing', 'verified');
    const banner = document.getElementById('success-banner');
    if (banner) banner.hidden = true;
    if (video) {
      try { video.pause(); } catch (_) {}
      try { video.currentTime = 0; } catch (_) {}
    }
    timer = setTimeout(function () {
      showCapture();
    }, 1200);
  }

  function useAuthenticationPhoto() {
    const tips = document.getElementById('photo-tips-banner');
    if (tips) tips.hidden = true;
    const actionWrap = document.querySelector('.enrollment-photo-action-wrap');
    if (actionWrap) actionWrap.hidden = true;
    const bannerTitle = document.querySelector('#success-banner .success-banner-title');
    if (bannerTitle) bannerTitle.textContent = 'Enrollment photo successfully updated';
    const banner = document.getElementById('success-banner');
    if (banner) banner.hidden = false;
    const doneBtn = document.getElementById('done-btn');
    if (doneBtn) {
      doneBtn.classList.add('force-focus-ring');
      doneBtn.focus({ preventScroll: true });
    }
  }

  const tipsCloseBtn = document.getElementById('photo-tips-close');
  if (tipsCloseBtn) {
    tipsCloseBtn.addEventListener('click', () => {
      const tips = document.getElementById('photo-tips-banner');
      if (tips) tips.hidden = true;
    });
  }

  const photoActionBtn = document.getElementById('enrollment-photo-action');
  const photoMenu = document.getElementById('enrollment-photo-menu');
  const photoActionWrap = photoActionBtn ? photoActionBtn.closest('.enrollment-photo-action-wrap') : null;

  function closePhotoMenu() {
    if (!photoMenu || photoMenu.hidden) return;
    photoMenu.hidden = true;
    if (photoActionBtn) photoActionBtn.setAttribute('aria-expanded', 'false');
    if (photoActionWrap) photoActionWrap.classList.remove('menu-open');
  }

  function openPhotoMenu() {
    if (!photoMenu) return;
    photoMenu.hidden = false;
    if (photoActionBtn) photoActionBtn.setAttribute('aria-expanded', 'true');
    if (photoActionWrap) photoActionWrap.classList.add('menu-open');
    const first = photoMenu.querySelector('.enrollment-photo-menu-item');
    if (first) first.focus({ preventScroll: true });
  }

  if (photoActionBtn && photoMenu) {
    photoActionBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (photoMenu.hidden) openPhotoMenu();
      else closePhotoMenu();
    });

    photoMenu.addEventListener('click', (e) => {
      const item = e.target.closest('.enrollment-photo-menu-item');
      if (!item) return;
      const action = item.getAttribute('data-action');
      closePhotoMenu();
      if (action === 'take-new') {
        startUpdatePhotoFlow();
      } else if (action === 'use-auth') {
        useAuthenticationPhoto();
      } else if (photoActionBtn) {
        photoActionBtn.focus({ preventScroll: true });
      }
    });

    document.addEventListener('click', (e) => {
      if (photoMenu.hidden) return;
      if (photoActionWrap && photoActionWrap.contains(e.target)) return;
      closePhotoMenu();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !photoMenu.hidden) {
        closePhotoMenu();
        photoActionBtn.focus({ preventScroll: true });
      }
    });
  }

  const cameraSelectBtn = document.getElementById('camera-select-btn');
  const cameraSelectMenu = document.getElementById('camera-select-menu');

  function openCameraMenu() {
    if (!cameraSelectMenu) return;
    if (window.__closeNotificationPopover) window.__closeNotificationPopover();
    const btnRect = cameraSelectBtn.getBoundingClientRect();
    const wrapRect = document.getElementById('camera-select-wrap').getBoundingClientRect();
    cameraSelectMenu.style.right = (wrapRect.right - btnRect.left + 10) + 'px';
    cameraSelectMenu.hidden = false;
    cameraSelectBtn.setAttribute('aria-expanded', 'true');
    const firstItem = cameraSelectMenu.querySelector('.camera-menu-item');
    if (firstItem) firstItem.focus();
  }

  function closeCameraMenu() {
    if (!cameraSelectMenu || cameraSelectMenu.hidden) return;
    cameraSelectMenu.hidden = true;
    cameraSelectBtn.setAttribute('aria-expanded', 'false');
    cameraSelectBtn.focus();
  }
  window.__closeCameraMenu = closeCameraMenu;

  if (cameraSelectBtn && cameraSelectMenu) {
    cameraSelectBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (cameraSelectMenu.hidden) openCameraMenu();
      else closeCameraMenu();
    });

    cameraSelectMenu.addEventListener('click', function (e) {
      const item = e.target.closest('.camera-menu-item');
      if (!item) return;
      cameraSelectMenu.querySelectorAll('.camera-menu-item').forEach(function (el) {
        el.classList.remove('camera-menu-item--selected');
        el.setAttribute('aria-selected', 'false');
      });
      item.classList.add('camera-menu-item--selected');
      item.setAttribute('aria-selected', 'true');
      closeCameraMenu();
    });

    document.addEventListener('click', function (e) {
      if (cameraSelectMenu.hidden) return;
      const wrap = document.getElementById('camera-select-wrap');
      if (wrap && wrap.contains(e.target)) return;
      closeCameraMenu();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !cameraSelectMenu.hidden) {
        closeCameraMenu();
      }
    });

    document.addEventListener('click', function (e) {
      if (cameraSelectMenu.hidden) return;
      const wrap = document.getElementById('camera-select-wrap');
      if (wrap && wrap.contains(e.target)) return;
      closeCameraMenu();
    }, true);
  }
})();
