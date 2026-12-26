(function () {
  "use strict";

  var attachSegmentedMask = window.PatientTab.attachSegmentedMask;
  var PHONE_PREFIX = window.PatientTab.PHONE_PREFIX;
  var PHONE_SEGMENTS = window.PatientTab.PHONE_SEGMENTS;
  var PHONE_SEPARATORS = window.PatientTab.PHONE_SEPARATORS;

  document.addEventListener("DOMContentLoaded", function () {
    var identifyTab = document.getElementById("tab-identify");
    var scheduleTab = document.getElementById("tab-schedule");
    var createBtn = document.getElementById("create-btn");
    var resetBtn = document.getElementById("reset-btn");
    var nameField = document.getElementById("field-name");
    var lastNameField = document.getElementById("field-last-name");

    identifyTab.addEventListener("click", function () {
      window.location.href = "identify.html";
    });
    scheduleTab.addEventListener("click", function () {
      window.location.href = "schedule.html";
    });
    createBtn.addEventListener("click", handleCreate);
    resetBtn.addEventListener("click", handleReset);
    // Each handler below only shows/clears the mandatory error for the field
    // the user is actually editing -- typing in one field must never reveal
    // an error on the untouched sibling. The duplicate check is safe to share
    // since it only fires once both fields already have content.
    function handleFirstNameInput() {
      var first = nameField.value.trim();
      var last = lastNameField.value.trim();

      if (first === "") {
        showNameError("This field is mandatory");
      }

      var isDuplicate = first !== "" && last !== "" && isDuplicatePatientName(first + " " + last);
      if (isDuplicate) {
        showNameError("This patient already exists, look in the Identify section for the patient");
        showLastNameSilentError();
      } else {
        clearDuplicateNameError();
        if (first !== "") clearNameError();
      }

      updateCreateBtnState(isDuplicate);
    }
    function handleLastNameInput() {
      var first = nameField.value.trim();
      var last = lastNameField.value.trim();

      if (last === "") {
        showLastNameError("This field is mandatory");
      }

      var isDuplicate = first !== "" && last !== "" && isDuplicatePatientName(first + " " + last);
      if (isDuplicate) {
        showNameError("This patient already exists, look in the Identify section for the patient");
        showLastNameSilentError();
      } else {
        clearDuplicateNameError();
        if (last !== "") clearLastNameError();
      }

      updateCreateBtnState(isDuplicate);
    }
    nameField.addEventListener("input", handleFirstNameInput);
    lastNameField.addEventListener("input", handleLastNameInput);
    function focusCreateIfReady() {
      if (!createBtn.disabled) createBtn.focus();
    }
    // Blur only validates the field being left -- moving from First to Last
    // must not reveal Last's error before the user has actually blurred it.
    function validateFirstNameMandatory() {
      var first = nameField.value.trim();
      var last = lastNameField.value.trim();

      if (first === "") {
        showNameError("This field is mandatory");
      } else {
        clearNameError();
      }

      var isDuplicate = first !== "" && last !== "" && isDuplicatePatientName(first + " " + last);
      if (isDuplicate) {
        showNameError("This patient already exists, look in the Identify section for the patient");
        showLastNameSilentError();
      } else if (last !== "") {
        clearLastNameError();
      }

      updateCreateBtnState(isDuplicate);
    }
    function validateLastNameMandatory() {
      var first = nameField.value.trim();
      var last = lastNameField.value.trim();

      if (last === "") {
        showLastNameError("This field is mandatory");
      } else {
        clearLastNameError();
      }

      var isDuplicate = first !== "" && last !== "" && isDuplicatePatientName(first + " " + last);
      if (isDuplicate) {
        showNameError("This patient already exists, look in the Identify section for the patient");
        showLastNameSilentError();
      } else if (first !== "") {
        clearNameError();
      }

      updateCreateBtnState(isDuplicate);
    }
    // Enter is a submit-style gesture (it jumps straight to Create), so it
    // is the one path that intentionally reveals both fields' errors at once.
    function validateNameMandatory() {
      var first = nameField.value.trim();
      var last = lastNameField.value.trim();

      clearNameError();
      clearLastNameError();

      var mandatoryMissing = false;
      if (first === "") {
        showNameError("This field is mandatory");
        mandatoryMissing = true;
      }
      if (last === "") {
        showLastNameError("This field is mandatory");
        mandatoryMissing = true;
      }

      var isDuplicate = !mandatoryMissing && isDuplicatePatientName(first + " " + last);
      if (isDuplicate) {
        showNameError("This patient already exists, look in the Identify section for the patient");
        showLastNameSilentError();
      }

      updateCreateBtnState(isDuplicate);
    }
    function handleNameEnter(e) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      validateNameMandatory();
      focusCreateIfReady();
    }
    nameField.addEventListener("blur", validateFirstNameMandatory);
    lastNameField.addEventListener("blur", validateLastNameMandatory);
    nameField.addEventListener("keydown", handleNameEnter);
    lastNameField.addEventListener("keydown", handleNameEnter);
    if (isDuplicatePatientName((nameField.value.trim() + " " + lastNameField.value.trim()).trim())) {
      nameField.value = "";
      lastNameField.value = "";
      document.getElementById("field-dob").value = "";
      // Lets the guided-demo coach explain the blank form; cleared as soon
      // as the user starts typing a new name.
      nameField.setAttribute("data-duplicate-cleared", "");
      var dropClearedMarker = function () { nameField.removeAttribute("data-duplicate-cleared"); };
      nameField.addEventListener("input", dropClearedMarker, { once: true });
      lastNameField.addEventListener("input", dropClearedMarker, { once: true });
    }
    updateCreateBtnState();

    initDropdown("sex-dropdown", "sex-toggle", "sex-caret", "sex-value", "sex-list");
    initDropdown("state-dropdown", "state-toggle", "state-caret", "state-value", "state-list");
    initSsnField();
    initDobField();
    initZipField();
    initEmailField();
    initPhoneField();
    initMrnField();
  });

  var AUTOFILL_PATIENTS = {
    "isabella johnson": {
      mrn: "123456",
      phone: "123-444-5555",
      phones: {
        home: "123-444-5555",
        work: "123-555-6666",
        mobile: "123-666-7777"
      },
      email: "isabellajohnson@gmail.com",
      dob: "12/12/2000",
      provider: "Dr. John Watson",
      sex: "Female",
      ssn: "123-45-6789",
      address1: "123 Maplewood Street 5432",
      address2: "Clintwood",
      city: "Murfreesboro",
      state: "TN",
      zip: "45180"
    }
  };

  function autoFillPatient(name) {
    var data = AUTOFILL_PATIENTS[name.toLowerCase()];
    if (!data) return;

    document.getElementById("field-mrn").value = data.mrn;
    // Date of birth is mandatory and typed by the user; keep theirs.
    var dobField = document.getElementById("field-dob");
    if (!dobField.value.trim()) dobField.value = data.dob;
    document.getElementById("field-phone").value = PHONE_PREFIX + data.phone;
    document.getElementById("field-email").value = data.email;
    document.getElementById("field-ssn").value = data.ssn;
    document.getElementById("field-provider").value = data.provider;
    document.getElementById("field-address1").value = data.address1;
    document.getElementById("field-address2").value = data.address2;
    document.getElementById("field-city").value = data.city;
    document.getElementById("field-zip").value = data.zip;

    document.getElementById("sex-value").textContent = data.sex;
    document.getElementById("sex-value").classList.remove("is-placeholder");
    document.querySelectorAll("#sex-list li").forEach(function (o) {
      o.classList.toggle("active", o.getAttribute("data-value") === data.sex);
    });

    document.getElementById("state-value").textContent = data.state;
    document.querySelectorAll("#state-list li").forEach(function (o) {
      o.classList.toggle("active", o.getAttribute("data-value") === data.state);
    });
  }

  function initSsnField() {
    var ssnField = document.getElementById("field-ssn");
    attachSegmentedMask(ssnField, [3, 2, 4], ["-", "-"]);
  }

  var PHONE_MSG_LENGTH = "Phone number must have at least 10 digits";
  var PHONE_MSG_TAKEN = "This number is linked to another patient";

  function showPhoneError(message) {
    var wrap = document.getElementById("field-phone-wrap");
    wrap.classList.add("field-error");
    if (message) {
      var msgEl = wrap.querySelector(".field-error-message");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function clearPhoneError() {
    document.getElementById("field-phone-wrap").classList.remove("field-error");
  }

  function phoneDigitCount() {
    var phoneField = document.getElementById("field-phone");
    var raw = phoneField.value.replace(/^\(\+1\)\s*/, "");
    return raw.replace(/\D/g, "").length;
  }

  function typedPhoneDigits() {
    var phoneField = document.getElementById("field-phone");
    return phoneField.value.replace(/^\(\+1\)\s*/, "").replace(/\D/g, "");
  }

  function collectOpenPatientPhones() {
    var used = {};
    function add(value) {
      var key = normalizePhone(value);
      if (key) used[key] = true;
    }
    add("1234567891");
    var patients = window.PatientTab.getAllPatients();
    for (var id in patients) {
      if (!Object.prototype.hasOwnProperty.call(patients, id)) continue;
      var record = patients[id];
      if (!record) continue;
      add(record.phone);
      if (record.phones) {
        add(record.phones.home);
        add(record.phones.work);
        add(record.phones.mobile);
      }
    }
    return used;
  }

  function isPhoneTaken(digits) {
    if (!digits || digits.length < 10) return false;
    var used = collectOpenPatientPhones();
    return !!used[digits];
  }

  function validatePhone() {
    var digits = typedPhoneDigits();
    if (digits.length === 0) {
      clearPhoneError();
      return;
    }
    if (digits.length < 10) {
      showPhoneError(PHONE_MSG_LENGTH);
      return;
    }
    if (isPhoneTaken(digits)) {
      showPhoneError(PHONE_MSG_TAKEN);
      return;
    }
    clearPhoneError();
  }

  function initPhoneField() {
    var phoneField = document.getElementById("field-phone");
    attachSegmentedMask(phoneField, PHONE_SEGMENTS, PHONE_SEPARATORS, PHONE_PREFIX);
    phoneField.addEventListener("change", clearPhoneError);
    phoneField.addEventListener("blur", validatePhone);
  }

  function initZipField() {
    var zipField = document.getElementById("field-zip");
    attachSegmentedMask(zipField, [5], []);
  }

  function initMrnField() {
    var mrnField = document.getElementById("field-mrn");
    if (!mrnField) return;
    mrnField.addEventListener("input", function () {
      var stripped = mrnField.value.replace(/\s+/g, "");
      if (stripped !== mrnField.value) mrnField.value = stripped;
    });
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
    if (message) {
      var msgEl = wrap.querySelector(".field-error-message");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function clearDobError() {
    document.getElementById("field-dob-wrap").classList.remove("field-error");
  }

  function validateDob() {
    var dobField = document.getElementById("field-dob");
    var value = dobField.value.trim();
    if (value === "") {
      showDobError("This field is mandatory");
      updateCreateBtnState();
      return;
    }
    var date = parseDob(value);
    if (!date || isFutureDate(date)) {
      showDobError("Enter the right format (mm/dd/yyyy)");
      updateCreateBtnState();
      return;
    }
    var age = computeAgeYears(value);
    if (age !== null && age < 13) {
      showDobError("User must be at least 13 years old");
      updateCreateBtnState();
      return;
    }
    clearDobError();
    updateCreateBtnState();
  }

  function initDobField() {
    var dobField = document.getElementById("field-dob");

    attachSegmentedMask(dobField, [2, 2, 4], ["/", "/"]);
    dobField.addEventListener("blur", validateDob);
    // The segmented mask cancels the native input event and fires "change"
    // after each keystroke instead, so Create updates on both. Wrapped so the
    // event object is not passed as updateCreateBtnState's duplicate flag.
    function refreshCreateBtn() { updateCreateBtnState(); }
    dobField.addEventListener("input", refreshCreateBtn);
    dobField.addEventListener("change", refreshCreateBtn);
    dobField.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      validateDob();
      var createBtn = document.getElementById("create-btn");
      if (createBtn && !createBtn.disabled) createBtn.focus();
    });
  }

  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function showEmailError() {
    document.getElementById("field-email-wrap").classList.add("field-error");
  }

  function clearEmailError() {
    document.getElementById("field-email-wrap").classList.remove("field-error");
  }

  function validateEmail() {
    var emailField = document.getElementById("field-email");
    var value = emailField.value.trim();
    if (value === "" || EMAIL_PATTERN.test(value)) {
      clearEmailError();
    } else {
      showEmailError();
    }
  }

  function initEmailField() {
    var emailField = document.getElementById("field-email");
    emailField.addEventListener("input", validateEmail);
    emailField.addEventListener("blur", validateEmail);
  }

  function initDropdown(dropdownId, toggleId, caretId, valueId, listId) {
    var dropdown = document.getElementById(dropdownId);
    var toggle = document.getElementById(toggleId);
    var caret = document.getElementById(caretId);
    var valueLabel = document.getElementById(valueId);
    var list = document.getElementById(listId);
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
    wrap.classList.remove("field-error-silent");
    wrap.classList.add("field-error");
    if (message) {
      var msgEl = wrap.querySelector(".field-error-message");
      if (msgEl) msgEl.textContent = message;
    }
  }

  function clearLastNameError() {
    var wrap = document.getElementById("field-last-name-wrap");
    wrap.classList.remove("field-error");
    wrap.classList.remove("field-error-silent");
  }

  // Clears only the duplicate-name state (First name's "already exists"
  // message and Last name's silent outline), never a "mandatory" error.
  function clearDuplicateNameError() {
    var nameWrap = document.getElementById("field-name-wrap");
    var msgEl = nameWrap.querySelector(".field-error-message");
    if (msgEl && /already exists/i.test(msgEl.textContent)) nameWrap.classList.remove("field-error");
    document.getElementById("field-last-name-wrap").classList.remove("field-error-silent");
  }

  function showLastNameSilentError() {
    var wrap = document.getElementById("field-last-name-wrap");
    wrap.classList.remove("field-error");
    wrap.classList.add("field-error-silent");
  }

  function isDuplicatePatientName(name) {
    var lower = name.toLowerCase();
    if (lower === "linda moreno") return true;
    var patients = window.PatientTab.getAllPatients();
    for (var id in patients) {
      if (Object.prototype.hasOwnProperty.call(patients, id)) {
        var record = patients[id];
        if (record && record.name && record.name.trim().toLowerCase() === lower) {
          return true;
        }
      }
    }
    return false;
  }

  function generatePatientId() {
    return "patient-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  }

  var STREET_POOL = ["123 Oak Street", "45 Birch Lane", "982 Elm Court", "17 Cedar Avenue", "560 Pine Road", "234 Maple Drive"];
  var CITY_POOL = ["Springfield", "Riverside", "Fairview", "Greenville", "Clinton", "Georgetown"];
  var STATE_POOL = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"];
  var COUNTY_POOL = ["Bristol", "Suffolk", "Middlesex", "Essex", "Worcester", "Hampden"];
  var EMAIL_DOMAIN_POOL = ["mail.com", "example.com", "healthmail.com"];

  function randomItem(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function randomDigits(length) {
    var out = "";
    for (var i = 0; i < length; i++) {
      out += Math.floor(Math.random() * 10);
    }
    return out;
  }

  function randomMrn() {
    return randomDigits(6);
  }

  function randomZip() {
    return randomDigits(5);
  }

  function repeatDigit(count) {
    var d = Math.floor(Math.random() * 10);
    var out = "";
    for (var i = 0; i < count; i++) out += d;
    return out;
  }

  function normalizePhone(value) {
    if (!value) return "";
    return String(value).replace(/\D/g, "");
  }

  function collectUsedPhones() {
    var used = {};
    function add(value) {
      var key = normalizePhone(value);
      if (key) used[key] = true;
    }
    add("1234567891");
    var seedAutofill = AUTOFILL_PATIENTS["isabella johnson"];
    if (seedAutofill && seedAutofill.phones) {
      add(seedAutofill.phones.home);
      add(seedAutofill.phones.work);
      add(seedAutofill.phones.mobile);
    }
    var patients = window.PatientTab.getAllPatients();
    for (var id in patients) {
      if (!Object.prototype.hasOwnProperty.call(patients, id)) continue;
      var record = patients[id];
      if (!record) continue;
      add(record.phone);
      if (record.phones) {
        add(record.phones.home);
        add(record.phones.work);
        add(record.phones.mobile);
      }
    }
    return used;
  }

  function buildPatternedPhone(usedSet) {
    for (var attempt = 0; attempt < 40; attempt++) {
      var mid = repeatDigit(3);
      var end = repeatDigit(4);
      var candidate = "123-" + mid + "-" + end;
      var key = normalizePhone(candidate);
      if (!usedSet[key]) {
        usedSet[key] = true;
        return candidate;
      }
    }
    for (var fallback = 0; fallback < 100; fallback++) {
      var randomCandidate = "123-" + randomDigits(3) + "-" + randomDigits(4);
      var randomKey = normalizePhone(randomCandidate);
      if (!usedSet[randomKey]) {
        usedSet[randomKey] = true;
        return randomCandidate;
      }
    }
    return "123-" + randomDigits(3) + "-" + randomDigits(4);
  }

  function randomDob() {
    var now = new Date();
    var age = 18 + Math.floor(Math.random() * 73);
    var year = now.getFullYear() - age;
    var month = 1 + Math.floor(Math.random() * 12);
    var day = 1 + Math.floor(Math.random() * 28);
    return String(month).padStart(2, "0") + "/" + String(day).padStart(2, "0") + "/" + year;
  }

  function randomEmail(name) {
    var words = name.toLowerCase().replace(/[^a-z\s]/g, "").trim().split(/\s+/).filter(Boolean);
    var handle = words.map(function (w) { return w.charAt(0); }).join("").slice(0, 10);
    return (handle || "patient") + "@mail.com";
  }

  function randomSex() {
    return "Female";
  }

  function computeAgeYears(dobStr) {
    var parts = dobStr.split("/");
    if (parts.length !== 3) return null;
    var dob = new Date(parseInt(parts[2], 10), parseInt(parts[0], 10) - 1, parseInt(parts[1], 10));
    if (isNaN(dob.getTime())) return null;
    var today = new Date();
    var age = today.getFullYear() - dob.getFullYear();
    var hasHadBirthdayThisYear =
      today.getMonth() > dob.getMonth() ||
      (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
    if (!hasHadBirthdayThisYear) age -= 1;
    return age;
  }

  function fieldOrNull(id) {
    var value = document.getElementById(id).value.trim();
    return value === "" ? null : value;
  }

  function getDropdownValue(valueId) {
    return document.getElementById(valueId).textContent;
  }

  function buildPatientRecord(name) {
    var dob = fieldOrNull("field-dob") || randomDob();
    var sex = getDropdownValue("sex-value");
    if (sex === "Select one") sex = randomSex();
    var state = getDropdownValue("state-value");
    if (state === "Select") state = randomItem(STATE_POOL);

    var autofill = AUTOFILL_PATIENTS[name.toLowerCase()];
    var phones;
    if (autofill && autofill.phones) {
      phones = autofill.phones;
    } else {
      var used = collectUsedPhones();
      var typedPhone = fieldOrNull("field-phone");
      var home;
      if (typedPhone) {
        home = typedPhone.replace(/^\(\+1\)\s*/, "");
        used[normalizePhone(home)] = true;
      } else {
        home = buildPatternedPhone(used);
      }
      phones = {
        home: home,
        work: buildPatternedPhone(used),
        mobile: buildPatternedPhone(used)
      };
    }

    return {
      name: name,
      mrn: fieldOrNull("field-mrn") || randomMrn(),
      dob: dob,
      sex: sex,
      age: computeAgeYears(dob),
      phone: phones.home,
      phones: phones,
      email: fieldOrNull("field-email") || randomEmail(name),
      provider: fieldOrNull("field-provider") || "Dr. John Watson",
      address1: fieldOrNull("field-address1") || randomItem(STREET_POOL),
      address2: fieldOrNull("field-address2") || "",
      city: fieldOrNull("field-city") || randomItem(CITY_POOL),
      state: state,
      zip: fieldOrNull("field-zip") || randomZip(),
      county: randomItem(COUNTY_POOL)
    };
  }

  function updateCreateBtnState(isDuplicateOverride) {
    var first = document.getElementById("field-name").value.trim();
    var last = document.getElementById("field-last-name").value.trim();
    var dobValue = document.getElementById("field-dob").value.trim();
    var createBtn = document.getElementById("create-btn");
    if (first === "" || last === "") {
      createBtn.disabled = true;
      return;
    }
    if (dobValue === "") {
      createBtn.disabled = true;
      return;
    }
    var parsedDob = parseDob(dobValue);
    if (!parsedDob || isFutureDate(parsedDob)) {
      createBtn.disabled = true;
      return;
    }
    var ageYears = computeAgeYears(dobValue);
    if (ageYears !== null && ageYears < 13) {
      createBtn.disabled = true;
      return;
    }
    createBtn.disabled = isDuplicateOverride !== undefined ? isDuplicateOverride : isDuplicatePatientName(first + " " + last);
  }

  function handleCreate() {
    var nameField = document.getElementById("field-name");
    var lastNameField = document.getElementById("field-last-name");
    var first = nameField.value.trim();
    var last = lastNameField.value.trim();

    clearNameError();
    clearLastNameError();

    if (first === "") {
      showNameError("This field is mandatory");
      nameField.focus();
      return;
    }
    if (last === "") {
      showLastNameError("This field is mandatory");
      lastNameField.focus();
      return;
    }

    var name = (first + " " + last).trim();

    if (isDuplicatePatientName(name)) {
      showNameError("This patient already exists, look in the Identify section for the patient");
      showLastNameSilentError();
      nameField.focus();
      return;
    }

    autoFillPatient(name);

    var dobField = document.getElementById("field-dob");
    var dobValue = dobField.value.trim();
    if (dobValue === "") {
      showDobError("This field is mandatory");
      dobField.focus();
      return;
    }
    var parsedDob = parseDob(dobValue);
    if (!parsedDob || isFutureDate(parsedDob)) {
      showDobError("Enter the right format (mm/dd/yyyy)");
      dobField.focus();
      return;
    }
    var handleAge = computeAgeYears(dobValue);
    if (handleAge !== null && handleAge < 13) {
      showDobError("User must be at least 13 years old");
      dobField.focus();
      return;
    }
    clearDobError();

    var phoneField = document.getElementById("field-phone");
    var phoneDigits = typedPhoneDigits();
    if (phoneDigits.length > 0 && phoneDigits.length < 10) {
      showPhoneError(PHONE_MSG_LENGTH);
      phoneField.focus();
      return;
    }
    if (isPhoneTaken(phoneDigits)) {
      showPhoneError(PHONE_MSG_TAKEN);
      phoneField.focus();
      return;
    }
    clearPhoneError();

    var emailField = document.getElementById("field-email");
    var emailValue = emailField.value.trim();
    if (emailValue !== "" && !EMAIL_PATTERN.test(emailValue)) {
      showEmailError();
      emailField.focus();
      return;
    }
    clearEmailError();

    var id = generatePatientId();
    var record = buildPatientRecord(name);
    // The first eligible patient created becomes the one the guided demo
    // follows, whatever name was typed (Isabella Johnson is just the prefill).
    // Explicit false for everyone else, so a later "Isabella Johnson" is not
    // picked up by the legacy name fallback in PatientTab.isGuidedPersona.
    record.guidedPersona = window.PatientTab.isEligibleGuidedName(name) && !window.PatientTab.hasGuidedPersona();
    window.PatientTab.savePatientRecord(id, record);
    window.PatientTab.open(id, name, "patient-demographics.html");
    window.location.href = "patient-demographics.html";
  }

  function handleReset() {
    document.getElementById("field-name").value = "";
    document.getElementById("field-last-name").value = "";
    document.getElementById("field-mrn").value = "";
    document.getElementById("field-dob").value = "";
    document.getElementById("sex-value").textContent = "Select one";
    document.getElementById("sex-value").classList.add("is-placeholder");
    document.querySelectorAll("#sex-list li").forEach(function (o) {
      o.classList.toggle("active", o.getAttribute("data-value") === "Select one");
    });
    document.getElementById("field-phone").value = "";
    document.getElementById("field-email").value = "";
    document.getElementById("field-ssn").value = "";
    document.getElementById("field-provider").value = "";
    document.getElementById("field-address1").value = "";
    document.getElementById("field-address2").value = "";
    document.getElementById("field-city").value = "";
    document.getElementById("state-value").textContent = "Select";
    document.querySelectorAll("#state-list li").forEach(function (o) { o.classList.remove("active"); });
    document.getElementById("field-zip").value = "";
    clearNameError();
    clearLastNameError();
    clearDobError();
    clearEmailError();
    updateCreateBtnState();
  }
})();
