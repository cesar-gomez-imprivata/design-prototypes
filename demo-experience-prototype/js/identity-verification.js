// Identity verification flow — ported from the service-desk prototype's
// "Identity" sidebar tab. Everything from "Send verification link" onward:
// send/loading/verified/enrolled/ended states and the in-page simulated
// caller-device overlay (face-match path + Persona/gov-ID enrollment path).
//
// Kept in its own file/IIFE so it layers on top of js/patient-tab.js without
// redefining anything that file already owns. Anything this code needs from
// patient-tab.js is read off window.PatientTab.
(function () {
  "use strict";

  var PT = window.PatientTab || {};
  var LINDA_ID = PT.LINDA_ID || "linda-moreno";

  function getCurrentPatientId() {
    return PT.getCurrentPatientId ? PT.getCurrentPatientId() : LINDA_ID;
  }
  function getActiveTabId() {
    return PT.getActiveTabId ? PT.getActiveTabId() : null;
  }
  function getPatientRecord(id) {
    return PT.getPatientRecord ? PT.getPatientRecord(id) : null;
  }
  function getPatientDisplayName(id) {
    return PT.getPatientDisplayName ? PT.getPatientDisplayName(id) : null;
  }
  function openPatientTab(id, name, href) {
    if (PT.open) PT.open(id, name, href);
  }
  function setActiveSidebarTab(key, patientId) {
    if (PT.setActiveSidebarTab) PT.setActiveSidebarTab(key, patientId);
  }

  // Any patient other than the default caller gets the longer Persona /
  // government-ID enrollment branch instead of the simple face-match path —
  // same rule the source prototype used (there named isIsabellaJohnson).
  function isEnrollmentPatient(patientId) {
    if (!patientId) return false;
    if (patientId === LINDA_ID) return false;
    return true;
  }

  // An enrollment patient who has already had her face/photo enrolled —
  // either via the "Enroll biometric" button on her chart or by completing
  // the long Persona/gov-ID mobile flow once — skips the long flow from then
  // on and behaves like Linda's short face-match path instead.
  function isFaceEnrolled(patientId) {
    return !!(PT.isBiometricEnrolled && PT.isBiometricEnrolled(patientId));
  }

  function needsGovIdFlow(patientId) {
    return isEnrollmentPatient(patientId) && !isFaceEnrolled(patientId);
  }

  var errorInputValue = null;

  // Fallback contact info for the default caller if no record is seeded yet.
  var LINDA_CONTACT_FALLBACK = { phone: "123-456-7891", email: "lmoreno@mail.com" };

  var IDENTITY_STEP_KEY = "cosmosemr:identityStep:";
  var IDENTITY_EMAIL_KEY = "cosmosemr:identityEmail:";
  var IDENTITY_LOADING_START_KEY = "cosmosemr:identityLoadingStart:";
  var PHOTOS_UNLOCKED_KEY = "cosmosemr:photosUnlocked:";
  var FACE_ENROLLED_KEY = "cosmosemr:faceEnrolled:";
  var FORCE_DEFAULT_IDENTITY_KEY = "cosmosemr:forceDefaultIdentity";
  var ACTIVE_SIDEBAR_TAB_KEY = "cosmosemr:activeSidebarTab:";
  // Survives "Start new verification" (unlike identityVerifiedPersist, which that
  // button clears) so a repeat verification can still show the real enrolled
  // photo instead of the pre-verification placeholder.
  var EVER_VERIFIED_KEY = "cosmosemr:identityEverVerified:";
  var SIDEBAR_BADGE_KEY = "cosmosemr:sidebarVerifiedBadge:";

  function markEverVerified(pid) {
    try { sessionStorage.setItem(EVER_VERIFIED_KEY + pid, "1"); } catch (e) {}
  }

  function wasEverVerified(pid) {
    try { return !!sessionStorage.getItem(EVER_VERIFIED_KEY + pid); } catch (e) { return false; }
  }

  function saveIdentityStep(patientId, step, email) {
    try {
      if (step) {
        sessionStorage.setItem(IDENTITY_STEP_KEY + patientId, step);
        if (email != null) sessionStorage.setItem(IDENTITY_EMAIL_KEY + patientId, email);
        if (step === "loading") {
          if (!sessionStorage.getItem(IDENTITY_LOADING_START_KEY + patientId)) {
            sessionStorage.setItem(IDENTITY_LOADING_START_KEY + patientId, String(Date.now()));
          }
        }
      } else {
        sessionStorage.removeItem(IDENTITY_STEP_KEY + patientId);
        sessionStorage.removeItem(IDENTITY_EMAIL_KEY + patientId);
        sessionStorage.removeItem(IDENTITY_LOADING_START_KEY + patientId);
      }
    } catch (e) {}
  }

  function getIdentityStep(patientId) {
    try { return sessionStorage.getItem(IDENTITY_STEP_KEY + patientId); } catch (e) { return null; }
  }

  function getIdentityEmail(patientId) {
    try { return sessionStorage.getItem(IDENTITY_EMAIL_KEY + patientId); } catch (e) { return null; }
  }

  function showSidebarVerifiedBadge() {
    var pid = getCurrentPatientId();
    var badge = document.getElementById("identity-verified-sidebar-badge");
    if (badge) badge.classList.add("is-visible");
    var check = document.getElementById("avatar-verified-check");
    if (check) check.classList.add("is-visible");
    try { sessionStorage.setItem(SIDEBAR_BADGE_KEY + pid, "1"); } catch (e) {}
  }

  function hideSidebarVerifiedBadge() {
    var pid = getCurrentPatientId();
    var badge = document.getElementById("identity-verified-sidebar-badge");
    if (badge) badge.classList.remove("is-visible");
    var check = document.getElementById("avatar-verified-check");
    if (check) check.classList.remove("is-visible");
    try { sessionStorage.removeItem(SIDEBAR_BADGE_KEY + pid); } catch (e) {}
  }

  function isIsabellaJohnson(patientId) {
    var name = getPatientDisplayName(patientId) || "";
    return name.trim().toLowerCase() === "isabella johnson";
  }

  function getEnrolledPhotoSrc(patientId) {
    if (isIsabellaJohnson(patientId)) return "../assets/images/photo-isabella-johnson-enrolled.png";
    return "../workflows/assets/images/emma.png";
  }

  function patchVerifiedStateForLinda(verifiedState) {
    var openBtn = verifiedState.querySelector("#identity-open-emma-btn");
    if (openBtn) openBtn.textContent = "Open Linda's record";
  }

  function patchVerifiedStateDemographics(verifiedState, patientId) {
    if (!verifiedState || !patientId) return;
    var record = getPatientRecord(patientId);
    if (!record) return;
    var nameEl = verifiedState.querySelector(".identity-linda-demographics p:nth-child(1) .identity-verified-value");
    if (nameEl) nameEl.textContent = record.name;
    var dobEl = verifiedState.querySelector(".identity-linda-demographics p:nth-child(2) .identity-verified-value");
    var mrnEl = verifiedState.querySelector(".identity-linda-demographics p:nth-child(3) .identity-verified-value");
    if (dobEl) dobEl.textContent = record.dob;
    if (mrnEl) mrnEl.textContent = record.mrn;
    var photoWraps = verifiedState.querySelectorAll(".identity-verified-photo, .identity-linda-photo");
    photoWraps.forEach(function (img) {
      img.src = getEnrolledPhotoSrc(patientId);
      img.alt = record.name;
      img.style.objectFit = "cover";
    });
    var bannerText = verifiedState.querySelector(".identity-verified-banner-text");
    if (bannerText) bannerText.innerHTML = "<strong>Identity verified</strong> · face enrolled";
  }

  // Once an enrollment patient (e.g. Isabella Johnson) has completed identity
  // verification, replace her sidebar initials and the demographics page's
  // main photo placeholder with the real enrolled photo everywhere those
  // elements appear — not just inside the Identity card itself.
  function applyVerifiedPhotoChrome(patientId) {
    if (!isEnrollmentPatient(patientId) || !wasEverVerified(patientId)) return;
    var record = getPatientRecord(patientId);
    var name = (record && record.name) || getPatientDisplayName(patientId) || "";
    var src = getEnrolledPhotoSrc(patientId);

    document.querySelectorAll("[data-patient-avatar]").forEach(function (avatar) {
      var photo = document.createElement("img");
      photo.className = "profile-photo profile-photo-real";
      photo.src = src;
      photo.alt = name;
      avatar.replaceWith(photo);
    });

    document.querySelectorAll("[data-patient-photo]").forEach(function (img) {
      img.src = src;
      img.alt = name;
      img.classList.add("profile-photo-real");
      img.classList.remove("profile-photo-initials");
    });
  }

  function patchEmmaStateForPatient(emmaState, patientId, isEnrollment) {
    if (!emmaState) return;

    var photoEl = emmaState.querySelector(".identity-linda-photo");
    var nameEl = emmaState.querySelector(".identity-linda-demographics p:nth-child(1) .identity-verified-value");
    var dobEl = emmaState.querySelector(".identity-linda-demographics p:nth-child(2) .identity-verified-value");
    var mrnEl = emmaState.querySelector(".identity-linda-demographics p:nth-child(3) .identity-verified-value");
    var bannerEl = emmaState.querySelector(".identity-verified-banner");
    var methodEl = emmaState.querySelector(".identity-linda-method");

    if (isEnrollment) {
      var record = getPatientRecord(patientId);
      if (photoEl) {
        if (wasEverVerified(patientId)) {
          photoEl.src = getEnrolledPhotoSrc(patientId);
          photoEl.alt = record ? record.name : "";
        } else {
          photoEl.src = "../assets/images/photo-placeholder-rect.svg";
          photoEl.alt = "";
        }
        photoEl.style.objectFit = "cover";
      }
      if (nameEl && record) nameEl.textContent = record.name;
      if (dobEl && record) dobEl.textContent = record.dob;
      if (mrnEl && record) mrnEl.textContent = record.mrn;
      if (bannerEl) bannerEl.style.display = "none";
      if (methodEl) methodEl.innerHTML = "Verification method: <strong>government ID &amp; photo</strong>";
    } else {
      var isLindaPatient = patientId === LINDA_ID || !patientId;
      var faceRecord = isLindaPatient ? null : getPatientRecord(patientId);
      if (photoEl) {
        photoEl.src = isLindaPatient ? "../assets/images/photo-linda-moreno-caller.jpg" : getEnrolledPhotoSrc(patientId);
        photoEl.alt = faceRecord ? faceRecord.name : "Linda Moreno";
        photoEl.style.objectFit = "cover";
      }
      if (nameEl) nameEl.textContent = faceRecord ? faceRecord.name : "Linda Moreno";
      if (dobEl) dobEl.textContent = faceRecord ? faceRecord.dob : "12/16/1974";
      if (mrnEl) mrnEl.textContent = faceRecord ? faceRecord.mrn : "3872616";
      if (bannerEl) bannerEl.style.removeProperty("display");
      if (methodEl) methodEl.innerHTML = "Verification method: <strong>face match</strong>";
    }
  }

  function initIdentityPanelForPatient(opts) {
    var emmaState = document.getElementById("identity-emma-state");
    var sendState = document.getElementById("identity-send-state");
    var loadingState = document.getElementById("identity-loading-state");
    var verifiedState = document.getElementById("identity-verified-state");
    var forceDefault = !!(opts && opts.forceDefault);
    var patientId = (!forceDefault && getActiveTabId()) ? getCurrentPatientId() : null;

    var arrivedVerified = false;
    var animateVerified = false;
    try {
      var oneShot = !!localStorage.getItem("cosmosemr:identityVerified:" + patientId);
      if (oneShot) localStorage.removeItem("cosmosemr:identityVerified:" + patientId);
      var persistent = !!sessionStorage.getItem("cosmosemr:identityVerifiedPersist:" + patientId);
      arrivedVerified = oneShot || persistent;
      animateVerified = oneShot;
    } catch (e) {}

    var faceEnrolled = false;
    try { faceEnrolled = !!sessionStorage.getItem(FACE_ENROLLED_KEY + patientId); } catch (e) {}
    var enrolledState = document.getElementById("identity-enrolled-state");
    var summaryState = (faceEnrolled && enrolledState) ? enrolledState : verifiedState;

    var identityCard = document.getElementById("identity-card");

    if (arrivedVerified && summaryState) {
      if (emmaState) emmaState.style.display = "none";
      if (sendState) sendState.style.removeProperty("display");
      if (loadingState) loadingState.style.removeProperty("display");
      if (patientId === LINDA_ID) patchVerifiedStateForLinda(summaryState);
      if (isEnrollmentPatient(patientId)) patchVerifiedStateDemographics(summaryState, patientId);
      summaryState.classList.add("is-active");
      if (identityCard) identityCard.classList.add("is-visible");
      showSidebarVerifiedBadge();
      if (animateVerified) {
        requestAnimationFrame(function () { requestAnimationFrame(function () { summaryState.classList.add("is-visible"); }); });
      } else {
        summaryState.classList.add("is-visible");
      }
      return;
    }

    var isLinda = patientId === LINDA_ID;
    var isEnrollment = isEnrollmentPatient(patientId);

    if (isLinda || isEnrollment) {
      var savedStep = getIdentityStep(patientId);
      var savedEmail = getIdentityEmail(patientId);
      if (savedStep === "send" && sendState) {
        sendState.classList.add("is-active");
        if (identityCard) identityCard.classList.add("is-visible");
        var emailInput = document.getElementById("identity-phone-input");
        if (emailInput && savedEmail != null) emailInput.value = savedEmail;
        return;
      }
      if ((savedStep === "loading" || savedStep === "verified-pending") && loadingState) {
        var loadingEmailInput = loadingState.querySelector("input");
        if (loadingEmailInput && savedEmail != null) loadingEmailInput.value = maskContact(savedEmail);
        loadingState.classList.add("is-active");
        if (identityCard) identityCard.classList.add("is-visible");
        return;
      }
      if (savedStep === "ended") {
        showVerificationEndedState(cancelledEndedCopy());
        if (identityCard) identityCard.classList.add("is-visible");
        return;
      }
    }

    if (isLinda || isEnrollment) {
      if (emmaState) {
        emmaState.style.display = "";
        patchEmmaStateForPatient(emmaState, patientId, needsGovIdFlow(patientId));
      }
      if (identityCard) identityCard.classList.add("is-visible");
    } else {
      if (emmaState) emmaState.style.display = "none";
      if (identityCard) identityCard.classList.remove("is-visible");
    }
    if (sendState) { sendState.style.removeProperty("display"); sendState.classList.remove("is-active", "is-visible"); }
    if (loadingState) { loadingState.style.removeProperty("display"); loadingState.classList.remove("is-active", "is-visible"); }
    if (verifiedState) { verifiedState.style.removeProperty("display"); verifiedState.classList.remove("is-active", "is-visible"); }
  }

  var LOADING_MESSAGES = [
    { text: "Waiting for the caller to open the link…", duration: 1500 },
    { text: "Caller is taking their photo…", duration: 1500 },
    { text: "Matching the caller's photo to enrolled records…", duration: 1000 }
  ];

  function runLoadingSequence(loadingState, verifiedState, startedAt, onComplete, messages) {
    var msgs = messages || LOADING_MESSAGES;
    var waitingEl = loadingState ? loadingState.querySelector(".identity-waiting-text") : null;
    var timers = [];
    var now = Date.now();
    var alreadyElapsed = (startedAt != null) ? Math.max(0, now - startedAt) : 0;

    var cursor = 0;
    var schedule = msgs.map(function (msg) {
      var at = cursor;
      cursor += msg.duration;
      return { at: at, text: msg.text };
    });
    var totalDuration = cursor;

    if (alreadyElapsed >= totalDuration) {
      if (onComplete) {
        onComplete();
      } else {
        if (loadingState) loadingState.classList.remove("is-active");
        if (verifiedState) {
          verifiedState.classList.add("is-active");
          requestAnimationFrame(function () { requestAnimationFrame(function () { verifiedState.classList.add("is-visible"); }); });
          showSidebarVerifiedBadge();
        }
      }
      return { cancel: function () {} };
    }

    var currentMsg = schedule[0];
    for (var i = 0; i < schedule.length; i++) {
      if (alreadyElapsed >= schedule[i].at) currentMsg = schedule[i];
    }
    if (waitingEl) waitingEl.textContent = currentMsg.text;

    schedule.forEach(function (msg) {
      var remaining = msg.at - alreadyElapsed;
      if (remaining <= 0) return;
      var t = setTimeout(function () {
        if (waitingEl) waitingEl.textContent = msg.text;
      }, remaining);
      timers.push(t);
    });

    var finalRemaining = totalDuration - alreadyElapsed;
    var finalTimer = setTimeout(function () {
      if (onComplete) {
        onComplete();
        return;
      }
      if (loadingState) loadingState.classList.remove("is-active");
      if (verifiedState) {
        verifiedState.classList.add("is-active");
        requestAnimationFrame(function () { requestAnimationFrame(function () { verifiedState.classList.add("is-visible"); }); });
        showSidebarVerifiedBadge();
      }
    }, finalRemaining);
    timers.push(finalTimer);

    return {
      cancel: function () {
        timers.forEach(function (t) { clearTimeout(t); });
      }
    };
  }

  function normalizeContact(val) {
    return val.trim().toLowerCase().replace(/[\s\-().+]/g, "");
  }

  // Masks a contact value for display once a link has been sent. Uses "∗"
  // (U+2217 asterisk operator) rather than the plain asterisk "*" (U+002A):
  // plain "*" sits near cap-height and reads as floating above the "-" and
  // digits, which share the baseline. "∗" sits on the same median axis.
  function maskContact(val) {
    var raw = (val || "").trim();
    if (!raw) return raw;
    if (raw.indexOf("@") !== -1) {
      var parts = raw.split("@");
      var local = parts[0];
      var domain = parts.slice(1).join("@");
      var maskedLocal = local.length <= 2
        ? local.charAt(0) + "∗"
        : local.charAt(0) + "∗∗∗" + local.charAt(local.length - 1);
      return maskedLocal + "@" + domain;
    }
    var digits = raw.replace(/\D/g, "");
    if (digits.length >= 4) {
      return "∗∗∗-∗∗∗-" + digits.slice(-4);
    }
    return raw;
  }

  function getPatientContacts(patientId) {
    var isEnrollment = isEnrollmentPatient(patientId);
    var record = isEnrollment ? getPatientRecord(patientId) : (getPatientRecord(LINDA_ID) || LINDA_CONTACT_FALLBACK);
    var fallback = isEnrollment ? {} : LINDA_CONTACT_FALLBACK;
    return {
      email: (record && record.email) || fallback.email || "",
      phone: (record && (record.phone || (record.phones && record.phones.home))) || fallback.phone || ""
    };
  }

  function phoneDigits(val) {
    var d = String(val || "").replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    return d;
  }

  function contactMatches(inputVal, knownVal) {
    if (!inputVal || !knownVal) return false;
    if (normalizeContact(inputVal) === normalizeContact(knownVal)) return true;
    if (maskContact(knownVal) === String(inputVal).trim()) return true;
    var inputDigits = phoneDigits(inputVal);
    var knownDigits = phoneDigits(knownVal);
    return !!inputDigits && !!knownDigits && inputDigits === knownDigits;
  }

  function resolvePatientFromInput(val) {
    if (!val) return null;
    var linda = getPatientContacts(LINDA_ID);
    if (contactMatches(val, linda.phone) || contactMatches(val, linda.email)) return LINDA_ID;
    return null;
  }

  function isKnownContactValue(val, patientId) {
    if (!val) return false;
    var contacts = getPatientContacts(patientId);
    return contactMatches(val, contacts.email) || contactMatches(val, contacts.phone);
  }

  function clearContactError() {
    errorInputValue = null;

    var sendState = document.getElementById("identity-send-state");
    if (!sendState) return;

    var errorGroup = sendState.querySelector(".identity-error-group");
    if (errorGroup) errorGroup.parentNode.removeChild(errorGroup);

    var phoneField = sendState.querySelector(".identity-phone-field");
    if (phoneField) {
      phoneField.classList.remove("has-error");
      var hintEl = phoneField.querySelector(".identity-phone-hint");
      if (hintEl) {
        hintEl.classList.remove("identity-phone-hint--error");
        if (hintEl.dataset.originalText) {
          hintEl.textContent = hintEl.dataset.originalText;
          delete hintEl.dataset.originalText;
        }
      }
    }
  }

  function clearContactErrorIfEdited(inputEl) {
    if (errorInputValue === null) return;
    if (!inputEl || inputEl.value === errorInputValue) return;
    clearContactError();
  }

  function initIdentityChannelSelector(patientId, contactInput, onChannelChange) {
    var smsRadio = document.getElementById("identity-channel-sms");
    var emailRadio = document.getElementById("identity-channel-email");
    var labelEl = document.getElementById("identity-phone-label");
    if (!smsRadio || !emailRadio || !contactInput) return null;

    function currentChannel() {
      return emailRadio.checked ? "email" : "sms";
    }

    function applyChannel(channel) {
      var contacts = getPatientContacts(patientId);
      if (labelEl) labelEl.textContent = channel === "email" ? "Email" : "Phone number";
      clearContactError();
      var raw = channel === "email" ? contacts.email : contacts.phone;
      contactInput.value = raw ? maskContact(raw) : "";
      if (contactInput._identityComboSetChannel) contactInput._identityComboSetChannel(channel);
      if (onChannelChange) onChannelChange(channel);
    }

    smsRadio.addEventListener("change", function () { if (smsRadio.checked) applyChannel("sms"); });
    emailRadio.addEventListener("change", function () { if (emailRadio.checked) applyChannel("email"); });

    return { channel: currentChannel, apply: applyChannel };
  }

  function initIdentityEmmaSendState(patientId, options) {
    patientId = patientId || LINDA_ID;
    options = options || {};
    var navigateOnComplete = !!options.navigateOnComplete;
    var emmaSendBtn = document.getElementById("identity-emma-send-btn");
    var emmaState = document.getElementById("identity-emma-state");
    var sendState = document.getElementById("identity-send-state");
    var loadingState = document.getElementById("identity-loading-state");
    var verifiedState = document.getElementById("identity-verified-state");
    var cancelBtn = document.getElementById("identity-cancel-btn");
    var cancelVerifyBtn = document.getElementById("identity-cancel-verify-btn");
    var sendLinkBtn = document.getElementById("identity-send-link-btn");
    var emailInput = document.getElementById("identity-phone-input");
    var openRecordBtn = document.getElementById("identity-open-emma-btn");
    var loadingSequence = null;
    if (!emmaSendBtn || !sendState) return;

    if (openRecordBtn) {
      openRecordBtn.textContent = "Open Linda's record";
    }

    function updateSendBtn() {
      if (!sendLinkBtn) return;
      clearContactErrorIfEdited(emailInput);
      var isEmpty = !emailInput || emailInput.value.trim() === "";
      var isErrorValue = errorInputValue !== null && emailInput && emailInput.value === errorInputValue;
      sendLinkBtn.disabled = isEmpty || isErrorValue;
    }

    var channelSelector = initIdentityChannelSelector(patientId, emailInput, function () { updateSendBtn(); });
    if (channelSelector) {
      channelSelector.apply(channelSelector.channel());
    } else if (emailInput) {
      var contacts = getPatientContacts(patientId);
      emailInput.value = contacts.phone ? maskContact(contacts.phone) : (contacts.email ? maskContact(contacts.email) : "");
    }

    // resolvedId may differ from patientId if the user typed a different patient's contact
    var resolvedId = patientId;

    function onVerified() {
      var pid = resolvedId;
      try {
        sessionStorage.setItem("cosmosemr:identityVerifiedPersist:" + pid, "1");
        sessionStorage.setItem(PHOTOS_UNLOCKED_KEY + pid, "1");
      } catch (e) {}
      markEverVerified(pid);
      saveIdentityStep(pid, null);
      if (navigateOnComplete) {
        try {
          localStorage.setItem(ACTIVE_SIDEBAR_TAB_KEY + pid, "identity");
          localStorage.setItem("cosmosemr:identityVerified:" + pid, "1");
        } catch (e) {}
        openPatientTab(pid, "Linda Moreno", "patient-demographics.html");
        window.location.href = "patient-demographics.html";
      } else {
        if (loadingState) loadingState.classList.remove("is-active");
        if (verifiedState) {
          if (openRecordBtn) {
            openRecordBtn.textContent = "Open Linda's record";
          }
          if (isEnrollmentPatient(pid)) patchVerifiedStateDemographics(verifiedState, pid);
          verifiedState.classList.add("is-active");
          showSidebarVerifiedBadge();
          applyVerifiedPhotoChrome(pid);
          requestAnimationFrame(function () { requestAnimationFrame(function () { verifiedState.classList.add("is-visible"); }); });
        }
      }
    }

    if (loadingState && loadingState.classList.contains("is-active")) {
      var savedStart = null;
      try {
        var raw = sessionStorage.getItem(IDENTITY_LOADING_START_KEY + patientId);
        if (raw) savedStart = parseInt(raw, 10);
      } catch (e) {}
      loadingSequence = runLoadingSequence(loadingState, navigateOnComplete ? null : verifiedState, savedStart, onVerified);
    }

    emmaSendBtn.addEventListener("click", function () {
      try { sessionStorage.removeItem(FORCE_DEFAULT_IDENTITY_KEY); } catch (e) {}
      if (emmaState) emmaState.style.display = "none";
      sendState.classList.add("is-active");
      saveIdentityStep(patientId, "send", emailInput ? emailInput.value : "");
      updateSendBtn();
    });

    if (emailInput) emailInput.addEventListener("input", function () {
      updateSendBtn();
      saveIdentityStep(patientId, "send", emailInput.value);
    });

    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        sendState.classList.remove("is-active");
        if (emmaState) emmaState.style.display = "";
        saveIdentityStep(patientId, null);
      });
    }

    var activeOverlay = null;

    if (sendLinkBtn) {
      sendLinkBtn.addEventListener("click", function () {
        if (sendLinkBtn.disabled) return;
        var inputVal = emailInput ? emailInput.value : "";
        resolvedId = resolvePatientFromInput(inputVal) || patientId;
        var loadingInput = loadingState ? loadingState.querySelector("input") : null;
        if (loadingInput) loadingInput.value = inputVal;
        saveIdentityStep(patientId, "loading", inputVal);
        sendState.classList.remove("is-active");

        if (needsGovIdFlow(patientId)) {
          try { sessionStorage.setItem("cosmosemr:personaFlow", "1"); } catch (e) {}
        } else {
          try { sessionStorage.removeItem("cosmosemr:personaFlow"); } catch (e) {}
        }
        activeOverlay = showMobileOverlay(patientId);
      });
    }

    if (cancelVerifyBtn) {
      cancelVerifyBtn.addEventListener("click", function () {
        if (activeOverlay && activeOverlay.isVisible()) {
          activeOverlay.dismiss(cancelledEndedCopy());
          activeOverlay = null;
        } else {
          if (activeOverlay) { activeOverlay.cancel(); activeOverlay = null; }
          if (loadingSequence) { loadingSequence.cancel(); loadingSequence = null; }
          saveIdentityStep(patientId, "ended");
          showVerificationEndedState(cancelledEndedCopy());
        }
      });
    }

    var startNewBtn = document.getElementById("identity-start-new-btn");
    if (startNewBtn && verifiedState) {
      startNewBtn.addEventListener("click", function () {
        try {
          sessionStorage.removeItem("cosmosemr:identityVerifiedPersist:" + patientId);
          sessionStorage.removeItem("cosmosemr:identityVerifiedPersist:" + LINDA_ID);
        } catch (e) {}
        saveIdentityStep(patientId, null);
        hideSidebarVerifiedBadge();
        if (navigateOnComplete) {
          verifiedState.classList.remove("is-active", "is-visible");
          sendState.classList.remove("is-active");
          if (loadingState) loadingState.classList.remove("is-active");
          if (emmaState) {
            emmaState.style.display = "";
            patchEmmaStateForPatient(emmaState, patientId, needsGovIdFlow(patientId));
          }
          if (emailInput) {
            emailInput.value = "lmoreno@mail.com";
          }
        } else {
          var reopenName = getPatientDisplayName(patientId) || "Linda Moreno";
          try {
            localStorage.setItem(ACTIVE_SIDEBAR_TAB_KEY + patientId, "identity");
            if (patientId === LINDA_ID) sessionStorage.setItem(FORCE_DEFAULT_IDENTITY_KEY, "1");
          } catch (e) {}
          openPatientTab(patientId, reopenName, "patient-demographics.html");
          window.location.href = "patient-demographics.html";
        }
      });
    }

    if (openRecordBtn) {
      openRecordBtn.addEventListener("click", function () {
        try { localStorage.setItem(ACTIVE_SIDEBAR_TAB_KEY + resolvedId, "identity"); } catch (e) {}
        openPatientTab(resolvedId, "Linda Moreno", "patient-demographics.html");
        window.location.href = "patient-demographics.html";
      });
    }
  }

  function formatElapsedDuration(seconds) {
    if (seconds < 60) return seconds + (seconds === 1 ? " second" : " seconds");
    var minutes = Math.round(seconds / 60);
    return minutes + (minutes === 1 ? " minute" : " minutes");
  }

  function formatClockTime(date) {
    var hours = date.getHours();
    var suffix = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    var minutes = date.getMinutes();
    return hours + ":" + (minutes < 10 ? "0" : "") + minutes + " " + suffix;
  }

  function hideVerificationEndedState() {
    var endedState = document.getElementById("identity-ended-state");
    if (endedState) endedState.classList.remove("is-active", "is-visible");
    try { saveIdentityStep(LINDA_ID, null); } catch (e) {}
  }

  function initEnrolledSummaryState() {
    var startNewBtn = document.getElementById("identity-enrolled-start-new-btn");
    if (!startNewBtn) return;
    startNewBtn.addEventListener("click", function () {
      var enrolledState = document.getElementById("identity-enrolled-state");
      if (enrolledState) enrolledState.classList.remove("is-active", "is-visible");
      try { sessionStorage.removeItem(FACE_ENROLLED_KEY + getCurrentPatientId()); } catch (e) {}
      var panelStartNewBtn = document.getElementById("identity-start-new-btn");
      if (panelStartNewBtn) panelStartNewBtn.click();
    });
  }

  function initVerificationEndedState() {
    var actionBtn = document.getElementById("identity-ended-action-btn");
    if (!actionBtn) return;
    actionBtn.addEventListener("click", function () {
      hideVerificationEndedState();
      var panelStartNewBtn = document.getElementById("identity-start-new-btn");
      if (panelStartNewBtn) panelStartNewBtn.click();
    });
  }

  function timedOutEndedCopy(elapsedSeconds) {
    return {
      banner: "Session timed out",
      legend: "No observable caller activity for " + formatElapsedDuration(elapsedSeconds) +
        ": timed out at " + formatClockTime(new Date()) + ".",
      action: "Start new verification"
    };
  }

  function cancelledEndedCopy() {
    return {
      banner: "Cancelled",
      legend: "Verification cancelled.",
      action: "Reissue verification"
    };
  }

  function docCheckExitedCopy() {
    return {
      title: "Verification failed",
      variant: "failed",
      bannerStrong: "Failed",
      banner: " · identity could not be confirmed",
      legend: "The caller exited before the document check was completed.",
      action: "Start new verification"
    };
  }

  function assetBase() {
    var s = document.querySelector('script[src*="patient-tab"]');
    return s ? s.src.replace(/\/js\/patient-tab.*$/, "") : "..";
  }

  function showSendStateWithError(legendLabel) {
    var sendState = document.getElementById("identity-send-state");
    var loadingState = document.getElementById("identity-loading-state");
    if (!sendState) return;

    if (loadingState) loadingState.classList.remove("is-active");

    var existing = sendState.querySelector(".identity-error-group");
    if (existing) existing.parentNode.removeChild(existing);

    var base = assetBase();

    var group = document.createElement("div");
    group.className = "identity-error-group";

    var legend = document.createElement("div");
    legend.className = "identity-ended-legend";
    var legendDot = document.createElement("img");
    legendDot.src = base + "/assets/icons/icon-warning-dot.svg";
    legendDot.alt = "";
    legendDot.className = "identity-ended-legend-dot";
    var legendText = document.createElement("p");
    legendText.className = "identity-ended-legend-text";
    legendText.textContent = legendLabel;
    legend.appendChild(legendDot);
    legend.appendChild(legendText);

    group.appendChild(legend);

    var phoneField = sendState.querySelector(".identity-phone-field");
    if (phoneField) {
      phoneField.classList.add("has-error");
      var hintEl = phoneField.querySelector(".identity-phone-hint");
      if (hintEl) {
        if (!hintEl.dataset.originalText) {
          hintEl.dataset.originalText = hintEl.textContent;
        }
        hintEl.textContent = "Link couldn't be delivered, correct the contact and resend";
        hintEl.classList.add("identity-phone-hint--error");
      }
    }

    var phoneInputEl = document.getElementById("identity-phone-input");
    errorInputValue = phoneInputEl ? phoneInputEl.value : null;
    var sendBtnEl = document.getElementById("identity-send-link-btn");
    if (sendBtnEl) sendBtnEl.disabled = true;

    if (phoneField && phoneField.nextSibling) {
      sendState.insertBefore(group, phoneField.nextSibling);
    } else {
      sendState.appendChild(group);
    }

    sendState.classList.add("is-active");
  }

  function showVerificationEndedState(copy) {
    var endedState = document.getElementById("identity-ended-state");
    if (!endedState) return;

    var isFailed = copy.variant === "failed";
    endedState.classList.toggle("is-failed", isFailed);

    var cardTitle = endedState.querySelector(".identity-card-title");
    if (cardTitle) cardTitle.textContent = copy.title || "Verification ended";

    var base = assetBase();
    var bannerIcon = endedState.querySelector(".identity-ended-banner-icon");
    if (bannerIcon) {
      bannerIcon.src = base + (isFailed
        ? "/assets/icons/icon-inline-error.svg"
        : "/assets/icons/icon-inline-warning.svg");
    }

    var bannerText = endedState.querySelector(".identity-ended-banner-text");
    if (bannerText) {
      bannerText.textContent = "";
      if (copy.bannerStrong) {
        var strong = document.createElement("strong");
        strong.textContent = copy.bannerStrong;
        bannerText.appendChild(strong);
      }
      bannerText.appendChild(document.createTextNode(copy.banner));
    }

    var legendDot = endedState.querySelector(".identity-ended-legend-dot");
    if (legendDot) legendDot.style.display = isFailed ? "none" : "";

    var legendText = endedState.querySelector(".identity-ended-legend-text");
    if (legendText) legendText.textContent = copy.legend;
    var actionBtn = document.getElementById("identity-ended-action-btn");
    if (actionBtn) actionBtn.textContent = copy.action;

    ["identity-send-state", "identity-loading-state", "identity-verified-state", "identity-enrolled-state"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.remove("is-active", "is-visible");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".identity-linda-state"), function (el) {
      el.style.display = "none";
    });

    var identityCard = document.getElementById("identity-card");
    if (identityCard) identityCard.classList.add("is-visible");
    endedState.classList.add("is-active");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { endedState.classList.add("is-visible"); });
    });
  }

  function showMobileOverlay(patientId) {
    patientId = patientId || LINDA_ID;
    hideVerificationEndedState();
    var existingOverlay = document.getElementById("mobile-overlay");
    if (existingOverlay) existingOverlay.parentNode.removeChild(existingOverlay);

    errorInputValue = null;

    var loadingState = document.getElementById("identity-loading-state");
    var sendState = document.getElementById("identity-send-state");
    if (sendState) {
      var prevErrorGroup = sendState.querySelector(".identity-error-group");
      if (prevErrorGroup) prevErrorGroup.parentNode.removeChild(prevErrorGroup);
      var prevPhoneField = sendState.querySelector(".identity-phone-field");
      if (prevPhoneField) {
        prevPhoneField.classList.remove("has-error");
        var prevHintEl = prevPhoneField.querySelector(".identity-phone-hint");
        if (prevHintEl) {
          prevHintEl.classList.remove("identity-phone-hint--error");
          if (prevHintEl.dataset.originalText) {
            prevHintEl.textContent = prevHintEl.dataset.originalText;
            delete prevHintEl.dataset.originalText;
          }
        }
      }
      sendState.classList.remove("is-active");
    }
    if (loadingState) loadingState.classList.add("is-active");
    var identityCardOverlay = document.getElementById("identity-card");
    if (identityCardOverlay) identityCardOverlay.classList.add("is-visible");

    var waitingText = loadingState ? loadingState.querySelector(".identity-waiting-text") : null;
    var timers = [];

    function setCountdown(s) {
      if (!waitingText) return;
      waitingText.textContent = s === 1
        ? "Link sent 1 second ago…"
        : "Link sent " + s + " seconds ago…";
    }

    var loadingInputEl = loadingState ? loadingState.querySelector("input") : null;
    var loadingInputRaw = loadingInputEl ? loadingInputEl.value : "";
    var loadingInputVal = loadingInputRaw.trim().toLowerCase();
    var isDeliveryFailed = loadingInputVal === "delivery";
    var isNoContact = !isDeliveryFailed && !isKnownContactValue(loadingInputRaw, patientId);

    if (loadingInputEl) loadingInputEl.value = maskContact(loadingInputRaw);

    setCountdown(1);
    timers.push(setTimeout(function () { setCountdown(2); }, 1000));
    timers.push(setTimeout(function () { setCountdown(3); }, 2000));

    if (isNoContact) {
      timers.push(setTimeout(function () {
        timers.forEach(function (t) { clearTimeout(t); });
        showSendStateWithError("No contact available");
      }, 3000));
      return {
        isVisible: function () { return false; },
        dismiss: function () {},
        cancel: function () { timers.forEach(function (t) { clearTimeout(t); }); }
      };
    }

    if (isDeliveryFailed) {
      timers.push(setTimeout(function () {
        timers.forEach(function (t) { clearTimeout(t); });
        showSendStateWithError("Delivery failed");
      }, 3000));
      return {
        isVisible: function () { return false; },
        dismiss: function () {},
        cancel: function () { timers.forEach(function (t) { clearTimeout(t); }); }
      };
    }

    var logoSrc = "../assets/logos/citypoint-logo-small.svg";
    var logoIpaSrc = "../assets/logos/citypoint-logo-ipa-mobile.svg";
    var closeSrc = "../assets/icons/icon-close.svg";
    var videoSrc;
    if (!isEnrollmentPatient(getCurrentPatientId())) {
      videoSrc = "../workflows/assets/videos/linda-moreno.mp4";
    } else if (isIsabellaJohnson(getCurrentPatientId())) {
      videoSrc = "../workflows/assets/videos/isabella.mp4";
    } else {
      videoSrc = "../workflows/assets/videos/emma.mp4";
    }

    function hexSpinnerMarkup() {
      return [
        '<svg class="mobile-hex-spinner" viewBox="0 0 520 525" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
          '<polygon class="hex hex-top" points="260,0 390,75 390,225 260,300 130,225 130,75" />',
          '<polygon class="hex hex-left" points="130,225 260,300 260,450 130,525 0,450 0,300" />',
          '<polygon class="hex hex-right" points="390,225 520,300 520,450 390,525 260,450 260,300" />',
          '<polygon class="hex-inner hex-inner-top" points="260,0 390,75 390,225 260,300 130,225 130,75" />',
          '<polygon class="hex-inner hex-inner-left" points="130,225 260,300 260,450 130,525 0,450 0,300" />',
          '<polygon class="hex-inner hex-inner-right" points="390,225 520,300 520,450 390,525 260,450 260,300" />',
        "</svg>"
      ].join("");
    }

    function buildScreen1() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-phone-body">',
          '<h1 class="mobile-phone-title">Loading.</h1>',
          hexSpinnerMarkup(),
        "</div>"
      ].join("");
    }

    function buildScreen2() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoIpaSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-verify-body">',
          '<div class="mobile-verify-text">',
            '<h1 class="mobile-verify-title">Verifying your identity.</h1>',
            '<p class="mobile-verify-subtitle">Take a photo of your face to verify your identity.</p>',
          "</div>",
          '<div class="mobile-verify-video-wrap">',
            '<video class="mobile-verify-video" src="' + videoSrc + '" autoplay muted playsinline loop></video>',
          "</div>",
        "</div>",
        '<button class="mobile-continue-btn" type="button">Continue</button>'
      ].join("");
    }

    function buildScreen3() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-phone-body">',
          '<h1 class="mobile-phone-title">Verifying your identity.</h1>',
          hexSpinnerMarkup(),
        "</div>"
      ].join("");
    }

    function buildScreen4() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-confirm-body">',
          '<h1 class="mobile-confirm-title">Confirm your identity.</h1>',
          '<p class="mobile-confirm-subtitle">Take a quick photo so we can confirm who you are before the agent opens your record.</p>',
          '<ul class="mobile-confirm-list">',
            "<li>Used only to confirm your identity on this call.</li>",
            "<li>Checked against your provider's own records.</li>",
            "<li>Takes a few seconds, stay on the line</li>",
          "</ul>",
          '<button class="mobile-policy-btn" type="button">Imprivata privacy policy</button>',
          '<button class="mobile-continue-btn mobile-confirm-continue-btn" type="button">Continue</button>',
        "</div>"
      ].join("");
    }

    function buildScreen5() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-persona-loading-body">',
          "<h1 class=\"mobile-persona-loading-title\">We'll need a photo of your ID and a selfie to verify your identity.</h1>",
          hexSpinnerMarkup(),
        "</div>"
      ].join("");
    }

    function assetUrl(name) {
      var base = assetBase();
      var folder = /\.(png|jpe?g)$/i.test(name) ? "images" : "icons";
      return (base === ".." ? ".." : base) + "/assets/" + folder + "/" + name;
    }

    var illustrationSrc = assetUrl("persona-verification-illustration.svg");
    var govIdIconSrc = assetUrl("persona-gov-id-icon.svg");
    var backArrowSrc = assetUrl("persona-back-arrow.svg");
    var idPhotoSrc = assetUrl("persona-id-photo.png");
    var idThumbSrc = assetUrl("persona-id-thumb.svg");
    var infoIconSrc = assetUrl("persona-info-icon.svg");
    var idPhotoBackSrc = assetUrl("persona-id-photo-back.png");
    var isabellaCardFrontSrc = assetUrl("isabella-card-front.png");
    var isabellaCardBackSrc = assetUrl("isabella-card-back.png");
    var emmaCardFrontSrc = assetUrl("emma-id.png");
    var emmaCardBackSrc = assetUrl("emma-id-back.png");
    var scanCardSrc = assetUrl("persona-scanning-card.svg");

    function buildScreen6() {
      return [
        '<div class="mobile-start-verify-screen" data-doc-check="1">',
          '<p class="mobile-start-verify-title">Start your verification.</p>',
          "<p class=\"mobile-start-verify-subtitle\">We'll verify your identity with some quick security steps.</p>",
          '<img class="mobile-start-verify-illustration" src="' + illustrationSrc + '" alt="" />',
          '<p class="mobile-start-verify-disclaimer">',
            "By clicking the button below, you consent to Persona, our vendor, collecting, using, and utilizing its service providers to process your biometric information to verify your identity, identify fraud, and improve Persona's platform in accordance with its <a href=\"#\" onclick=\"return false;\">Privacy Policy</a>.",
            " Your biometric information will be stored for no more than 30 days.",
          "</p>",
          '<button class="mobile-begin-verify-btn" type="button">Begin verifying</button>',
        "</div>"
      ].join("");
    }

    function buildScreen7() {
      return [
        '<div class="mobile-gov-id-screen" data-doc-check="1">',
          '<div class="mobile-gov-id-header">',
            '<button class="mobile-gov-id-back" type="button" aria-label="Back">',
              '<img src="' + backArrowSrc + '" alt="" />',
            "</button>",
          "</div>",
          '<p class="mobile-gov-id-title">Government ID.</p>',
          '<p class="mobile-gov-id-subtitle">Take a photo of the front of your government ID.</p>',
          '<img class="mobile-gov-id-icon" src="' + govIdIconSrc + '" alt="" />',
          '<button class="mobile-gov-id-capture-btn" type="button">Capture</button>',
        "</div>"
      ].join("");
    }

    function cameraFrameMarkup(side) {
      var pid = getCurrentPatientId();
      var isEnrollment = isEnrollmentPatient(pid);
      var isEmma = pid === "emma-johnson";
      var photo = side === "back"
        ? (isEmma ? emmaCardBackSrc : isEnrollment ? isabellaCardBackSrc : idPhotoBackSrc)
        : (isEmma ? emmaCardFrontSrc : isEnrollment ? isabellaCardFrontSrc : idPhotoSrc);
      var label = side === "back" ? "Back of ID" : "Front of ID";
      return [
        '<div class="mobile-camera-frame">',
          '<img class="mobile-camera-frame-photo" src="' + photo + '" alt="' + label + '" />',
          '<div class="mobile-camera-frame-bar">',
            '<img src="' + idThumbSrc + '" alt="" />',
            "<span>" + label + "</span>",
          "</div>",
        "</div>"
      ].join("");
    }

    function cameraHeaderMarkup() {
      return [
        '<div class="mobile-camera-header">',
          '<button class="mobile-camera-back" type="button" aria-label="Back">',
            '<img src="' + backArrowSrc + '" alt="" />',
          "</button>",
        "</div>"
      ].join("");
    }

    function buildCameraScreen(side) {
      var title = side === "back" ? "Take a photo of your IDs." : "Take a photo of your IDs";
      return [
        '<div class="mobile-camera-screen" data-doc-check="1">',
          cameraHeaderMarkup(),
          '<p class="mobile-camera-title">' + title + "</p>",
          cameraFrameMarkup(side),
          '<div class="mobile-camera-tips">',
            '<img src="' + infoIconSrc + '" alt="" />',
            "<span>Capture tips</span>",
          "</div>",
          '<button class="mobile-camera-take-btn" type="button">Take photo</button>',
        "</div>"
      ].join("");
    }

    function buildReviewScreen(side) {
      return [
        '<div class="mobile-camera-screen" data-doc-check="1">',
          cameraHeaderMarkup(),
          '<p class="mobile-camera-title">Ensure good lighting and clear lettering.</p>',
          cameraFrameMarkup(side),
          '<div class="mobile-review-buttons">',
            '<button class="mobile-review-use-btn" type="button">Use this photo</button>',
            '<button class="mobile-review-recapture-btn" type="button">Recapture</button>',
          "</div>",
        "</div>"
      ].join("");
    }

    function buildProcessingScreen() {
      return [
        '<div class="mobile-processing-screen" data-doc-check="1">',
          '<div class="mobile-gov-id-header">',
            '<button class="mobile-gov-id-back" type="button" aria-label="Back">',
              '<img src="' + backArrowSrc + '" alt="" />',
            "</button>",
          "</div>",
          '<p class="mobile-processing-title">Processing ID.</p>',
          '<p class="mobile-processing-body">Please wait while we finish processing your ID photos.</p>',
          '<div class="mobile-processing-figure">',
            '<img src="' + scanCardSrc + '" alt="" />',
            '<div class="mobile-processing-band"></div>',
          "</div>",
        "</div>"
      ].join("");
    }

    function buildFaceIntroScreen() {
      return [
        '<div class="mobile-processing-screen">',
          '<div class="mobile-gov-id-header">',
            '<button class="mobile-gov-id-back" type="button" aria-label="Back">',
              '<img src="' + backArrowSrc + '" alt="" />',
            "</button>",
          "</div>",
          '<p class="mobile-processing-title">Take a photo of your face</p>',
          '<p class="mobile-processing-body">We require a photo of your face in order to verify your identity.</p>',
          '<div class="mobile-face-figure">',
            '<img class="mobile-face-base" src="' + assetUrl("persona-face.svg") + '" alt="" />',
            '<div class="mobile-face-pin"></div>',
            '<img class="mobile-face-line-h" src="' + assetUrl("persona-face-line-h.svg") + '" alt="" />',
            '<img class="mobile-face-line-v" src="' + assetUrl("persona-face-line-v.svg") + '" alt="" />',
            '<img class="mobile-face-bracket-a" src="' + assetUrl("persona-face-bracket-a.svg") + '" alt="" />',
            '<img class="mobile-face-bracket-b" src="' + assetUrl("persona-face-bracket-b.svg") + '" alt="" />',
          "</div>",
          '<button class="mobile-face-start-btn" type="button">Get started</button>',
        "</div>"
      ].join("");
    }

    function buildFaceCaptureScreen(verifying) {
      return [
        '<div class="mobile-fc-screen">',
          '<div class="mobile-gov-id-header">',
            '<button class="mobile-gov-id-back" type="button" aria-label="Back">',
              '<img src="' + backArrowSrc + '" alt="" />',
            "</button>",
          "</div>",
          '<div class="mobile-fc-video-wrap">',
            '<video class="mobile-fc-video' + (verifying ? " is-blurred" : "") + '" src="' + videoSrc + '" autoplay muted playsinline loop></video>',
            verifying ? "" : '<img class="mobile-fc-aim" src="' + assetUrl("persona-camera-aim.svg") + '" alt="" />',
            '<p class="mobile-fc-hint">' + (verifying ? "Verifying…" : "Look directly at the camera") + "</p>",
          "</div>",
          '<div class="mobile-fc-text">',
            '<p class="mobile-fc-title">Center yourself on the screen</p>',
            '<p class="mobile-fc-body">Position yourself so that your face is in the center of the camera until the photo is taken.</p>',
          "</div>",
          '<div class="mobile-fc-autocapture">',
            '<img src="' + assetUrl("persona-camera-icon.svg") + '" alt="" />',
            "<span>Auto capture on</span>",
          "</div>",
          '<img class="mobile-fc-shutter" src="' + assetUrl("persona-shutter-circle.svg") + '" alt="" />',
        "</div>"
      ].join("");
    }

    function buildStayOnLineScreen() {
      return [
        '<div class="mobile-cp-heading">',
          '<img class="mobile-brand-logo" src="' + logoSrc + '" alt="CityPoint Healthcare" />',
          '<p class="mobile-cp-heading-tag">Powered by Imprivata</p>',
        "</div>",
        '<div class="mobile-phone-body">',
          '<h1 class="mobile-phone-title">Your part is done, stay on the line.</h1>',
          hexSpinnerMarkup(),
        "</div>"
      ].join("");
    }

    function renderScreen(html) {
      var el = overlay.querySelector("#mobile-screen");
      if (el) el.innerHTML = html;
      return el;
    }

    function completeFaceEnrollment() {
      overlay.classList.remove("is-visible");
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        var pid = getCurrentPatientId();
        var isEnrollment = isEnrollmentPatient(pid);
        var targetPid = isEnrollment ? pid : LINDA_ID;
        var record = isEnrollment ? getPatientRecord(targetPid) : null;
        var targetName = (record && record.name) ? record.name : "Linda Moreno";
        // Only the long Persona/gov-ID flow (first-time enrollment) earns the
        // "Face was enrolled during this call" summary — a patient who was
        // already face-enrolled (via the button or a prior mobile flow) just
        // re-verified, so she gets the plain face-match summary instead.
        var isFirstTimeEnrollment = isEnrollment && !isFaceEnrolled(targetPid);
        try {
          localStorage.setItem(ACTIVE_SIDEBAR_TAB_KEY + targetPid, "identity");
          localStorage.setItem("cosmosemr:identityVerified:" + targetPid, "1");
          sessionStorage.setItem("cosmosemr:identityVerifiedPersist:" + targetPid, "1");
          sessionStorage.setItem(PHOTOS_UNLOCKED_KEY + targetPid, "1");
          if (isFirstTimeEnrollment) {
            sessionStorage.setItem(FACE_ENROLLED_KEY + targetPid, "1");
          }
        } catch (e) {}
        markEverVerified(targetPid);
        saveIdentityStep(targetPid, null);
        applyVerifiedPhotoChrome(targetPid);
        if (isEnrollment && PT.setBiometricEnrolled) {
          PT.setBiometricEnrolled(true, targetPid);
        }
        openPatientTab(targetPid, targetName, "patient-demographics.html");
        window.location.href = "patient-demographics.html";
      }, 300);
    }

    function showFaceCaptureSequence() {
      var el = renderScreen(buildFaceCaptureScreen(false));
      if (el) {
        var backBtn = el.querySelector(".mobile-gov-id-back");
        if (backBtn) {
          backBtn.addEventListener("click", showFaceIntroScreen);
        }
      }
      timers.push(setTimeout(function () {
        renderScreen(buildFaceCaptureScreen(true));
        timers.push(setTimeout(function () {
          renderScreen(buildStayOnLineScreen());
          timers.push(setTimeout(completeFaceEnrollment, 2000));
        }, 2500));
      }, 3000));
    }

    function showFaceIntroScreen() {
      var el = renderScreen(buildFaceIntroScreen());
      if (!el) return;
      var startBtn = el.querySelector(".mobile-face-start-btn");
      if (startBtn) {
        startBtn.addEventListener("click", showFaceCaptureSequence);
      }
      var backBtn = el.querySelector(".mobile-gov-id-back");
      if (backBtn) {
        backBtn.addEventListener("click", function () {
          timers.forEach(function (t) { clearTimeout(t); });
          showReviewScreen("back");
        });
      }
    }

    function showProcessingScreen() {
      var el = renderScreen(buildProcessingScreen());
      timers.push(setTimeout(showFaceIntroScreen, 2000));
      if (el) {
        var backBtn = el.querySelector(".mobile-gov-id-back");
        if (backBtn) {
          backBtn.addEventListener("click", function () {
            timers.forEach(function (t) { clearTimeout(t); });
            showReviewScreen("back");
          });
        }
      }
    }

    function showCameraScreen(side) {
      var el = renderScreen(buildCameraScreen(side));
      if (!el) return;
      var takeBtn = el.querySelector(".mobile-camera-take-btn");
      if (takeBtn) {
        takeBtn.addEventListener("click", function () { showReviewScreen(side); });
      }
      var backBtn = el.querySelector(".mobile-camera-back");
      if (backBtn) {
        backBtn.addEventListener("click", function () {
          if (side === "back") showReviewScreen("front");
          else showScreen7();
        });
      }
    }

    function showScreen7() {
      var screenEl = overlay.querySelector("#mobile-screen");
      if (!screenEl) return;
      screenEl.innerHTML = buildScreen7();
      var captureBtn = screenEl.querySelector(".mobile-gov-id-capture-btn");
      if (captureBtn) {
        captureBtn.addEventListener("click", function () { showCameraScreen("front"); });
      }
      var backBtn = screenEl.querySelector(".mobile-gov-id-back");
      if (backBtn) {
        backBtn.addEventListener("click", function () {
          screenEl.innerHTML = buildScreen6();
          var beginBtn = screenEl.querySelector(".mobile-begin-verify-btn");
          if (beginBtn) {
            beginBtn.addEventListener("click", function () { showScreen7(); });
          }
        });
      }
    }

    function showReviewScreen(side) {
      var el = renderScreen(buildReviewScreen(side));
      if (!el) return;
      var backBtn = el.querySelector(".mobile-camera-back");
      if (backBtn) {
        backBtn.addEventListener("click", function () { showCameraScreen(side); });
      }
      var recaptureBtn = el.querySelector(".mobile-review-recapture-btn");
      if (recaptureBtn) {
        recaptureBtn.addEventListener("click", function () { showCameraScreen(side); });
      }
      var useBtn = el.querySelector(".mobile-review-use-btn");
      if (useBtn) {
        useBtn.addEventListener("click", function () {
          if (side === "front") showCameraScreen("back");
          else showProcessingScreen();
        });
      }
    }

    var overlay = document.createElement("div");
    overlay.className = "mobile-overlay";
    overlay.id = "mobile-overlay";
    overlay.innerHTML = [
      '<div class="mobile-overlay-close-wrap">',
        '<button class="mobile-overlay-close" type="button" aria-label="Close">',
          '<img src="' + closeSrc + '" alt="" />',
        "</button>",
      "</div>",
      '<div class="mobile-frame">',
        '<div class="mobile-screen" id="mobile-screen">',
          buildScreen1(),
        "</div>",
      "</div>"
    ].join("");

    function dismissOverlay(copy) {
      timers.forEach(function (t) { clearTimeout(t); });
      saveIdentityStep(LINDA_ID, "ended");
      showVerificationEndedState(copy);
      overlay.classList.remove("is-visible");
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 220);
    }

    timers.push(setTimeout(function () {
      if (waitingText) waitingText.textContent = "Link opened…";
      document.body.appendChild(overlay);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { overlay.classList.add("is-visible"); });
      });

      var closeBtn = overlay.querySelector(".mobile-overlay-close");
      if (closeBtn) {
        closeBtn.addEventListener("click", function () {
          var inDocCheck = !!overlay.querySelector("[data-doc-check]");
          timers.forEach(function (t) { clearTimeout(t); });
          overlay.classList.remove("is-visible");
          setTimeout(function () {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
          }, 220);
          if (loadingState) loadingState.classList.remove("is-active");
          if (inDocCheck) {
            showVerificationEndedState(docCheckExitedCopy());
          } else {
            showSendStateWithError("Not verified");
          }
        });
      }

      var inactivityTimer = setTimeout(function () {
        timers.forEach(function (t) { clearTimeout(t); });
        overlay.classList.remove("is-visible");
        setTimeout(function () {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 220);
        if (loadingState) loadingState.classList.remove("is-active");
        showVerificationEndedState(timedOutEndedCopy(60));
      }, 60000);
      timers.push(inactivityTimer);

      timers.push(setTimeout(function () {
        var screenEl = overlay.querySelector("#mobile-screen");
        if (screenEl) {
          screenEl.innerHTML = buildScreen2();
          var continueBtn = screenEl.querySelector(".mobile-continue-btn");
          if (continueBtn) {
            continueBtn.addEventListener("click", function () {
              timers.forEach(function (t) { clearTimeout(t); });
              if (waitingText) waitingText.textContent = "Photo taken…";
              screenEl.innerHTML = buildScreen3();
              timers.push(setTimeout(function () {
                if (waitingText) waitingText.textContent = "Verification in progress…";
                var isPersona = false;
                try { isPersona = !!sessionStorage.getItem("cosmosemr:personaFlow"); } catch (e) {}
                if (isPersona) {
                  screenEl.innerHTML = buildScreen4();
                  var confirmContinueBtn = screenEl.querySelector(".mobile-confirm-continue-btn");
                  if (confirmContinueBtn) {
                    confirmContinueBtn.addEventListener("click", function () {
                      timers.forEach(function (t) { clearTimeout(t); });
                      screenEl.innerHTML = buildScreen5();
                      timers.push(setTimeout(function () {
                        screenEl.innerHTML = buildScreen6();
                        var beginBtn = screenEl.querySelector(".mobile-begin-verify-btn");
                        if (beginBtn) {
                          beginBtn.addEventListener("click", showScreen7);
                        }
                      }, 2500));
                    });
                  }
                } else {
                  if (waitingText) waitingText.textContent = "Verification in progress…";
                  setTimeout(function () {
                    if (waitingText) waitingText.textContent = "Verified";
                    setTimeout(function () {
                      completeFaceEnrollment();
                    }, 800);
                  }, 800);
                }
              }, 2500));
            });
          }
        }
      }, 2000));
    }, 3000));

    return {
      cancel: function () {
        timers.forEach(function (t) { clearTimeout(t); });
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      },
      dismiss: function (msg) {
        dismissOverlay(msg);
      },
      isVisible: function () {
        return overlay.parentNode != null;
      }
    };
  }

  // Turns the "Send to" field into a combobox scoped to the currently
  // selected channel (SMS or Email): pick the active patient's saved
  // contact from the menu, or type any other destination.
  function initIdentitySendToCombo() {
    var input = document.getElementById("identity-phone-input");
    if (!input || input.dataset.comboReady) return;
    var field = input.closest(".identity-phone-field");
    if (!field) return;
    input.dataset.comboReady = "1";

    var combo = document.createElement("div");
    combo.className = "identity-send-combo";
    input.parentNode.insertBefore(combo, input);
    combo.appendChild(input);

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "identity-send-combo-toggle";
    toggle.setAttribute("aria-label", "Show saved contacts");
    toggle.tabIndex = -1;
    var chevron = document.createElement("img");
    chevron.src = "../assets/icons/icon-chevron-down-blue.svg";
    chevron.alt = "";
    toggle.appendChild(chevron);
    combo.appendChild(toggle);

    var menu = document.createElement("ul");
    menu.className = "identity-send-combo-menu";
    menu.setAttribute("role", "listbox");
    combo.appendChild(menu);

    function updateSelected() {
      var current = input.value.trim();
      menu.querySelectorAll(".identity-send-combo-option").forEach(function (li) {
        li.classList.toggle("is-selected", li.dataset.value === current);
      });
    }

    function setChannel(channel) {
      var activeId = getActiveTabId() ? getCurrentPatientId() : null;
      var contacts = getPatientContacts(activeId);
      var raw = channel === "email" ? contacts.email : contacts.phone;
      menu.innerHTML = "";
      if (raw) {
        var li = document.createElement("li");
        li.setAttribute("role", "option");
        li.className = "identity-send-combo-option";
        var masked = maskContact(raw);
        li.dataset.value = masked;
        li.textContent = masked;
        li.addEventListener("mousedown", function (e) {
          e.preventDefault();
          input.value = masked;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
          updateSelected();
          setOpen(false);
          input.focus();
        });
        menu.appendChild(li);
      }
      updateSelected();
    }
    input._identityComboSetChannel = setChannel;

    function setOpen(open) {
      combo.classList.toggle("is-open", open);
      chevron.src = open
        ? "../assets/icons/icon-chevron-up-blue.svg"
        : "../assets/icons/icon-chevron-down-blue.svg";
      if (open) updateSelected();
    }

    toggle.addEventListener("click", function () {
      var willOpen = !combo.classList.contains("is-open");
      setOpen(willOpen);
      if (willOpen) input.focus();
    });
    input.addEventListener("focus", function () { setOpen(true); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
    document.addEventListener("click", function (e) {
      if (!combo.contains(e.target)) setOpen(false);
    });

    var initialChannel = document.getElementById("identity-channel-email") && document.getElementById("identity-channel-email").checked
      ? "email"
      : "sms";
    setChannel(initialChannel);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("identity-card")) return;

    initIdentityPanelForPatient();
    var activeId = getActiveTabId() ? getCurrentPatientId() : null;
    applyVerifiedPhotoChrome(activeId);
    initIdentityEmmaSendState(activeId || LINDA_ID, { navigateOnComplete: false });
    initVerificationEndedState();
    initEnrolledSummaryState();
    initIdentitySendToCombo();
  });
})();
