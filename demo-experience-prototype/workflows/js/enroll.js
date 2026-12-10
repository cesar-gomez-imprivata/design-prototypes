(function () {
  const $ = (id) => document.getElementById(id);
  const loader = $('loader');
  const capturePanel = $('capture-panel');
  const video = capturePanel.querySelector('video');
  const feedback = capturePanel.querySelector('.liveness-feedback');
  const successBanner = $('success-banner');
  const photoTipsBanner = $('photo-tips-banner');
  const checkInBanner = $('check-in-banner');

  const params = new URLSearchParams(window.location.search);
  const patientId = params.get('patient');
  const mode = params.get('mode') || '';
  const isUpdatePhoto = mode === 'update-photo';
  const isCheckIn = mode === 'check-in';

  const DEFAULT_VIDEO_SRC = video ? (video.querySelector('source') && video.querySelector('source').getAttribute('src')) : null;
  const DEFAULT_VIDEO_POSTER = video ? video.getAttribute('poster') : null;
  const DEFAULT_VIDEO_STYLE = video ? video.getAttribute('style') : null;

  applyMode();
  populatePatientCardFromRecord();

  function applyMode() {
    if (isUpdatePhoto) {
      const appWindow = document.querySelector('.app-window');
      if (appWindow) appWindow.classList.add('update-photo');
      const titleEl = $('page-title-text');
      if (titleEl) titleEl.textContent = 'Update Enrollment Photo';
      if (photoTipsBanner) photoTipsBanner.hidden = false;
      const successTitle = successBanner && successBanner.querySelector('.success-banner-title');
      if (successTitle) successTitle.textContent = 'Enrollment photo successfully updated';
      const successDesc = successBanner && successBanner.querySelector('.success-banner-description');
      if (successDesc) successDesc.hidden = true;
    } else if (isCheckIn) {
      if (checkInBanner) checkInBanner.hidden = false;
    }
  }

  function hideBanners() {
    if (photoTipsBanner) photoTipsBanner.hidden = true;
    if (checkInBanner) checkInBanner.hidden = true;
  }

  function populatePatientCardFromRecord() {
    if (!patientId) {
      applyPatientVideoFeed('');
      return;
    }
    let patients;
    try {
      patients = JSON.parse(localStorage.getItem('cosmosemr:patients') || '{}');
    } catch (_) {
      applyPatientVideoFeed('');
      return;
    }
    const record = patients[patientId];
    if (!record) {
      applyPatientVideoFeed('');
      return;
    }

    const ageLabel = record.age == null ? '' : ' (' + record.age + ' yrs)';
    setText('pc-name', formatLastNameFirst(record.name), true);
    setText('pc-dob', (record.dob || '') + ageLabel);
    setText('pc-address', formatAddress(record));
    setMrn('pc-mrn', record.mrn || '');
    setText('pc-email', record.email || '', true);
    setText('pc-phone', record.phone || '');

    applyPatientVideoFeed(record.name || '');
  }

  function applyPatientVideoFeed(name) {
    if (!video) return;
    const normalized = name.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    const isIsabella = normalized === 'isabella johnson' || normalized === 'johnson isabella';

    let source = video.querySelector('source');
    if (!source) {
      source = document.createElement('source');
      source.type = 'video/mp4';
      video.appendChild(source);
    }

    if (isIsabella) {
      source.src = 'assets/videos/isabella.mp4';
      video.setAttribute('poster', '../assets/images/photo-isabella-johnson-enrolled.png');
      video.removeAttribute('style');
      video.style.objectPosition = 'center -50px';
    } else {
      source.src = DEFAULT_VIDEO_SRC || 'assets/videos/emma.mp4';
      if (DEFAULT_VIDEO_POSTER) video.setAttribute('poster', DEFAULT_VIDEO_POSTER);
      if (DEFAULT_VIDEO_STYLE === null) video.removeAttribute('style');
      else video.setAttribute('style', DEFAULT_VIDEO_STYLE);
    }

    try { video.load(); } catch (_) {}
    try { video.play().catch(() => {}); } catch (_) {}
  }

  function setText(id, text, withTitle) {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    if (withTitle && text) el.setAttribute('title', text);
  }

  function setMrn(id, mrn) {
    const el = $(id);
    if (!el) return;
    el.textContent = 'MRN:' + mrn;
    el.dataset.mrn = mrn;
    if (mrn) el.setAttribute('title', 'MRN:' + mrn);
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

  const CAPTURE_STATES = ['capturing', 'processing', 'capture-end', 'submit', 'final'];
  const captureBtn = $('capture-btn');
  const recaptureBtn = $('recapture-btn');
  const submitBtn = $('submit-btn');

  function setEnabled(btn, enabled) {
    if (!btn) return;
    btn.disabled = !enabled;
    if (enabled) btn.removeAttribute('aria-disabled');
    else btn.setAttribute('aria-disabled', 'true');
  }

  function setSuccessBanner(visible) {
    if (successBanner) successBanner.hidden = !visible;
  }

  function resetCaptureState() {
    capturePanel.classList.remove(...CAPTURE_STATES);
  }

  const headerActions = document.querySelector('.header-actions');

  function showLoader() {
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    loader.hidden = false;
    loader.style.display = '';
    capturePanel.hidden = true;
    capturePanel.style.display = 'none';
    if (headerActions) headerActions.hidden = true;
    resetCaptureState();
    setSuccessBanner(false);
    if (video) {
      try { video.pause(); } catch (_) {}
      try { video.currentTime = 0; } catch (_) {}
    }
    if (feedback) feedback.textContent = CENTER_TEXT;
  }

  function showCapture() {
    loader.hidden = true;
    loader.style.display = 'none';
    capturePanel.hidden = false;
    capturePanel.style.display = '';
    if (headerActions) headerActions.hidden = false;
    resetCaptureState();
    setSuccessBanner(false);
    setEnabled(captureBtn, true);
    if (captureBtn) captureBtn.focus();
    if (video) video.play().catch(() => {});
    if (feedback) {
      feedback.textContent = CENTER_TEXT;
      clearTimeout(feedbackTimer);
    }
  }

  function showCapturing() {
    capturePanel.classList.add('capturing');
    setEnabled(captureBtn, false);
    if (feedback) feedback.textContent = CENTER_TEXT;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () {
      if (feedback) feedback.textContent = CAPTURING_TEXT;
      feedbackTimer = setTimeout(showProcessing, 1000);
    }, 1500);
  }

  function showProcessing() {
    capturePanel.classList.remove('capturing');
    capturePanel.classList.add('processing');
    if (video) { try { video.pause(); } catch (_) {} }
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(showCaptureEnd, 2000);
  }

  function showCaptureEnd() {
    capturePanel.classList.remove('processing', 'capturing', 'submit');
    capturePanel.classList.add('capture-end');
    setEnabled(recaptureBtn, true);
    setEnabled(submitBtn, true);
    if (submitBtn) submitBtn.focus();
  }

  function showSubmit() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ source: 'gd-coach', progressOrder: 6, resumePatientId: patientId || null }, '*');
      }
    } catch (_) {}
    capturePanel.classList.remove('capture-end');
    capturePanel.classList.add('submit');
    setEnabled(recaptureBtn, false);
    setEnabled(submitBtn, false);
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(showFinal, 2000);
  }

  function showFinal() {
    resetCaptureState();
    capturePanel.classList.add('final');
    setSuccessBanner(true);
    clearTimeout(feedbackTimer);

    if (isUpdatePhoto) {
      const doneBtn = $('done-btn');
      if (doneBtn) {
        doneBtn.classList.add('force-focus-ring');
        try { doneBtn.focus({ preventScroll: true }); } catch (_) {}
      }
      return;
    }

    function dismissFinal() {
      window.removeEventListener('click', dismissFinal, true);
      window.removeEventListener('keydown', dismissFinal, true);
      clearTimeout(feedbackTimer);
      dismiss('open-patient');
    }

    window.addEventListener('click', dismissFinal, true);
    window.addEventListener('keydown', dismissFinal, true);
    feedbackTimer = setTimeout(dismissFinal, 2000);
  }

  function closeAppWindow() {
    const appWindow = document.querySelector('.app-window');
    if (appWindow) {
      appWindow.classList.add('closing');
    }
  }

  function dismiss(reason) {
    closeAppWindow();
    if (window.parent !== window) {
      window.parent.postMessage({ source: 'identify-workflow', reason: reason }, '*');
    }
  }

  function start() {
    const launching = $('launching-screen');
    if (launching) launching.hidden = false;
    showLoader();
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (launching) launching.hidden = true;
      showCapture();
    }, 1000);
  }

  start();
  window.addEventListener('pageshow', start);

  function on(el, event, handler) {
    if (el) el.addEventListener(event, handler);
  }

  on(captureBtn, 'click', function () {
    hideBanners();
    showCapturing();
  });
  on($('photo-tips-banner-close'), 'click', function () {
    if (photoTipsBanner) photoTipsBanner.hidden = true;
  });
  on($('check-in-banner-close'), 'click', function () {
    if (checkInBanner) checkInBanner.hidden = true;
  });
  on(recaptureBtn, 'click', function () {
    if (isUpdatePhoto && photoTipsBanner) photoTipsBanner.hidden = false;
    showCapture();
  });
  on(submitBtn, 'click', showSubmit);
  on($('done-btn'), 'click', function () {
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    dismiss('open-patient');
  });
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

  const cameraSelectBtn = $('camera-select-btn');
  const cameraSelectMenu = $('camera-select-menu');

  function openCameraMenu() {
    if (!cameraSelectMenu) return;
    if (window.__closeNotificationPopover) window.__closeNotificationPopover();
    const btnRect = cameraSelectBtn.getBoundingClientRect();
    const wrapRect = $('camera-select-wrap').getBoundingClientRect();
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
      const wrap = $('camera-select-wrap');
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
      const wrap = $('camera-select-wrap');
      if (wrap && wrap.contains(e.target)) return;
      closeCameraMenu();
    }, true);
  }

  on(document.querySelector('.copy-btn'), 'click', () => {
    const mrnEl = document.querySelector('.patient-mrn span');
    const mrn = mrnEl?.dataset?.mrn ?? mrnEl?.textContent?.replace(/^MRN:\s*/, '') ?? '';
    navigator.clipboard?.writeText(mrn).catch(() => {});
  });

  on(document.querySelector('.win-btn-close'), 'click', function () {
    clearTimeout(timer);
    clearTimeout(feedbackTimer);
    dismiss('close');
  });

})();
