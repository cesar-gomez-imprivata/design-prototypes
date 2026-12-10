(function () {
  "use strict";

  var attachSegmentedMask = window.PatientTab.attachSegmentedMask;

  var defaults = {
    name: "John Doe",
    mrn: "05544",
    ssn: "856-24-1346",
    sex: "Male",
    dob: "01/06/1970",
    provider: "Dr. Clara Johnson"
  };

  var LINDA_MRN = "3872616";
  var LINDA_DOB = "12/16/1974";
  var DOB_FORMAT_MESSAGE = "Enter the right format (mm/dd/yyyy)";
  var DOB_MISMATCH_MESSAGE = "Date of birth doesn't match with this patient";

  var EMMA_ID = "emma-johnson";
  var EMMA_MRN = "799123";
  var EMMA_DOB = "03/02/2000";
  var EMMA_RECORD_SEED = {
    name: "Emma Sophia Johnson",
    mrn: EMMA_MRN,
    dob: EMMA_DOB,
    sex: "Female",
    phone: "555-123-4567",
    phones: {
      home: "555-123-4567",
      work: "555-123-4567",
      mobile: "555-123-4567"
    },
    email: "emmaj@gmail.com",
    provider: "Dr. John Watson",
    address1: "4567 Oak Ridge Drive",
    address2: "Suite 101",
    city: "Charlotte",
    state: "NC",
    zip: "28215",
    county: "Mecklenburg"
  };

  function computeAgeYears(dobStr) {
    var parsed = parseDob(dobStr);
    if (!parsed) return null;
    var today = new Date();
    var age = today.getFullYear() - parsed.getFullYear();
    var hadBirthday = today.getMonth() > parsed.getMonth() ||
      (today.getMonth() === parsed.getMonth() && today.getDate() >= parsed.getDate());
    if (!hadBirthday) age -= 1;
    return age;
  }

  function nameSearchKey(fullName) {
    var parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return fullName.trim().toLowerCase();
    return (parts[0] + " " + parts[parts.length - 1]).toLowerCase();
  }

  function ensureEmmaRecordSeeded() {
    if (window.PatientTab.getPatientRecord(EMMA_ID)) return;
    var record = Object.assign({}, EMMA_RECORD_SEED);
    record.age = computeAgeYears(record.dob);
    window.PatientTab.savePatientRecord(EMMA_ID, record);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (/(?:^|[?&])from=login(?:&|$)/.test(window.location.search)) {
      var appEl = document.querySelector(".app");
      if (appEl) {
        appEl.classList.add("page-fade-in");
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            appEl.classList.add("page-fade-in-active");
          });
        });
      }
    }

    var findBtn = document.getElementById("find-btn");
    var resetBtn = document.getElementById("reset-btn");
    var identifyBtn = document.getElementById("identify-btn");
    var addPatientBtn = document.getElementById("tab-add-patient");
    var scheduleBtn = document.getElementById("tab-schedule");
    var nameField = document.getElementById("field-name");
    var lastNameField = document.getElementById("field-last-name");

    findBtn.addEventListener("click", handleFind);
    resetBtn.addEventListener("click", handleReset);
    identifyBtn.addEventListener("click", handleIdentify);
    addPatientBtn.addEventListener("click", function () {
      window.location.href = "add-patient.html";
    });
    scheduleBtn.addEventListener("click", function () {
      window.location.href = "schedule.html";
    });
    nameField.addEventListener("input", function () {
      if (nameField.value.trim() === "") {
        showNameError("This field is mandatory");
      } else {
        clearNameError();
      }
      updateFindButtonState();
    });
    lastNameField.addEventListener("input", function () {
      if (lastNameField.value.trim() === "") {
        showLastNameError("This field is mandatory");
      } else {
        clearLastNameError();
      }
      updateFindButtonState();
    });

    updateFindButtonState();
    initDropdown();
    initSsnField();
    initDobField();

    var mrnField = document.getElementById("field-mrn");
    if (mrnField) {
      mrnField.addEventListener("input", function () {
        clearMrnError();
        updateFindButtonState();
      });
    }
  });

  function initSsnField() {
    var ssnField = document.getElementById("field-ssn");
    attachSegmentedMask(ssnField, [3, 2, 4], ["-", "-"]);
  }

  function parseDob(value) {
    var match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!match) return null;
    var month = parseInt(match[1], 10);
    var day = parseInt(match[2], 10);
    var year = parseInt(match[3], 10);
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > 31) return null;
    var date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  function isFutureDate(date) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return date.getTime() > today.getTime();
  }

  function showDobError(message) {
    var wrap = document.getElementById("field-dob-wrap");
    wrap.classList.add("field-error");
    var msgEl = wrap.querySelector(".field-error-message");
    if (msgEl) msgEl.textContent = message || DOB_FORMAT_MESSAGE;
  }

  function clearDobError() {
    var wrap = document.getElementById("field-dob-wrap");
    wrap.classList.remove("field-error");
    var msgEl = wrap.querySelector(".field-error-message");
    if (msgEl) msgEl.textContent = DOB_FORMAT_MESSAGE;
  }

  function showMrnError(message) {
    var wrap = document.getElementById("field-mrn-wrap");
    if (!wrap) return;
    wrap.classList.add("field-error");
    var msgEl = wrap.querySelector(".field-error-message");
    if (msgEl && message) msgEl.textContent = message;
  }

  function clearMrnError() {
    var wrap = document.getElementById("field-mrn-wrap");
    if (wrap) wrap.classList.remove("field-error");
  }

  function validateDob() {
    var dobField = document.getElementById("field-dob");
    var value = dobField.value.trim();
    if (value === "") {
      clearDobError();
      return;
    }
    var date = parseDob(value);
    if (!date || isFutureDate(date)) {
      showDobError();
    } else {
      clearDobError();
    }
  }

  function initDobField() {
    var dobField = document.getElementById("field-dob");

    attachSegmentedMask(dobField, [2, 2, 4], ["/", "/"]);
    dobField.addEventListener("blur", validateDob);
  }

  function updateFindButtonState() {
    var mrnField = document.getElementById("field-mrn");
    var mrn = mrnField ? mrnField.value.trim().toLowerCase() : "";
    if (mrn === "multiple") {
      document.getElementById("find-btn").disabled = false;
      return;
    }
    var name = document.getElementById("field-name").value.trim();
    var lastName = document.getElementById("field-last-name").value.trim();
    document.getElementById("find-btn").disabled = name === "" || lastName === "";
  }

  function initDropdown() {
    var dropdown = document.getElementById("sex-dropdown");
    var toggle = document.getElementById("sex-toggle");
    var caret = document.getElementById("sex-caret");
    var valueLabel = document.getElementById("sex-value");
    var list = document.getElementById("sex-list");
    var options = list.querySelectorAll("li");

    function open() {
      dropdown.classList.add("open");
      toggle.setAttribute("aria-expanded", "true");
      caret.src = "../assets/icons/icon-dropdown-caret-up.svg";
    }

    function close() {
      dropdown.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      caret.src = "../assets/icons/icon-dropdown-caret-down.svg";
    }

    toggle.addEventListener("click", function () {
      if (dropdown.classList.contains("open")) {
        close();
      } else {
        open();
      }
    });

    options.forEach(function (option) {
      option.addEventListener("click", function () {
        options.forEach(function (o) { o.classList.remove("active"); });
        option.classList.add("active");
        valueLabel.textContent = option.getAttribute("data-value");
        valueLabel.classList.remove("is-placeholder");
        close();
      });
    });

    document.addEventListener("click", function (e) {
      if (!dropdown.contains(e.target)) close();
    });
  }

  function setSexValue(value) {
    document.getElementById("sex-value").textContent = value;
    var options = document.querySelectorAll("#sex-list li");
    options.forEach(function (o) {
      o.classList.toggle("active", o.getAttribute("data-value") === value);
    });
  }

  function showNameError(message) {
    var wrap = document.getElementById("field-name-wrap");
    wrap.classList.add("field-error");
    if (message) {
      var msgEl = wrap.querySelector(".field-error-message");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function clearNameError() {
    document.getElementById("field-name-wrap").classList.remove("field-error");
  }

  function showLastNameError(message) {
    var wrap = document.getElementById("field-last-name-wrap");
    wrap.classList.add("field-error");
    if (message) {
      var msgEl = wrap.querySelector(".field-error-message");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function clearLastNameError() {
    document.getElementById("field-last-name-wrap").classList.remove("field-error");
  }

  function handleFind() {
    var mrnFieldEarly = document.getElementById("field-mrn");
    if (mrnFieldEarly && mrnFieldEarly.value.trim().toLowerCase() === "multiple") {
      window.location.href = "multiple-results.html";
      return;
    }

    var nameField = document.getElementById("field-name");
    var lastNameField = document.getElementById("field-last-name");
    var name = nameField.value.trim();
    var lastName = lastNameField.value.trim();

    var hasError = false;
    if (name === "") {
      showNameError("This field is mandatory");
      hasError = true;
    } else {
      clearNameError();
    }
    if (lastName === "") {
      showLastNameError("This field is mandatory");
      hasError = true;
    } else {
      clearLastNameError();
    }
    if (hasError) {
      (name === "" ? nameField : lastNameField).focus();
      return;
    }

    var dobField = document.getElementById("field-dob");
    var dobValue = dobField.value.trim();
    if (dobValue !== "") {
      var parsedDob = parseDob(dobValue);
      if (!parsedDob || isFutureDate(parsedDob)) {
        showDobError(DOB_FORMAT_MESSAGE);
        dobField.focus();
        return;
      }
    }
    clearDobError();

    var mrnField = document.getElementById("field-mrn");
    var mrnValue = mrnField ? mrnField.value.trim() : "";

    if (mrnValue.toLowerCase() === "multiple") {
      showMultipleResults();
      return;
    }

    var fullName = name + " " + lastName;
    if (fullName.toLowerCase() === "linda moreno") {
      var mrnMismatch = mrnValue !== "" && mrnValue !== LINDA_MRN;
      var dobMismatch = dobValue !== "" && dobValue !== LINDA_DOB;
      if (mrnMismatch) {
        showMrnError("MRN doesn't match with this patient");
      } else {
        clearMrnError();
      }
      if (dobMismatch) {
        showDobError(DOB_MISMATCH_MESSAGE);
      }
      if (mrnMismatch || dobMismatch) {
        (mrnMismatch ? mrnField : dobField).focus();
        return;
      }
      window.PatientTab.setBiometricEnrolled(true, window.PatientTab.LINDA_ID);
      window.PatientTab.open(window.PatientTab.LINDA_ID, "Linda Moreno", "patient-demographics.html");
      window.location.href = "patient-demographics.html";
      return;
    }

    if (nameSearchKey(fullName) === "emma johnson") {
      var emmaMrnMismatch = mrnValue !== "" && mrnValue !== EMMA_MRN;
      var emmaDobMismatch = dobValue !== "" && dobValue !== EMMA_DOB;
      if (emmaMrnMismatch) {
        showMrnError("MRN doesn't match with this patient");
      } else {
        clearMrnError();
      }
      if (emmaDobMismatch) {
        showDobError(DOB_MISMATCH_MESSAGE);
      }
      if (emmaMrnMismatch || emmaDobMismatch) {
        (emmaMrnMismatch ? mrnField : dobField).focus();
        return;
      }
      ensureEmmaRecordSeeded();
      window.PatientTab.open(EMMA_ID, EMMA_RECORD_SEED.name, "patient-demographics.html");
      window.location.href = "patient-demographics.html";
      return;
    }

    var savedPatients = window.PatientTab.getAllPatients();
    var lowerName = fullName.toLowerCase();
    for (var id in savedPatients) {
      if (Object.prototype.hasOwnProperty.call(savedPatients, id)) {
        var record = savedPatients[id];
        if (record && record.name && record.name.trim().toLowerCase() === lowerName) {
          window.PatientTab.open(id, record.name, "patient-demographics.html");
          window.location.href = "patient-demographics.html";
          return;
        }
      }
    }

    window.PatientTab.showBanner({
      modifierClass: "appointment-banner-warning",
      iconVariant: "warning",
      title: "Patient not found",
      subtitle: "No patients match the search criteria: check the entered information or try a broader search",
      noOverlay: true
    });
  }

  function handleIdentify() {
    document.getElementById("field-name").value = "";
    document.getElementById("field-last-name").value = "";
    clearNameError();
    clearLastNameError();
    updateFindButtonState();
    try {
      // Step 10 only means "the enroll phase (steps 3-9) is behind us".
      // A null patient bookmark reads the same whether that's actually true
      // or the enroll phase was never reached at all (e.g. clicking Identify
      // straight from step 2) - both leave no patient-scoped bookmark. Gate
      // on the watermark itself instead, which only reaches 9 by genuinely
      // completing Isabella's enroll/verify/schedule steps.
      var _gdProgress = parseInt(sessionStorage.getItem('guided:progress'), 10);
      if (!isFinite(_gdProgress)) _gdProgress = 0;
      if (_gdProgress >= 9) {
        sessionStorage.setItem('guided:progress', '10');
      }
    } catch (_) {}
    window.PatientTab.launchWorkflow({
      src: "../workflows/identify.html",
      title: "Identify patient",
      onClose: function (opened) {
        if (opened) {
          window.PatientTab.setBiometricEnrolled(true, window.PatientTab.LINDA_ID);
          window.PatientTab.open(window.PatientTab.LINDA_ID, "Linda Moreno", "patient-demographics.html");
          window.location.href = "patient-demographics.html";
        }
      }
    });
  }

  function handleReset() {
    document.getElementById("field-name").value = "";
    document.getElementById("field-last-name").value = "";
    document.getElementById("field-mrn").value = "";
    document.getElementById("field-ssn").value = "";
    setSexValue("Select one");
    document.getElementById("sex-value").classList.add("is-placeholder");
    document.querySelectorAll("#sex-list li").forEach(function (o) { o.classList.remove("active"); });
    document.getElementById("field-dob").value = "";
    document.getElementById("field-provider").value = "";
    clearNameError();
    clearLastNameError();
    clearDobError();
    clearMrnError();
    updateFindButtonState();
  }
})();
