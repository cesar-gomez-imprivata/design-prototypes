(function () {
  const dob = document.getElementById('dob-input');
  const errorEl = document.getElementById('dob-error');
  const captureBtn = document.getElementById('capture-btn');
  const loader = document.getElementById('identify-loader');
  const videoWrap = document.getElementById('identify-video');
  const video = videoWrap ? videoWrap.querySelector('video') : null;

  function formatDob(digits) {
    const d = digits.slice(0, 8);
    if (d.length <= 2) return d;
    if (d.length <= 4) return d.slice(0, 2) + '/' + d.slice(2);
    return d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
  }

  function daysInMonth(month, year) {
    return new Date(year, month, 0).getDate();
  }

  const MIN_AGE = 13;

  function ageOnToday(yyyy, mm, dd) {
    const today = new Date();
    let age = today.getFullYear() - yyyy;
    const monthDiff = today.getMonth() + 1 - mm;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dd)) age--;
    return age;
  }

  // Century rule: compare the 2-digit year to the last two digits of the
  // current year (CY). A year at or above CY becomes 19yy; below CY becomes
  // 20yy. Deterministic — always converts, regardless of whether the
  // resulting date turns out to be valid; validateDob() judges that after.
  function convert2DigitYear(yy) {
    const currentYear = new Date().getFullYear();
    const currentYY = currentYear % 100;
    return (yy >= currentYY ? 1900 : 2000) + yy;
  }

  function tryConvert2Digit() {
    if (!dob) return;
    if (!/^\d{2}\/\d{2}\/\d{2}$/.test(dob.value)) return;
    const [mm, dd, yy] = dob.value.split('/').map(Number);
    const yyyy = convert2DigitYear(yy);
    dob.value = String(mm).padStart(2, '0') + '/' + String(dd).padStart(2, '0') + '/' + yyyy;
  }

  // Returns 'valid', 'invalid-format', 'invalid-range', or 'invalid-age'
  function validateDob(value) {
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return 'invalid-format';
    const [mm, dd, yyyy] = value.split('/').map(Number);
    const currentYear = new Date().getFullYear();
    if (yyyy < 1900 || yyyy > currentYear) return 'invalid-range';
    if (mm < 1 || mm > 12) return 'invalid-range';
    if (dd < 1 || dd > daysInMonth(mm, yyyy)) return 'invalid-range';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(yyyy, mm - 1, dd) > today) return 'invalid-range';
    const age = ageOnToday(yyyy, mm, dd);
    if (age < MIN_AGE) return 'invalid-age';
    return 'valid';
  }

  function isValidDob(value) {
    return validateDob(value) === 'valid';
  }

  function setCaptureEnabled(enabled) {
    if (!captureBtn) return;
    captureBtn.disabled = !enabled;
    if (enabled) {
      captureBtn.removeAttribute('aria-disabled');
    } else {
      captureBtn.setAttribute('aria-disabled', 'true');
    }
  }

  function updateValidity(commitPoint) {
    const value = dob ? dob.value : '';
    const contentEl = document.querySelector('.identify-content');
    const locked = contentEl && (contentEl.classList.contains('processing') || contentEl.classList.contains('final'));
    const emergency = contentEl && contentEl.classList.contains('emergency');
    if (emergency) {
      if (dob) dob.classList.remove('invalid');
      if (errorEl) errorEl.hidden = true;
      setCaptureEnabled(!locked);
      return;
    }
    if (value.length === 0) {
      if (dob) dob.classList.remove('invalid');
      if (errorEl) errorEl.hidden = true;
      setCaptureEnabled(false);
      return;
    }
    // While typing, stay neutral: no error, no auto-focus. Validation (and
    // 2-digit-year conversion) only runs at a commit point — Capture click,
    // blur, or Enter.
    if (!commitPoint) {
      dob.classList.remove('invalid');
      if (errorEl) errorEl.hidden = true;
      setCaptureEnabled(!locked);
      return;
    }
    const dobResult = validateDob(value);
    const valid = dobResult === 'valid';
    dob.classList.toggle('invalid', !valid);
    if (errorEl) {
      errorEl.hidden = valid;
      if (!valid) {
        errorEl.textContent = dobResult === 'invalid-age'
          ? `Must be older than ${MIN_AGE}.`
          : dobResult === 'invalid-range'
            ? 'Out of range'
            : 'Format (mm/dd/yyyy)';
      }
    }
    setCaptureEnabled(valid && !locked);
  }

  function showVideo() {
    if (loader) loader.hidden = true;
    if (videoWrap) videoWrap.hidden = false;
    if (video) {
      video.play().catch(() => {});
    }
  }

  function startLoaderCycle() {
    if (loader) loader.hidden = false;
    if (videoWrap) {
      videoWrap.hidden = true;
      videoWrap.classList.remove('capturing', 'processing');
    }
    const contentEl = document.querySelector('.identify-content');
    if (contentEl) contentEl.classList.remove('processing', 'final');
    const finalEl = document.getElementById('identify-final');
    if (finalEl) finalEl.hidden = true;
    if (video) {
      try { video.pause(); } catch (_) {}
      try { video.currentTime = 0; } catch (_) {}
    }
    setTimeout(showVideo, 1200);
  }

  const SEGMENTS = [
    { start: 0, end: 2, len: 2 },
    { start: 3, end: 5, len: 2 },
    { start: 6, end: 10, len: 4 },
  ];

  function isDobComplete() {
    return dob && /^\d{2}\/\d{2}\/\d{4}$/.test(dob.value);
  }

  function getSegmentIndexAt(pos) {
    if (pos <= 2) return 0;
    if (pos <= 5) return 1;
    return 2;
  }

  function selectSegment(idx) {
    const s = SEGMENTS[idx];
    dob.setSelectionRange(s.start, s.end);
  }

  let segEditIdx = null;
  let segEditBuf = '';

  function enterSegmentEdit(idx) {
    segEditIdx = idx;
    segEditBuf = '';
    selectSegment(idx);
  }

  function exitSegmentEdit() {
    segEditIdx = null;
    segEditBuf = '';
  }

  function maybeEnterSegmentEditFromCaret() {
    if (!isDobComplete()) { exitSegmentEdit(); return; }
    const selStart = dob.selectionStart || 0;
    const selEnd = dob.selectionEnd || 0;
    const startSeg = getSegmentIndexAt(selStart);
    const endSeg = getSegmentIndexAt(selEnd);
    if (startSeg !== endSeg) { exitSegmentEdit(); return; }
    enterSegmentEdit(startSeg);
  }

  if (dob) {
    dob.addEventListener('input', function () {
      if (segEditIdx !== null) return;
      const digits = dob.value.replace(/\D/g, '');
      dob.value = formatDob(digits);
      updateValidity();
    });

    dob.addEventListener('mouseup', function () {
      setTimeout(maybeEnterSegmentEditFromCaret, 0);
    });

    dob.addEventListener('focus', function () {
      setTimeout(maybeEnterSegmentEditFromCaret, 0);
    });

    dob.addEventListener('dblclick', function (e) {
      e.preventDefault();
      setTimeout(maybeEnterSegmentEditFromCaret, 0);
    });

    dob.addEventListener('blur', function () {
      exitSegmentEdit();
      tryConvert2Digit();
      updateValidity(true);
    });

    dob.addEventListener('keydown', function (e) {
      if (segEditIdx !== null && isDobComplete()) {
        const seg = SEGMENTS[segEditIdx];

        if (/^\d$/.test(e.key)) {
          e.preventDefault();
          segEditBuf += e.key;
          if (segEditBuf.length > seg.len) segEditBuf = segEditBuf.slice(-seg.len);
          const parts = dob.value.split('/');
          const oldSeg = parts[segEditIdx] || '';
          let display = '';
          for (let i = 0; i < seg.len; i++) {
            display += i < segEditBuf.length ? segEditBuf[i] : (oldSeg[i] || '0');
          }
          parts[segEditIdx] = display;
          dob.value = parts.join('/');

          if (segEditBuf.length >= seg.len) {
            if (segEditIdx < SEGMENTS.length - 1) {
              enterSegmentEdit(segEditIdx + 1);
            } else {
              dob.setSelectionRange(seg.end, seg.end);
              exitSegmentEdit();
            }
          } else {
            dob.setSelectionRange(seg.start + segEditBuf.length, seg.start + segEditBuf.length);
          }
          updateValidity();
          return;
        }

        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          segEditBuf = '';
          const parts = dob.value.split('/');
          parts[segEditIdx] = '0'.repeat(seg.len);
          dob.value = parts.join('/');
          selectSegment(segEditIdx);
          updateValidity();
          return;
        }

        if (e.key === 'Enter') {
          e.preventDefault();
          exitSegmentEdit();
          dob.blur();
          return;
        }

        if (e.key === 'Tab') {
          exitSegmentEdit();
          return;
        }

        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          exitSegmentEdit();
          return;
        }

        if ((e.metaKey || e.ctrlKey) && ['a', 'c', 'v', 'x', 'r'].includes(e.key.toLowerCase())) {
          exitSegmentEdit();
          return;
        }

        e.preventDefault();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        updateValidity(true);
        return;
      }

      if ((e.key === 'Backspace' || e.key === 'Delete') && isDobComplete()) {
        e.preventDefault();
        const selStart = dob.selectionStart || 0;
        const selEnd = dob.selectionEnd || 0;
        if (selStart === 0 && selEnd >= dob.value.length) {
          dob.value = '';
          exitSegmentEdit();
          updateValidity();
          return;
        }
        // Cursor at the end — delete one character at a time
        if (selStart === selEnd && selStart === dob.value.length) {
          const digits = dob.value.replace(/\D/g, '');
          dob.value = formatDob(digits.slice(0, -1));
          exitSegmentEdit();
          updateValidity();
          return;
        }
        const idx = getSegmentIndexAt(selStart);
        const seg = SEGMENTS[idx];
        enterSegmentEdit(idx);
        const parts = dob.value.split('/');
        parts[idx] = '0'.repeat(seg.len);
        dob.value = parts.join('/');
        selectSegment(idx);
        updateValidity();
        return;
      }

      const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'];
      if (allowed.includes(e.key)) return;
      if ((e.metaKey || e.ctrlKey) && ['a', 'c', 'v', 'x', 'r'].includes(e.key.toLowerCase())) return;
      if (!/^\d$/.test(e.key)) {
        e.preventDefault();
      }
    });

    dob.addEventListener('paste', function (e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text');
      const digits = text.replace(/\D/g, '');
      dob.value = formatDob(digits);
      exitSegmentEdit();
      updateValidity();
    });
  }

  setCaptureEnabled(false);
  startLoaderCycle();

  function runLaunchingScreen() {
    const launching = document.getElementById('launching-screen');
    if (!launching) return;
    launching.hidden = false;
    setTimeout(function () { launching.hidden = true; }, 1000);
  }
  runLaunchingScreen();

  if (dob) dob.focus({ preventScroll: true });
  window.addEventListener('pageshow', function () {
    startLoaderCycle();
    runLaunchingScreen();
    if (dob) dob.focus({ preventScroll: true });
  });

  const content = document.querySelector('.identify-content');
  const finalPanel = document.getElementById('identify-final');
  const startOverBtn = document.getElementById('identify-startover');
  const CENTER_TEXT = 'Center face and look at the camera';
  const CAPTURING_TEXT = 'Capturing image, hold still';
  const feedbackEl = videoWrap ? videoWrap.querySelector('.liveness-feedback') : null;
  let capturing = false;
  let captureTimer1;
  let captureTimer2;
  let captureTimer3;

  const successBannerTitle = document.querySelector('.identify-success-banner-title');
  const SUCCESS_TEXT_NORMAL = 'Successful identification of Linda Moreno';
  const SUCCESS_TEXT_EMERGENCY = 'Patient identified with emergency search: Linda Moreno';

  function focusWithRing(el) {
    if (!el) return;
    try { el.focus({ focusVisible: true, preventScroll: true }); }
    catch (_) { el.focus({ preventScroll: true }); }
    el.classList.add('force-focus-ring');
    const clear = function () {
      el.classList.remove('force-focus-ring');
      el.removeEventListener('blur', clear);
    };
    el.addEventListener('blur', clear);
  }

  if (captureBtn) {
    captureBtn.addEventListener('blur', function () {
      if (capturing) return;
      const locked = content && (content.classList.contains('processing') || content.classList.contains('final'));
      if (locked) return;
      tryConvert2Digit();
      updateValidity(true);
    });

    captureBtn.addEventListener('click', function () {
      tryConvert2Digit();
      updateValidity(true);
      if (captureBtn.disabled) return;
      clearTimeout(captureTimer1);
      clearTimeout(captureTimer2);
      const emergency = content && content.classList.contains('emergency');
      const centerMs = 1500;
      capturing = true;
      if (dob) dob.disabled = true;
      setCaptureEnabled(false);
      if (feedbackEl) feedbackEl.textContent = CENTER_TEXT;
      if (successBannerTitle) {
        successBannerTitle.textContent = emergency ? SUCCESS_TEXT_EMERGENCY : SUCCESS_TEXT_NORMAL;
      }
      if (videoWrap) {
        videoWrap.classList.remove('processing');
        videoWrap.classList.add('capturing');
      }
      captureTimer1 = setTimeout(function () {
        if (feedbackEl) feedbackEl.textContent = CAPTURING_TEXT;
        captureTimer2 = setTimeout(function () {
          if (videoWrap) {
            videoWrap.classList.remove('capturing');
            videoWrap.classList.add('processing');
          }
          if (content) content.classList.add('processing');
          if (video) { try { video.pause(); } catch (_) {} }
          captureTimer3 = setTimeout(function () {
            if (content) {
              content.classList.remove('processing');
              content.classList.add('final');
            }
            if (finalPanel) finalPanel.hidden = false;
            const openBtn = document.querySelector('.identify-open-patient');
            focusWithRing(openBtn);
          }, 2000);
        }, 1000);
      }, centerMs);
    });
  }

  if (startOverBtn) {
    startOverBtn.addEventListener('click', function () {
      const wasEmergency = emergencySwitch && emergencySwitch.getAttribute('aria-checked') === 'true';
      if (wasEmergency) {
        setEmergencySwitch(false);
        return;
      }
      clearTimeout(captureTimer1);
      clearTimeout(captureTimer2);
      clearTimeout(captureTimer3);
      capturing = false;
      if (dob) dob.disabled = false;
      if (content) content.classList.remove('processing', 'final');
      if (finalPanel) finalPanel.hidden = true;
      if (dob) dob.value = '';
      updateValidity();
      if (feedbackEl) feedbackEl.textContent = CENTER_TEXT;
      startLoaderCycle();
    });
  }

  function closeAppWindow() {
    clearTimeout(captureTimer1);
    clearTimeout(captureTimer2);
    clearTimeout(captureTimer3);
    const appWindow = document.querySelector('.app-window');
    if (appWindow) {
      appWindow.classList.add('closing');
    }
  }

  function dismiss(reason) {
    closeAppWindow();
    document.documentElement.style.overflow = 'hidden';
    if (window.parent !== window) {
      window.parent.postMessage({ source: 'identify-workflow', reason: reason }, '*');
    }
  }

  document.querySelector('.win-btn-close')?.addEventListener('click', () => dismiss('close'));
  document.querySelector('.identify-open-patient')?.addEventListener('click', () => {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ source: 'gd-coach', progressOrder: 12 }, '*');
      }
    } catch (_) {}
    dismiss('open-patient');
  });

  const emergencySwitch = document.getElementById('emergency-switch');
  const emergencyLabel = document.querySelector('.emergency-search .switch-label');
  const emergencyTooltip = document.getElementById('emergency-tooltip');
  const emergencyModal = document.getElementById('emergency-modal');
  const emergencyConfirm = document.getElementById('emergency-modal-confirm');
  const emergencyCancel = document.getElementById('emergency-modal-cancel');
  const emergencyClose = document.getElementById('emergency-modal-close');

  const TOOLTIP_OFF = 'Search without DOB for unresponsive patients';
  const TOOLTIP_ON = 'Exit Emergency Search mode';

  function setEmergencySwitch(on) {
    if (!emergencySwitch) return;
    emergencySwitch.setAttribute('aria-checked', on ? 'true' : 'false');
    if (emergencyTooltip) emergencyTooltip.textContent = on ? TOOLTIP_ON : TOOLTIP_OFF;
    const contentEl = document.querySelector('.identify-content');
    if (contentEl) contentEl.classList.toggle('emergency', on);
    if (on) {
      clearTimeout(captureTimer1);
      clearTimeout(captureTimer2);
      clearTimeout(captureTimer3);
      if (contentEl) contentEl.classList.remove('processing', 'final');
      if (finalPanel) finalPanel.hidden = true;
      if (videoWrap) videoWrap.classList.remove('capturing', 'processing');
      if (feedbackEl) feedbackEl.textContent = CENTER_TEXT;
      if (dob) {
        dob.value = '';
        dob.classList.remove('invalid');
      }
      if (errorEl) errorEl.hidden = true;
      if (loader) loader.hidden = true;
      if (videoWrap) videoWrap.hidden = false;
      if (video) {
        try { video.currentTime = 0; } catch (_) {}
        video.play().catch(() => {});
      }
      setCaptureEnabled(true);
      if (captureBtn) focusWithRing(captureBtn);
    } else {
      clearTimeout(captureTimer1);
      clearTimeout(captureTimer2);
      clearTimeout(captureTimer3);
      if (contentEl) contentEl.classList.remove('processing', 'final');
      if (finalPanel) finalPanel.hidden = true;
      if (dob) dob.value = '';
      if (feedbackEl) feedbackEl.textContent = CENTER_TEXT;
      startLoaderCycle();
      updateValidity();
      if (dob) dob.focus({ preventScroll: true });
    }
  }

  function openEmergencyModal() {
    if (!emergencyModal) return;
    emergencyModal.hidden = false;
    if (emergencyCancel) emergencyCancel.focus({ preventScroll: true });
  }

  function closeEmergencyModal(restoreFocus) {
    if (!emergencyModal) return;
    emergencyModal.hidden = true;
    if (restoreFocus !== false && emergencySwitch) {
      emergencySwitch.focus({ preventScroll: true });
    }
  }

  function toggleEmergencySwitch() {
    if (!emergencySwitch) return;
    const isOn = emergencySwitch.getAttribute('aria-checked') === 'true';
    if (isOn) {
      setEmergencySwitch(false);
    } else {
      openEmergencyModal();
    }
  }

  if (emergencySwitch) {
    emergencySwitch.addEventListener('click', toggleEmergencySwitch);
  }

  if (emergencyLabel) {
    emergencyLabel.addEventListener('click', toggleEmergencySwitch);
  }

  if (emergencyConfirm) {
    emergencyConfirm.addEventListener('click', function () {
      closeEmergencyModal(false);
      setEmergencySwitch(true);
      requestAnimationFrame(function () {
        if (captureBtn && !captureBtn.disabled) focusWithRing(captureBtn);
      });
    });
  }

  if (emergencyCancel) emergencyCancel.addEventListener('click', closeEmergencyModal);
  if (emergencyClose) emergencyClose.addEventListener('click', closeEmergencyModal);

  const photoActionBtn = document.getElementById('identify-photo-action');
  const photoMenu = document.getElementById('identify-photo-menu');
  const photoActionWrap = photoActionBtn ? photoActionBtn.closest('.identify-photo-action-wrap') : null;
  const pageTitleEl = document.getElementById('page-title-text');
  const ORIGINAL_TITLE = pageTitleEl ? pageTitleEl.textContent : 'Identify Patient';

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
    const first = photoMenu.querySelector('.identify-photo-menu-item');
    if (first) first.focus({ preventScroll: true });
  }

  function startUpdatePhotoFlow() {
    window.location.href = 'verify.html?mode=update-photo&patient=linda-moreno';
  }

  function useAuthenticationPhoto() {
    if (!content) return;
    clearTimeout(captureTimer1);
    clearTimeout(captureTimer2);
    clearTimeout(captureTimer3);
    content.classList.add('final');
    content.classList.remove('processing', 'updating-photo');
    if (finalPanel) finalPanel.hidden = false;
    if (successBannerTitle) {
      successBannerTitle.textContent = 'Enrollment photo successfully updated';
    }
    const openBtn = document.querySelector('.identify-open-patient');
    focusWithRing(openBtn);
  }

  if (photoActionBtn && photoMenu) {
    photoActionBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (photoMenu.hidden) openPhotoMenu();
      else closePhotoMenu();
    });

    photoMenu.addEventListener('click', function (e) {
      const item = e.target.closest('.identify-photo-menu-item');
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

    document.addEventListener('click', function (e) {
      if (photoMenu.hidden) return;
      if (photoActionWrap && photoActionWrap.contains(e.target)) return;
      closePhotoMenu();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !photoMenu.hidden) {
        closePhotoMenu();
        photoActionBtn.focus({ preventScroll: true });
      }
    });
  }

  if (captureBtn) {
    captureBtn.addEventListener('click', function () {
      if (!content || !content.classList.contains('updating-photo')) return;
      if (successBannerTitle) {
        successBannerTitle.textContent = 'Enrollment photo successfully updated';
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
      const item = e.target.closest('.camera-menu-item:not(.camera-menu-header)');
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
