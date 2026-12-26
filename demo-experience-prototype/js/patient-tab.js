(function () {
  "use strict";

  var LINDA_ID = "linda-moreno";

  var PATIENTS_KEY = "cosmosemr:patients";
  var OPEN_TABS_KEY = "cosmosemr:openPatientTabs";
  var ACTIVE_TAB_KEY = "cosmosemr:activePatientTabId";
  var SIDEBAR_TAB_MAP_KEY = "cosmosemr:sidebarTabMap"; // JSON { patientId: tabKey }

  var PHONE_PREFIX = "(+1) ";
  var PHONE_SEGMENTS = [3, 3, 4];
  var PHONE_SEPARATORS = ["-", "-"];

  function parseSegmentState(value, segmentLengths, separators) {
    var segments = segmentLengths.map(function () { return ""; });
    var separatorPresent = separators.map(function () { return false; });
    var segIndex = 0;
    var i = 0;

    while (i < value.length && segIndex < segmentLengths.length) {
      var ch = value[i];

      if (/\d/.test(ch) && segments[segIndex].length < segmentLengths[segIndex]) {
        segments[segIndex] += ch;
        i++;
        continue;
      }

      if (segIndex < segmentLengths.length - 1 && ch === separators[segIndex]) {
        separatorPresent[segIndex] = true;
        segIndex++;
        i++;
        continue;
      }

      if (/\d/.test(ch) && segIndex < segmentLengths.length - 1) {
        segIndex++;
        continue;
      }

      i++;
    }

    return { segments: segments, separatorPresent: separatorPresent };
  }

  function renderSegmentState(segments, separatorPresent, separators) {
    var out = "";
    for (var i = 0; i < segments.length; i++) {
      out += segments[i];
      if (i < segments.length - 1 && separatorPresent[i]) {
        out += separators[i];
      }
    }
    return out;
  }

  function boundaryToSegment(segments, separatorPresent, pos) {
    var offset = 0;
    for (var i = 0; i < segments.length; i++) {
      var segLen = segments[i].length;
      if (pos <= offset + segLen) {
        return { segIndex: i, subIndex: pos - offset };
      }
      offset += segLen;
      if (i < segments.length - 1 && separatorPresent[i]) {
        if (pos === offset + 1) {
          return { segIndex: i + 1, subIndex: 0 };
        }
        offset += 1;
      }
    }
    return { segIndex: segments.length - 1, subIndex: segments[segments.length - 1].length };
  }

  function positionOfBoundary(segments, separatorPresent, segIndex, subIndex) {
    var offset = 0;
    for (var i = 0; i < segIndex; i++) {
      offset += segments[i].length;
      if (i < segments.length - 1 && separatorPresent[i]) {
        offset += 1;
      }
    }
    return offset + subIndex;
  }

  function insertDigitIntoSegments(segments, separatorPresent, segmentLengths, pos, digit) {
    var b = boundaryToSegment(segments, separatorPresent, pos);
    var segIndex = b.segIndex;
    var subIndex = b.subIndex;

    if (segments[segIndex].length >= segmentLengths[segIndex] && subIndex >= segmentLengths[segIndex] && segIndex + 1 < segments.length) {
      segIndex += 1;
      subIndex = 0;
    }

    var seg = segments[segIndex];
    var newSeg = seg.slice(0, subIndex) + digit + seg.slice(subIndex);
    if (newSeg.length > segmentLengths[segIndex]) {
      newSeg = newSeg.slice(0, segmentLengths[segIndex]);
    }
    segments[segIndex] = newSeg;
    var newSubIndex = subIndex + 1;

    if (newSubIndex >= segmentLengths[segIndex] && segIndex + 1 < segments.length) {
      separatorPresent[segIndex] = true;
      return positionOfBoundary(segments, separatorPresent, segIndex + 1, 0);
    }
    return positionOfBoundary(segments, separatorPresent, segIndex, newSubIndex);
  }

  function insertSeparatorIntoSegments(segments, separatorPresent, pos) {
    var b = boundaryToSegment(segments, separatorPresent, pos);
    var segIndex = b.segIndex;
    var subIndex = b.subIndex;

    if (segIndex >= segments.length - 1) return pos;
    if (segments[segIndex].length === 0) return pos;
    if (subIndex !== segments[segIndex].length) return pos;

    separatorPresent[segIndex] = true;
    return positionOfBoundary(segments, separatorPresent, segIndex + 1, 0);
  }

  function deleteBeforeInSegments(segments, separatorPresent, pos) {
    if (pos <= 0) return 0;
    var b = boundaryToSegment(segments, separatorPresent, pos);
    var segIndex = b.segIndex;
    var subIndex = b.subIndex;

    if (subIndex === 0) {
      var gapIndex = segIndex - 1;
      if (gapIndex < 0) return 0;
      if (separatorPresent[gapIndex]) {
        separatorPresent[gapIndex] = false;
        return positionOfBoundary(segments, separatorPresent, gapIndex, segments[gapIndex].length);
      }
      segments[gapIndex] = segments[gapIndex].slice(0, -1);
      return positionOfBoundary(segments, separatorPresent, gapIndex, segments[gapIndex].length);
    }

    var seg = segments[segIndex];
    segments[segIndex] = seg.slice(0, subIndex - 1) + seg.slice(subIndex);
    return positionOfBoundary(segments, separatorPresent, segIndex, subIndex - 1);
  }

  function deleteAfterInSegments(segments, separatorPresent, pos) {
    var b = boundaryToSegment(segments, separatorPresent, pos);
    var segIndex = b.segIndex;
    var subIndex = b.subIndex;

    if (subIndex >= segments[segIndex].length) {
      if (segIndex < separatorPresent.length && separatorPresent[segIndex]) {
        separatorPresent[segIndex] = false;
        return pos;
      }
      var nextIndex = segIndex + 1;
      if (nextIndex >= segments.length) return pos;
      segments[nextIndex] = segments[nextIndex].slice(1);
      return pos;
    }

    var seg = segments[segIndex];
    segments[segIndex] = seg.slice(0, subIndex) + seg.slice(subIndex + 1);
    return pos;
  }

  function attachSegmentedMask(field, segmentLengths, separators, prefix) {
    prefix = prefix || "";

    field.addEventListener("beforeinput", function (e) {
      var oldValue = field.value;
      var remainder = oldValue.indexOf(prefix) === 0 ? oldValue.slice(prefix.length) : oldValue;
      var prefixLen = oldValue.length - remainder.length;
      var start = Math.max(0, field.selectionStart - prefixLen);
      var end = Math.max(0, field.selectionEnd - prefixLen);
      var inputType = e.inputType || "";
      var st = parseSegmentState(remainder, segmentLengths, separators);
      var segments = st.segments;
      var separatorPresent = st.separatorPresent;
      var pos = start;

      e.preventDefault();

      if (inputType.indexOf("delete") === 0) {
        if (start !== end) {
          pos = end;
          while (pos > start) {
            pos = deleteBeforeInSegments(segments, separatorPresent, pos);
          }
        } else if (inputType === "deleteContentBackward") {
          pos = deleteBeforeInSegments(segments, separatorPresent, start);
        } else {
          pos = deleteAfterInSegments(segments, separatorPresent, start);
        }
      } else {
        var data = e.data || "";
        if (start !== end) {
          var tmpPos = end;
          while (tmpPos > start) {
            tmpPos = deleteBeforeInSegments(segments, separatorPresent, tmpPos);
          }
          pos = start;
        }
        for (var k = 0; k < data.length; k++) {
          var ch = data[k];
          if (/\d/.test(ch)) {
            pos = insertDigitIntoSegments(segments, separatorPresent, segmentLengths, pos, ch);
          } else if (separators.indexOf(ch) !== -1) {
            pos = insertSeparatorIntoSegments(segments, separatorPresent, pos);
          }
        }
      }

      var rendered = renderSegmentState(segments, separatorPresent, separators);
      var hasAnyDigits = segments.some(function (s) { return s.length > 0; });

      if (prefix && !hasAnyDigits) {
        field.value = "";
        field.setSelectionRange(0, 0);
      } else if (prefix) {
        field.value = prefix + rendered;
        field.setSelectionRange(prefix.length + pos, prefix.length + pos);
      } else {
        field.value = rendered;
        field.setSelectionRange(pos, pos);
      }
      field.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function getPatients() {
    try {
      var raw = localStorage.getItem(PATIENTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function savePatientRecord(id, record) {
    try {
      var patients = getPatients();
      patients[id] = record;
      localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
    } catch (e) {}
  }

  function getPatientRecord(id) {
    return getPatients()[id] || null;
  }

  function deletePatientRecord(id) {
    try {
      var patients = getPatients();
      delete patients[id];
      localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
    } catch (e) {}
    try {
      var biometrics = JSON.parse(localStorage.getItem("cosmosemr:biometricEnrolled") || "{}");
      if (biometrics[id]) {
        delete biometrics[id];
        localStorage.setItem("cosmosemr:biometricEnrolled", JSON.stringify(biometrics));
      }
    } catch (e) {}
    try {
      var appts = JSON.parse(localStorage.getItem("cosmosemr:appointments") || "{}");
      if (appts[id]) {
        delete appts[id];
        localStorage.setItem("cosmosemr:appointments", JSON.stringify(appts));
      }
    } catch (e) {}
  }

  function getOpenTabs() {
    try {
      var raw = localStorage.getItem(OPEN_TABS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function setOpenTabs(tabs) {
    try {
      localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(tabs));
    } catch (e) {}
  }

  function getActiveTabId() {
    try {
      return localStorage.getItem(ACTIVE_TAB_KEY);
    } catch (e) {
      return null;
    }
  }

  function setActiveTabId(id) {
    try {
      if (id) {
        localStorage.setItem(ACTIVE_TAB_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_TAB_KEY);
      }
    } catch (e) {}
  }

  function getSidebarTabMap() {
    try {
      var raw = localStorage.getItem(SIDEBAR_TAB_MAP_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  }

  function getActiveSidebarTab(patientId) {
    try {
      var map = getSidebarTabMap();
      var id = patientId || getCurrentPatientId();
      return map[id] || null;
    } catch (e) {
      return null;
    }
  }

  function setActiveSidebarTab(key, patientId) {
    try {
      var map = getSidebarTabMap();
      var id = patientId || getCurrentPatientId();
      map[id] = key;
      localStorage.setItem(SIDEBAR_TAB_MAP_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function sidebarTabKey(entry) {
    return entry.tab.id.replace("sidebar-tab-", "");
  }

  function initSidebarTabs(entries) {
    var savedKey = getActiveSidebarTab();
    var activeEntry = (savedKey && entries.filter(function (entry) {
      return sidebarTabKey(entry) === savedKey;
    })[0]) || entries.filter(function (entry) {
      return sidebarTabKey(entry) === "reports";
    })[0] || entries[0];

    function activate(target) {
      entries.forEach(function (entry) {
        var isActive = entry === target;
        entry.tab.classList.toggle("content-tab-active-soft", isActive);
        entry.panel.hidden = !isActive;
      });
      // Restoring scrollTop while the panel is still hidden (display: none)
      // is a no-op, so re-apply it now that the panel is actually visible.
      if (target.panel.id === "sidebar-panel-talk-track") {
        target.panel.scrollTop = getSavedTalkTrackScroll();
      }
      setActiveSidebarTab(sidebarTabKey(target));
    }

    entries.forEach(function (entry) {
      entry.tab.addEventListener("click", function () {
        activate(entry);
      });
    });

    activate(activeEntry);
  }

  function getCurrentPatientId() {
    return getActiveTabId() || LINDA_ID;
  }

  function getCurrentPatientName() {
    return getPatientDisplayName(getCurrentPatientId());
  }

  function getCurrentPatientHref() {
    return currentFileName();
  }

  function getActivePatientRecord() {
    return getPatientRecord(getCurrentPatientId());
  }

  function initials(name) {
    var parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "";
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  var FEMININE_FIRST_NAMES = [
    "linda", "mary", "patricia", "jennifer", "elizabeth", "susan", "jessica",
    "sarah", "karen", "nancy", "lisa", "margaret", "betty", "sandra", "ashley",
    "emily", "donna", "michelle", "carol", "amanda", "melissa", "deborah",
    "stephanie", "rebecca", "laura", "helen", "sharon", "cynthia", "kathleen",
    "amy", "angela", "shirley", "anna", "brenda", "pamela", "emma", "nicole",
    "samantha", "katherine", "christine", "olivia", "sophia", "ava", "isabella",
    "mia", "abigail", "jane"
  ];

  function looksFeminine(name) {
    var firstName = name.trim().split(/\s+/)[0];
    if (!firstName) return false;
    return FEMININE_FIRST_NAMES.indexOf(firstName.toLowerCase()) !== -1;
  }

  function getPatientPhotoSrc(patientId) {
    if (patientId === LINDA_ID) return "../assets/images/photo-linda-moreno.png";
    if (isIsabellaJohnson(patientId)) return "../assets/images/photo-isabella-johnson-enrolled.png";
    return "../workflows/assets/images/emma.png";
  }

  function formatLastNameFirst(name) {
    var parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return name;
    var last = parts[parts.length - 1];
    var first = parts.slice(0, parts.length - 1).join(" ");
    return last + ", " + first;
  }

  function applyPatientToSidebar(patient) {
    var ageLabel = patient.age === null || patient.age === undefined ? "Age unknown" : patient.age + "Y";

    document.querySelectorAll("[data-patient-name]").forEach(function (el) {
      el.textContent = patient.name;
    });
    document.querySelectorAll("[data-patient-meta]").forEach(function (el) {
      el.textContent = patient.sex + ", " + ageLabel + ", " + patient.dob;
    });
    document.querySelectorAll("[data-patient-mrn]").forEach(function (el) {
      el.textContent = "MRN: " + patient.mrn;
    });
    document.querySelectorAll("[data-patient-pcp]").forEach(function (el) {
      el.textContent = "PCP: " + patient.provider;
    });
    document.querySelectorAll("[data-patient-avatar]").forEach(function (el) {
      el.textContent = initials(patient.name);
    });
  }

  function retitleForPatient(name) {
    var parts = document.title.split(" · ");
    if (parts.length === 3) {
      document.title = parts[0] + " · " + name + " · " + parts[2];
    }
  }

  function renderActivePatientRecord() {
    var record = getActivePatientRecord();
    if (!record) return;
    applyPatientToSidebar(record);
    retitleForPatient(record.name);
  }

  function computeAgeYears(dobStr) {
    if (!dobStr) return null;
    var parts = dobStr.split("/");
    if (parts.length !== 3) return null;
    var dob = new Date(parseInt(parts[2], 10), parseInt(parts[0], 10) - 1, parseInt(parts[1], 10));
    if (isNaN(dob.getTime())) return null;
    var today = new Date();
    var age = today.getFullYear() - dob.getFullYear();
    var hadBirthday = today.getMonth() > dob.getMonth() ||
      (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
    if (!hadBirthday) age -= 1;
    return age;
  }

  function readSidebarSeed() {
    var nameEl = document.querySelector("[data-patient-name]");
    var metaEl = document.querySelector("[data-patient-meta]");
    var mrnEl = document.querySelector("[data-patient-mrn]");
    var pcpEl = document.querySelector("[data-patient-pcp]");

    var displayName = nameEl ? nameEl.textContent.trim() : "";
    var fullName = displayName;
    if (displayName.indexOf(",") !== -1) {
      var pieces = displayName.split(",");
      fullName = pieces[1].trim() + " " + pieces[0].trim();
    }

    var sex = "";
    var age = null;
    var dob = "";
    if (metaEl) {
      var meta = metaEl.textContent.split(",");
      if (meta.length >= 3) {
        sex = meta[0].trim();
        var ageMatch = meta[1].trim().match(/^(\d+)/);
        if (ageMatch) age = parseInt(ageMatch[1], 10);
        dob = meta[2].trim();
      }
    }

    var mrn = "";
    if (mrnEl) mrn = mrnEl.textContent.replace(/^MRN:\s*/, "").trim();

    var provider = "";
    if (pcpEl) provider = pcpEl.textContent.replace(/^PCP:\s*/, "").trim();

    return {
      name: fullName,
      sex: sex,
      age: age,
      dob: dob,
      mrn: mrn,
      provider: provider
    };
  }

  var LINDA_RECORD_SEED = {
    name: "Linda Moreno",
    mrn: "3872616",
    dob: "12/16/1974",
    sex: "Female",
    phone: "123-456-7891",
    email: "lmoreno@mail.com",
    address1: "456 Maple Avenue Apartment 5432 B2",
    address2: "",
    city: "Bristol",
    state: "MA",
    zip: "05544",
    county: "Bristol",
    provider: "Dr. John Watson"
  };

  var EMMA_ID = "emma-johnson";
  var EMMA_RECORD_SEED = {
    name: "Emma Sophia Johnson",
    mrn: "799123",
    dob: "03/02/2000",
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

  function ensureEmmaRecordSeeded() {
    var existing = getPatientRecord(EMMA_ID);
    if (existing) return existing;
    var record = Object.assign({}, EMMA_RECORD_SEED);
    record.age = computeAgeYears(record.dob);
    savePatientRecord(EMMA_ID, record);
    return record;
  }

  function readRecordSeed(patientId) {
    if (patientId === LINDA_ID) {
      var seed = Object.assign({}, LINDA_RECORD_SEED);
      seed.age = computeAgeYears(seed.dob);
      return seed;
    }
    return readSidebarSeed();
  }

  function normalizeName(name) {
    return (name || "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  /* Isabella Johnson by name: decides her photo/video/ID card. Every other
     created patient uses Emma's media. */
  function isIsabellaJohnson(patientId) {
    return normalizeName(getPatientDisplayName(patientId)) === "isabella johnson";
  }

  /* Names reserved for the other demo personas; they can't be the patient
     the guided enroll/verify arc follows. */
  var RESERVED_GUIDED_NAMES = ["linda moreno", "emma johnson", "emma sophia johnson"];

  // A first + last name the guided flow can follow (Isabella Johnson is the
  // prefilled default, but any other name works too).
  function isEligibleGuidedName(name) {
    var n = normalizeName(name);
    return n.split(" ").length >= 2 && RESERVED_GUIDED_NAMES.indexOf(n) === -1;
  }

  /* The patient the guided Talk Track's enroll/verify arc follows: the one
     add-patient.js flagged at creation (guidedPersona: true; every later
     patient gets false), or - only for records with no flag at all, saved
     before it existed - Isabella Johnson by name. Shared with
     guide/coach.js through window.PatientTab. */
  function isGuidedPersona(patientId) {
    var record = getPatientRecord(patientId);
    // add-patient.js records an explicit true/false at creation; only records
    // without the flag (saved before it existed) fall back to the name.
    if (record && typeof record.guidedPersona === "boolean") return record.guidedPersona;
    return isIsabellaJohnson(patientId);
  }

  function hasGuidedPersona() {
    var patients = getPatients() || {};
    return Object.keys(patients).some(isGuidedPersona);
  }

  function isGuidedTalkTrackPersona(patientId) { return isGuidedPersona(patientId); }

  function getPatientDisplayName(patientId) {
    var record = getPatientRecord(patientId);
    if (record && record.name) return record.name;
    if (patientId === LINDA_ID) return LINDA_RECORD_SEED.name;
    return patientId;
  }

  var IDENTITY_FIELDS = ["name", "sex", "dob"];
  var CONTACT_FIELDS = ["email", "phone", "address1", "address2", "city", "state", "zip", "county"];

  function updatePatientIdentity(patientId, changes) {
    if (!patientId || !changes) return;
    var record = getPatientRecord(patientId) || readRecordSeed(patientId);

    var identityChanged = false;
    var nameChanged = false;

    if (changes.name !== undefined) { record.name = changes.name; identityChanged = true; nameChanged = true; }
    if (changes.sex !== undefined) { record.sex = changes.sex; identityChanged = true; }
    if (changes.dob !== undefined) {
      record.dob = changes.dob;
      record.age = computeAgeYears(changes.dob);
      identityChanged = true;
    }

    CONTACT_FIELDS.forEach(function (key) {
      if (changes[key] !== undefined) record[key] = changes[key];
    });

    savePatientRecord(patientId, record);

    if (identityChanged) {
      applyPatientToSidebar(record);
      retitleForPatient(record.name);
    }

    if (nameChanged) {
      var tabs = getOpenTabs();
      var existing = tabs.filter(function (t) { return t.id === patientId; })[0];
      if (existing) {
        existing.name = record.name;
        setOpenTabs(tabs);
        renderPatientTab();
      }
    }
  }

  function syncPrimaryPhoneToRecord() {
    var list = document.querySelector(".phone-list");
    if (!list) return;
    var firstRow = list.querySelector(".phone-row");
    if (!firstRow) return;
    var valueEl = firstRow.querySelector(".phone-row-value");
    if (!valueEl) return;
    var patientId = getCurrentPatientId();
    if (!patientId) return;
    updatePatientIdentity(patientId, { phone: valueEl.textContent.trim() });
  }

  var APPOINTMENTS_KEY = "cosmosemr:appointments";
  var PENDING_BANNER_KEY = "cosmosemr:pendingAppointmentBanner";
  var PHONE_OVERRIDES_KEY = "cosmosemr:phoneOverrides";

  function getAllPhoneOverrides() {
    try {
      var raw = localStorage.getItem(PHONE_OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function getPhoneOverride(id, phoneKey) {
    var all = getAllPhoneOverrides();
    return (all[id] && all[id][phoneKey]) || null;
  }

  function setPhoneOverride(id, phoneKey, phone) {
    try {
      var all = getAllPhoneOverrides();
      if (!all[id]) all[id] = {};
      all[id][phoneKey] = phone;
      localStorage.setItem(PHONE_OVERRIDES_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  function getAllAppointments() {
    try {
      var raw = localStorage.getItem(APPOINTMENTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function getAppointments(id) {
    return getAllAppointments()[id] || [];
  }

  function addAppointment(id, appointment) {
    try {
      var all = getAllAppointments();
      var list = all[id] || [];
      list.push(appointment);
      all[id] = list;
      localStorage.setItem(APPOINTMENTS_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  var COMPLETED_APPT_KEY = "cosmosemr:completedAppointmentIds";

  function readCompletedAppointmentIds() {
    try {
      var raw = sessionStorage.getItem(COMPLETED_APPT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function isAppointmentCompleted(apptId) {
    if (!apptId) return false;
    return readCompletedAppointmentIds().indexOf(apptId) !== -1;
  }

  function markAppointmentCompleted(apptId) {
    if (!apptId) return;
    try {
      var ids = readCompletedAppointmentIds();
      if (ids.indexOf(apptId) === -1) {
        ids.push(apptId);
        sessionStorage.setItem(COMPLETED_APPT_KEY, JSON.stringify(ids));
      }
    } catch (e) {}
  }

  function unmarkAppointmentCompleted(apptId) {
    if (!apptId) return;
    try {
      var ids = readCompletedAppointmentIds();
      var next = ids.filter(function (id) { return id !== apptId; });
      sessionStorage.setItem(COMPLETED_APPT_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function deleteAppointment(apptId) {
    if (!apptId) return;
    try {
      var all = getAllAppointments();
      Object.keys(all).forEach(function (patientId) {
        all[patientId] = (all[patientId] || []).filter(function (appt) {
          return appt.id !== apptId;
        });
      });
      localStorage.setItem(APPOINTMENTS_KEY, JSON.stringify(all));
    } catch (e) {}
    unmarkAppointmentCompleted(apptId);
  }

  function rowKey(btn) {
    var row = btn.closest("tr");
    var apptId = row.getAttribute("data-appt-id");
    if (apptId) return "id:" + apptId;
    var cells = row.querySelectorAll("td");
    return (cells[0].textContent + "|" + cells[2].textContent).trim();
  }

  function setPendingBanner() {
    try {
      localStorage.setItem(PENDING_BANNER_KEY, "true");
    } catch (e) {}
  }

  function isPageReload() {
    try {
      var entries = performance.getEntriesByType("navigation");
      if (entries.length && entries[0].type) {
        return entries[0].type === "reload";
      }
    } catch (e) {}
    try {
      if (performance.navigation) {
        return performance.navigation.type === performance.navigation.TYPE_RELOAD;
      }
    } catch (e) {}
    return false;
  }

  var SESSION_ACTIVE_KEY = "cosmosemr:sessionActive";

  function resetAllState() {
    try {
      var keysToRemove = [];
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf("cosmosemr:") === 0) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(function (key) {
        localStorage.removeItem(key);
      });
    } catch (e) {}
  }

  function resetAllOnReload() {
    if (!isPageReload()) return;
    resetAllState();
    try {
      sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    } catch (e) {}
    if (currentFileName() !== "schedule.html") {
      window.location.replace("schedule.html");
    }
  }

  function resetOnFreshSession() {
    if (currentFileName() !== "schedule.html") return;
    try {
      if (sessionStorage.getItem(SESSION_ACTIVE_KEY) === "true") return;
      resetAllState();
      sessionStorage.setItem(SESSION_ACTIVE_KEY, "true");
    } catch (e) {}
  }

  function consumePendingAppointmentBanner() {
    try {
      var pending = localStorage.getItem(PENDING_BANNER_KEY) === "true";
      localStorage.removeItem(PENDING_BANNER_KEY);
      return pending;
    } catch (e) {
      return false;
    }
  }

  function formatAppointmentDateTime(date) {
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    var year = String(date.getFullYear());
    var hours = date.getHours();
    var minutes = String(date.getMinutes()).padStart(2, "0");
    var ampm = hours >= 12 ? "PM" : "AM";
    var displayHours = hours % 12;
    if (displayHours === 0) displayHours = 12;
    return month + "/" + day + "/" + year + " " + String(displayHours).padStart(2, "0") + ":" + minutes + " " + ampm;
  }

  function startNewAppointment() {
    var patientId = getCurrentPatientId();
    var uniqueSuffix = String(performance.now()).replace(".", "-");
    addAppointment(patientId, {
      id: "appt-" + uniqueSuffix,
      date: formatAppointmentDateTime(new Date()),
      type: "Consultation",
      description: "Upcoming"
    });
    setPendingBanner();
    window.location.href = "patient-schedule.html";
  }

  var BIOMETRIC_KEY = "cosmosemr:biometricEnrolled";

  function getAllBiometricEnrolled() {
    try {
      var raw = localStorage.getItem(BIOMETRIC_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function isBiometricEnrolled(id) {
    return !!getAllBiometricEnrolled()[id || getCurrentPatientId()];
  }

  function setBiometricEnrolled(enrolled, id) {
    try {
      var all = getAllBiometricEnrolled();
      var patientId = id || getCurrentPatientId();
      if (enrolled) {
        all[patientId] = true;
      } else {
        delete all[patientId];
      }
      localStorage.setItem(BIOMETRIC_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  function launchWorkflow(options) {
    var overlay = document.createElement("div");
    overlay.className = "identify-workflow-overlay";

    var frame = document.createElement("iframe");
    frame.className = "identify-workflow-frame";
    frame.src = options.src;
    if (options.title) frame.setAttribute("title", options.title);

    if (overlay) document.body.appendChild(overlay);
    document.body.appendChild(frame);
    document.body.classList.add("workflow-open");
    requestAnimationFrame(function () {
      overlay.classList.add("is-shown");
      frame.classList.add("is-shown");
    });

    function onMessage(event) {
      if (event.source !== frame.contentWindow) return;
      var data = event.data;
      if (!data || data.source !== "identify-workflow") return;
      if (data.reason !== "open-patient" && data.reason !== "close") return;

      window.removeEventListener("message", onMessage);
      setTimeout(function () {
        frame.remove();
        if (overlay) overlay.remove();
        document.body.classList.remove("workflow-open");
        if (typeof options.onClose === "function") options.onClose(data.reason === "open-patient");
      }, 350);
    }

    window.addEventListener("message", onMessage);
  }

  function buildEnrollUrl(patientId, mode) {
    var file = patientId === LINDA_ID ? "enroll.html" : "enroll-v2.html";
    var src = "../workflows/" + file + "?patient=" + encodeURIComponent(patientId);
    if (mode) src += "&mode=" + encodeURIComponent(mode);
    return src;
  }

  var ENROLL_TITLES = {
    "check-in": "Check in patient"
  };

  function launchEnrollWorkflow(onClose, options) {
    var mode = options && options.mode ? options.mode : "";
    launchWorkflow({
      src: buildEnrollUrl(getCurrentPatientId(), mode),
      title: ENROLL_TITLES[mode] || "Enroll patient biometric",
      onClose: onClose
    });
  }

  function launchVerifyWorkflow(onClose) {
    launchWorkflow({
      src: "../workflows/verify.html?patient=" + encodeURIComponent(getCurrentPatientId()),
      title: "Verify patient",
      onClose: onClose
    });
  }

  function currentFileName() {
    var path = window.location.pathname;
    return path.substring(path.lastIndexOf("/") + 1) || "schedule.html";
  }

  var PATIENT_PAGES = [
    "patient-demographics.html",
    "patient-schedule.html",
    "patient-chart-review.html",
    "patient-created.html"
  ];

  function isPatientPage(fileName) {
    return PATIENT_PAGES.indexOf(fileName) !== -1;
  }

  var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function renderSidebarUpdated() {
    var els = document.querySelectorAll(".chart-sidebar-updated");
    if (!els.length) return;

    var today = new Date();
    var text = "Current as of " + WEEKDAYS[today.getDay()] + ", " + MONTHS[today.getMonth()] +
      " " + today.getDate() + ", " + today.getFullYear() + " 10:00am";

    els.forEach(function (el) {
      el.textContent = text;
    });
  }

  function closeTab(id) {
    var remaining = getOpenTabs().filter(function (t) { return t.id !== id; });
    setOpenTabs(remaining);

    var wasActive = getActiveTabId() === id;
    var fallback = remaining[remaining.length - 1];
    if (wasActive) {
      setActiveTabId(fallback ? fallback.id : null);
    }

    renderPatientTab();

    if (wasActive && isPatientPage(currentFileName())) {
      window.location.href = fallback ? fallback.href : "schedule.html";
    }
  }

  var ICHART_URL = "https://ichart.patientsecure.cloud";

  function renderIchartButton(tabs) {
    var btn = document.getElementById("go-to-ichart-btn");
    if (!btn) return;
    btn.hidden = (tabs || getOpenTabs()).length === 0;
  }

  var MAX_PATIENT_TABS = 5;
  var TAB_LIMIT_TOOLTIP = "Max of 5 patient tabs open";

  function renderTabLimitState(tabs) {
    var count = (tabs || getOpenTabs()).length;
    var atLimit = count >= MAX_PATIENT_TABS;
    var ids = ["tab-add-patient", "tab-identify"];
    ids.forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.disabled = atLimit;
      var tooltip = btn.querySelector(".tooltip");
      if (tooltip) {
        tooltip.textContent = atLimit ? TAB_LIMIT_TOOLTIP : (btn.getAttribute("aria-label") || tooltip.textContent);
      }
    });
  }

  function syncChartSidebarHeight() {
    var chartSidebar = document.querySelector(".chart-sidebar");
    if (!chartSidebar) return;

    var chartMiddle = document.querySelector(".chart-middle");
    if (chartMiddle) {
      chartSidebar.style.height = chartMiddle.getBoundingClientRect().height + "px";
      return;
    }

    var sidebarLeft = document.querySelector(".sidebar");
    var mainFrame = document.querySelector(".main-frame");
    if (!sidebarLeft && !mainFrame) return;

    // Momentarily collapsing chart-sidebar to 0 (below) clamps any scrolled
    // descendant back to scrollTop 0. Preserve and restore it around the
    // collapse so this measurement trick never clobbers the user's scroll
    // position in the talk track panel.
    var talkTrackPanel = document.getElementById("sidebar-panel-talk-track");
    var preservedScrollTop = talkTrackPanel ? talkTrackPanel.scrollTop : 0;

    // The talk track panel's own content is much taller than the rest of the
    // row, so it dominates the flex stretch and drags every sibling up to
    // match it. Zero it out first so the other columns settle at their true
    // (container-stretched) height, then pin the sidebar to that height.
    chartSidebar.style.height = "0px";
    var targetHeight = Math.max(
      sidebarLeft ? sidebarLeft.getBoundingClientRect().height : 0,
      mainFrame ? mainFrame.getBoundingClientRect().height : 0
    );
    chartSidebar.style.height = targetHeight + "px";

    if (talkTrackPanel) talkTrackPanel.scrollTop = preservedScrollTop;
  }

  function initChartSidebarHeightSync() {
    if (!document.querySelector(".chart-sidebar")) return;
    syncChartSidebarHeight();
    window.addEventListener("resize", syncChartSidebarHeight);
  }

  var TALK_TRACK_SCROLL_KEY = "cosmosemr:talkTrackScrollTop";

  function getSavedTalkTrackScroll() {
    try {
      var raw = localStorage.getItem(TALK_TRACK_SCROLL_KEY);
      return raw ? parseInt(raw, 10) || 0 : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveTalkTrackScroll(value) {
    try {
      localStorage.setItem(TALK_TRACK_SCROLL_KEY, String(value));
    } catch (e) {}
  }

  function initTalkTrackScrollFade() {
    var panel = document.getElementById("sidebar-panel-talk-track");
    var fade = document.getElementById("talk-track-fade-top");
    if (!panel || !fade) return;

    panel.scrollTop = getSavedTalkTrackScroll();

    var saveScheduled = false;
    function update() {
      fade.classList.toggle("is-visible", panel.scrollTop > 0);
      if (!saveScheduled) {
        saveScheduled = true;
        requestAnimationFrame(function () {
          saveScheduled = false;
          saveTalkTrackScroll(panel.scrollTop);
        });
      }
    }
    panel.addEventListener("scroll", update);
    update();
  }

  function initIchartButton() {
    var btn = document.getElementById("go-to-ichart-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      window.open(ICHART_URL, "_blank", "noopener");
    });
    renderIchartButton();
  }

  function renderPatientTab() {
    var tabs = getOpenTabs();
    renderIchartButton(tabs);
    renderTabLimitState(tabs);

    var tabsRight = document.getElementById("tabs-right");
    if (!tabsRight) return;

    tabsRight.innerHTML = "";

    if (!tabs.length) return;

    var isOnPatientPage = isPatientPage(currentFileName());
    var activeId = getActiveTabId();

    tabs.forEach(function (patientTab) {
      var isActiveTab = isOnPatientPage && patientTab.id === activeId;

      var tab = document.createElement("button");
      tab.type = "button";
      tab.className = isActiveTab ? "tab tab-patient" : "tab tab-patient tab-patient-inactive";

      var icon = document.createElement("img");
      icon.src = "../assets/icons/icon-patient-tab.svg";
      icon.alt = "";
      tab.appendChild(icon);

      var label = document.createElement("span");
      var displayName = formatLastNameFirst(patientTab.name || "");
      label.textContent = displayName;
      label.title = formatLastNameFirst(patientTab.name || "");
      tab.appendChild(label);

      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "tab-close";
      closeBtn.setAttribute("aria-label", "Close " + patientTab.name);
      var closeIcon = document.createElement("img");
      closeIcon.src = "../assets/icons/icon-close.svg";
      closeIcon.alt = "";
      closeBtn.appendChild(closeIcon);
      tab.appendChild(closeBtn);

      closeBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeTab(patientTab.id);
      });

      tab.addEventListener("click", function () {
        if (!isActiveTab) {
          setActiveTabId(patientTab.id);
          window.location.href = patientTab.href;
        }
      });

      tabsRight.appendChild(tab);
    });
  }

  function renderBiometricPhotos() {
    var enrollBtn = document.getElementById("enroll-biometric-btn");

    if (!isBiometricEnrolled()) return;

    if (enrollBtn) {
      enrollBtn.classList.add("no-transition");
      enrollBtn.disabled = true;
      var enrollIcon = enrollBtn.querySelector("img");
      if (enrollIcon) enrollIcon.src = "../assets/icons/icon-update-photo-disabled.svg";
      requestAnimationFrame(function () {
        enrollBtn.classList.remove("no-transition");
      });
    }

    var patientId = getCurrentPatientId();
    var name = getPatientDisplayName(patientId);
    var src = getPatientPhotoSrc(patientId);

    document.querySelectorAll("[data-patient-photo]").forEach(function (img) {
      img.src = src;
      img.alt = name;
      img.classList.add("profile-photo-real");
      img.classList.remove("profile-photo-initials");
    });

    document.querySelectorAll("[data-patient-avatar]").forEach(function (avatar) {
      var photo = document.createElement("img");
      photo.className = "profile-photo profile-photo-real";
      photo.src = src;
      photo.alt = name;
      avatar.replaceWith(photo);
    });
  }

  var SCHEDULE_STATIC_APPOINTMENT_COUNT = 6;
  var CHECKED_IN_KEY = "cosmosemr:patientScheduleCheckedIn";
  var NEXT_APPT_PENDING_KEY = "cosmosemr:nextAppointmentPending";

  function readCheckedInAll() {
    try {
      var raw = sessionStorage.getItem(CHECKED_IN_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      if (Array.isArray(parsed)) return {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function getCheckedInCount(patientId) {
    var all = readCheckedInAll();
    var list = all[patientId] || [];
    return list.length;
  }

  function getRemainingAppointments(patientId) {
    var total = SCHEDULE_STATIC_APPOINTMENT_COUNT + getAppointments(patientId).length;
    return Math.max(0, total - getCheckedInCount(patientId));
  }

  function renderNextAppointmentButton() {
    var btn = document.getElementById("next-appointment-btn");
    if (!btn) return;

    var patientId = getCurrentPatientId();
    btn.hidden = !patientId;
    if (!patientId) return;

    // Always enabled: clicking it handles the no-photo case itself (same as
    // the schedule table's Check in button) instead of being disabled.
    btn.disabled = false;
    var icon = btn.querySelector("img");
    if (icon) icon.src = "../assets/icons/icon-check-next-visit.svg";
  }

  function initNextAppointmentButton() {
    var btn = document.getElementById("next-appointment-btn");
    if (!btn) return;

    renderNextAppointmentButton();

    // Returns true if the appointment was completed in place (no navigation
    // triggered), false if it navigated to patient-schedule.html to do so.
    function completeNextAppointment() {
      var fileName = currentFileName();
      if (fileName === "patient-schedule.html" && typeof window.completeNextScheduleAppointment === "function") {
        window.completeNextScheduleAppointment();
        renderNextAppointmentButton();
        return true;
      }
      sessionStorage.setItem(NEXT_APPT_PENDING_KEY, getCurrentPatientId());
      window.location.href = "patient-schedule.html";
      return false;
    }

    btn.addEventListener("click", function () {
      // Same as the schedule table's Check in button: no photo on file yet
      // means enroll first, then carry on as if the check-in had happened.
      if (!isBiometricEnrolled()) {
        launchEnrollWorkflow(function (completed) {
          if (!completed) return;
          setBiometricEnrolled(true);
          if (completeNextAppointment()) {
            window.location.href = "patient-demographics.html";
          }
        }, { mode: "check-in" });
        return;
      }

      try {
        // Raw sessionStorage write, not markOrderReached()'s own
        // "only if higher" guard - without this check, clicking this
        // button again after the whole talk track (including the step-13
        // closer) has already finished would lower the watermark back to
        // 7 and re-activate that step in the Talk Track panel.
        var _gdWatermark7 = parseInt(sessionStorage.getItem('guided:progress'), 10);
        var _gdAlreadyPast7 = !isNaN(_gdWatermark7) && _gdWatermark7 >= 7;
        var _gdOff7 = sessionStorage.getItem('guided:off') === '1';
        if (!_gdAlreadyPast7 && isGuidedTalkTrackPersona(getCurrentPatientId())) {
          if (!_gdOff7) {
            sessionStorage.setItem('guided:progress', '7');
          } else {
            var _gdResume7 = sessionStorage.getItem('guided:resume');
            var _gdBk7 = _gdResume7 ? JSON.parse(_gdResume7) : null;
            if (_gdBk7 && _gdBk7.patientId === getCurrentPatientId()) {
              sessionStorage.setItem('guided:progress', '7');
            }
          }
        }
      } catch (_) {}
      launchVerifyWorkflow(function (verified) {
        if (!verified) return;
        completeNextAppointment();
      });
    });
  }

  var BANNER_ICONS = {
    success: { icon: "../assets/icons/icon-banner-success.svg", close: "../assets/icons/icon-banner-close-info.svg" },
    warning: { icon: "../assets/icons/icon-banner-warning.svg", close: "../assets/icons/icon-banner-close-warning.svg" }
  };

  function bannerIconVariant(options) {
    if (options.iconVariant && BANNER_ICONS[options.iconVariant]) return options.iconVariant;
    var src = options.iconSrc || "";
    if (src.indexOf("warning") !== -1) return "warning";
    if (src.indexOf("success") !== -1) return "success";
    return "success";
  }

  function showBanner(options) {
    var overlay = options.noOverlay ? null : document.createElement("div");
    if (overlay) overlay.className = "appointment-banner-overlay";

    var banner = document.createElement("div");
    banner.className = "appointment-banner";
    if (options.modifierClass) {
      banner.classList.add(options.modifierClass);
    }

    var variant = bannerIconVariant(options);
    var iconSet = BANNER_ICONS[variant];

    var icon = document.createElement("img");
    icon.className = "appointment-banner-icon";
    icon.src = iconSet.icon;
    icon.alt = "";
    banner.appendChild(icon);

    var text = document.createElement("div");
    text.className = "appointment-banner-text";

    var title = document.createElement("p");
    title.className = "appointment-banner-title";
    title.textContent = options.title;
    text.appendChild(title);

    var subtitle = document.createElement("p");
    subtitle.className = "appointment-banner-subtitle";
    subtitle.textContent = options.subtitle;
    text.appendChild(subtitle);

    banner.appendChild(text);

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "appointment-banner-close";
    closeBtn.setAttribute("aria-label", "Close");
    var closeIcon = document.createElement("img");
    closeIcon.className = "appointment-banner-close-icon";
    closeIcon.src = iconSet.close;
    closeIcon.alt = "";
    closeBtn.appendChild(closeIcon);
    banner.appendChild(closeBtn);

    if (overlay) document.body.appendChild(overlay);
    document.body.appendChild(banner);

    requestAnimationFrame(function () {
      if (overlay) overlay.classList.add("appointment-banner-show");
      banner.classList.add("appointment-banner-show");
    });

    var dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      document.removeEventListener("mousedown", onOutsideClick, true);
      banner.classList.remove("appointment-banner-show");
      if (overlay) overlay.classList.remove("appointment-banner-show");
      setTimeout(function () {
        banner.remove();
        if (overlay) overlay.remove();
      }, 300);
    }

    function onOutsideClick(event) {
      if (!banner.contains(event.target)) {
        dismiss();
      }
    }

    closeBtn.addEventListener("click", dismiss);
    setTimeout(function () {
      document.addEventListener("mousedown", onOutsideClick, true);
    }, 0);
    setTimeout(dismiss, 3000);
  }

  function showConfirmModal(options) {
    var overlay = document.createElement("div");
    overlay.className = "appointment-banner-overlay";

    var modal = document.createElement("div");
    modal.className = "confirm-modal";

    var titleBlock = document.createElement("div");
    titleBlock.className = "confirm-modal-title";

    var title = document.createElement("h2");
    title.textContent = options.title;
    titleBlock.appendChild(title);

    var message = document.createElement("p");
    message.textContent = options.message;
    titleBlock.appendChild(message);

    modal.appendChild(titleBlock);

    var actions = document.createElement("div");
    actions.className = "confirm-modal-actions";

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn-tertiary";
    var cancelIcon = document.createElement("img");
    cancelIcon.src = "../assets/icons/icon-modal-cancel.svg";
    cancelIcon.alt = "";
    var cancelLabel = document.createElement("span");
    cancelLabel.textContent = options.cancelLabel || "Cancel";
    cancelBtn.appendChild(cancelIcon);
    cancelBtn.appendChild(cancelLabel);
    actions.appendChild(cancelBtn);

    var confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.className = "btn-identify";
    var confirmIcon = document.createElement("img");
    confirmIcon.src = "../assets/icons/icon-delete-patient-white.svg";
    confirmIcon.alt = "";
    var confirmLabel = document.createElement("span");
    confirmLabel.textContent = options.confirmLabel || "Delete";
    confirmBtn.appendChild(confirmIcon);
    confirmBtn.appendChild(confirmLabel);
    actions.appendChild(confirmBtn);

    modal.appendChild(actions);

    document.body.appendChild(overlay);
    document.body.appendChild(modal);

    requestAnimationFrame(function () {
      overlay.classList.add("appointment-banner-show");
      modal.classList.add("appointment-banner-show");
    });

    function close() {
      overlay.classList.remove("appointment-banner-show");
      modal.classList.remove("appointment-banner-show");
      setTimeout(function () {
        overlay.remove();
        modal.remove();
      }, 300);
    }

    cancelBtn.addEventListener("click", function () {
      close();
      if (options.onCancel) options.onCancel();
    });

    confirmBtn.addEventListener("click", function () {
      close();
      if (options.onConfirm) options.onConfirm();
    });
  }

  function deleteCurrentPatient() {
    var id = getCurrentPatientId();
    deletePatientRecord(id);

    var remaining = getOpenTabs().filter(function (t) { return t.id !== id; });
    setOpenTabs(remaining);
    setActiveTabId(null);
    renderPatientTab();

    window.location.href = "schedule.html";
  }

  function renderAppointmentBanner() {
    if (!consumePendingAppointmentBanner()) return;

    showBanner({
      iconVariant: "success",
      title: "Appointment successfully created",
      subtitle: "You can check the patient's appointment in the schedule tab",
      noOverlay: true
    });
  }

  function refreshPhoneRowPrimary(list) {
    var rows = list.querySelectorAll(".phone-row");
    rows.forEach(function (row, index) {
      var existing = row.querySelector(".phone-row-primary");
      var deleteBtn = row.querySelector(".phone-row-delete");
      if (index === 0) {
        if (!existing) {
          var icon = document.createElement("img");
          icon.className = "phone-row-primary";
          icon.src = "../assets/icons/icon-phone-primary.svg";
          icon.alt = "Primary";
          row.insertBefore(icon, row.firstChild);
        }
        if (deleteBtn) {
          deleteBtn.disabled = true;
        }
      } else {
        if (existing) existing.remove();
        if (deleteBtn) {
          deleteBtn.disabled = false;
        }
      }
    });
  }

  function refreshPhoneRowMoveButtons(list) {
    var rows = list.querySelectorAll(".phone-row");
    rows.forEach(function (row, index) {
      var upBtn = row.querySelector(".phone-row-move-up");
      var downBtn = row.querySelector(".phone-row-move-down");
      if (upBtn) upBtn.disabled = index === 0;
      if (downBtn) downBtn.disabled = index === rows.length - 1;
    });
  }

  function initPhoneRowReorder() {
    var list = document.querySelector(".phone-list");
    if (!list) return;

    refreshPhoneRowPrimary(list);
    refreshPhoneRowMoveButtons(list);

    list.addEventListener("click", function (e) {
      var upBtn = e.target.closest(".phone-row-move-up");
      var downBtn = e.target.closest(".phone-row-move-down");
      if (!upBtn && !downBtn) return;

      var row = e.target.closest(".phone-row");
      if (!row) return;

      if (upBtn && !upBtn.disabled) {
        var prev = row.previousElementSibling;
        if (prev) list.insertBefore(row, prev);
      } else if (downBtn && !downBtn.disabled) {
        var next = row.nextElementSibling;
        if (next) list.insertBefore(next, row);
      }

      refreshPhoneRowPrimary(list);
      refreshPhoneRowMoveButtons(list);
      syncPrimaryPhoneToRecord();
    });
  }

  function applyPhoneOverrides(list) {
    var patientId = getCurrentPatientId();
    if (!patientId) return;
    var rows = list.querySelectorAll(".phone-row[data-phone-key]");
    rows.forEach(function (row) {
      var key = row.getAttribute("data-phone-key");
      var override = getPhoneOverride(patientId, key);
      if (!override) return;
      if (override.deleted) {
        row.remove();
        return;
      }
      var label = row.querySelector(".phone-row-label");
      var value = row.querySelector(".phone-row-value");
      if (label && override.name) label.textContent = override.name;
      if (value && override.value) value.textContent = override.value;
    });
  }

  function deletePhoneRow(row, list) {
    var patientId = getCurrentPatientId();
    var phoneKey = row.getAttribute("data-phone-key");

    if (phoneKey && patientId) {
      setPhoneOverride(patientId, phoneKey, { deleted: true });
    }
    row.remove();
    refreshPhoneRowPrimary(list);
    refreshPhoneRowMoveButtons(list);
    syncPrimaryPhoneToRecord();
  }

  function injectPhoneRowDeleteIcon(row) {
    if (row.classList.contains("phone-row-editing")) return;
    if (row.querySelector(".phone-row-delete")) return;
    var deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "phone-row-delete";
    deleteBtn.setAttribute("aria-label", "Delete");
    var deleteIcon = document.createElement("img");
    deleteIcon.src = "../assets/icons/icon-phone-delete.svg";
    deleteIcon.alt = "";
    deleteBtn.appendChild(deleteIcon);
    row.appendChild(deleteBtn);
  }

  function initPhoneRowDelete() {
    var list = document.querySelector(".phone-list");
    if (!list) return;

    applyPhoneOverrides(list);

    var rows = list.querySelectorAll(".phone-row");
    rows.forEach(function (row) {
      injectPhoneRowDeleteIcon(row);
    });
    refreshPhoneRowPrimary(list);

    list.addEventListener("click", function (e) {
      var deleteBtn = e.target.closest(".phone-row-delete");
      if (!deleteBtn || deleteBtn.disabled) return;
      var row = e.target.closest(".phone-row");
      if (!row) return;
      deletePhoneRow(row, list);
    });
  }

  resetAllOnReload();
  resetOnFreshSession();

  function initLogout() {
    var logoutBtn = document.getElementById("logout-btn");
    if (!logoutBtn) return;
    logoutBtn.addEventListener("click", function () {
      window.location.href = "../index.html";
    });
  }

  function bindNav(id, href) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("click", function () {
      window.location.href = href;
    });
  }

  var HEADER_NAV_MAP = {
    "tab-schedule": "schedule.html",
    "tab-add-patient": "add-patient.html",
    "tab-identify": "identify.html",
    "tab-chart-review-inner": "patient-chart-review.html",
    "tab-demographics-inner": "patient-demographics.html",
    "tab-patient-schedule-inner": "patient-schedule.html"
  };

  function initHeaderNav() {
    Object.keys(HEADER_NAV_MAP).forEach(function (id) {
      bindNav(id, HEADER_NAV_MAP[id]);
    });
  }

  function bindEnrollBiometric(returnHref) {
    var enrollBtn = document.getElementById("enroll-biometric-btn");
    if (!enrollBtn) return;
    enrollBtn.addEventListener("click", function () {
      if (getCurrentPatientId() !== LINDA_ID) {
        try {
          // Same raw-write hazard as the step-7 write above: guard against
          // lowering an already-higher watermark back to 5.
          var _gdWatermark5 = parseInt(sessionStorage.getItem('guided:progress'), 10);
          var _gdAlreadyPast5 = !isNaN(_gdWatermark5) && _gdWatermark5 >= 5;
          var _gdOff5 = sessionStorage.getItem('guided:off') === '1';
          if (!_gdAlreadyPast5 && isGuidedTalkTrackPersona(getCurrentPatientId())) {
            if (!_gdOff5) {
              sessionStorage.setItem('guided:progress', '5');
            } else {
              var _gdResume5 = sessionStorage.getItem('guided:resume');
              var _gdBk5 = _gdResume5 ? JSON.parse(_gdResume5) : null;
              if (!_gdBk5 || !_gdBk5.patientId || _gdBk5.patientId === getCurrentPatientId()) {
                sessionStorage.setItem('guided:progress', '5');
              }
            }
          }
        } catch (_) {}
        launchEnrollWorkflow(function (completed) {
          if (completed) {
            setBiometricEnrolled(true);
            window.location.href = returnHref;
          }
        });
        return;
      }
      setBiometricEnrolled(true);
      window.location.href = returnHref;
    });
  }

  function bindNewAppointment() {
    var newAppointmentBtn = document.getElementById("new-appointment-btn");
    if (!newAppointmentBtn) return;
    newAppointmentBtn.addEventListener("click", startNewAppointment);
  }

  function bindDeletePatient() {
    var deletePatientBtn = document.getElementById("delete-patient-btn");
    if (!deletePatientBtn) return;
    deletePatientBtn.addEventListener("click", function () {
      showConfirmModal({
        title: "Delete patient record?",
        message: "This action cannot be undone. Are you sure you want to permanently delete this patient record?",
        confirmLabel: "Delete",
        cancelLabel: "Cancel",
        onConfirm: deleteCurrentPatient
      });
    });
  }

  function initSidebarTabsById() {
    var tabIds = [
      ["sidebar-tab-reports", "sidebar-panel-reports"],
      ["sidebar-tab-visit-reports", "sidebar-panel-visit-reports"],
      ["sidebar-tab-talk-track", "sidebar-panel-talk-track"],
      ["sidebar-tab-identity", "sidebar-panel-identity"]
    ];
    var entries = tabIds
      .map(function (pair) {
        var tab = document.getElementById(pair[0]);
        var panel = document.getElementById(pair[1]);
        return tab && panel ? { tab: tab, panel: panel } : null;
      })
      .filter(Boolean);
    if (entries.length) initSidebarTabs(entries);
  }

  function initPatientPage(options) {
    options = options || {};
    var href = options.href || currentFileName();
    var returnHref = options.returnHref || href;

    open(getCurrentPatientId(), getCurrentPatientName(), href);

    initHeaderNav();
    bindEnrollBiometric(returnHref);
    bindNewAppointment();
    bindDeletePatient();
    initSidebarTabsById();
  }

  function open(id, name, href) {
    var tabs = getOpenTabs();
    var existing = tabs.filter(function (t) { return t.id === id; })[0];
    if (existing) {
      existing.name = name;
      existing.href = href;
    } else {
      if (tabs.length >= MAX_PATIENT_TABS) return;
      tabs.push({ id: id, name: name, href: href });
    }
    setOpenTabs(tabs);
    setActiveTabId(id);
    renderPatientTab();
  }

  document.addEventListener("DOMContentLoaded", initLogout);
  document.addEventListener("DOMContentLoaded", initIchartButton);
  document.addEventListener("DOMContentLoaded", initChartSidebarHeightSync);
  document.addEventListener("DOMContentLoaded", initTalkTrackScrollFade);
  document.addEventListener("DOMContentLoaded", renderPatientTab);
  document.addEventListener("DOMContentLoaded", renderSidebarUpdated);
  document.addEventListener("DOMContentLoaded", renderActivePatientRecord);
  document.addEventListener("DOMContentLoaded", renderBiometricPhotos);
  document.addEventListener("DOMContentLoaded", initNextAppointmentButton);
  document.addEventListener("DOMContentLoaded", renderAppointmentBanner);
  document.addEventListener("DOMContentLoaded", initPhoneRowReorder);
  document.addEventListener("DOMContentLoaded", initPhoneRowDelete);

  window.PatientTab = {
    open: open,
    close: closeTab,
    initPatientPage: initPatientPage,
    initHeaderNav: initHeaderNav,
    initSidebarTabsById: initSidebarTabsById,
    bindNewAppointment: bindNewAppointment,
    bindEnrollBiometric: bindEnrollBiometric,
    bindDeletePatient: bindDeletePatient,
    hasOpenTab: function (id) {
      return getOpenTabs().some(function (t) { return t.id === id; });
    },
    savePatientRecord: savePatientRecord,
    getPatientRecord: getPatientRecord,
    EMMA_ID: EMMA_ID,
    EMMA_RECORD_SEED: EMMA_RECORD_SEED,
    ensureEmmaRecordSeeded: ensureEmmaRecordSeeded,
    getAllPatients: getPatients,
    isGuidedPersona: isGuidedPersona,
    hasGuidedPersona: hasGuidedPersona,
    isEligibleGuidedName: isEligibleGuidedName,
    getCurrentPatientId: getCurrentPatientId,
    getActiveTabId: getActiveTabId,
    getCurrentPatientName: getCurrentPatientName,
    getCurrentPatientHref: getCurrentPatientHref,
    isBiometricEnrolled: isBiometricEnrolled,
    setBiometricEnrolled: setBiometricEnrolled,
    launchEnrollWorkflow: launchEnrollWorkflow,
    launchVerifyWorkflow: launchVerifyWorkflow,
    renderNextAppointmentButton: renderNextAppointmentButton,
    getNextAppointmentPendingKey: function () { return NEXT_APPT_PENDING_KEY; },
    updatePatientIdentity: updatePatientIdentity,
    getPatientPhotoSrc: getPatientPhotoSrc,
    getAppointments: getAppointments,
    startNewAppointment: startNewAppointment,
    getAllAppointments: getAllAppointments,
    isAppointmentCompleted: isAppointmentCompleted,
    markAppointmentCompleted: markAppointmentCompleted,
    unmarkAppointmentCompleted: unmarkAppointmentCompleted,
    deleteAppointment: deleteAppointment,
    showBanner: showBanner,
    showConfirmModal: showConfirmModal,
    deleteCurrentPatient: deleteCurrentPatient,
    initSidebarTabs: initSidebarTabs,
    attachSegmentedMask: attachSegmentedMask,
    launchWorkflow: launchWorkflow,
    rowKey: rowKey,
    readCheckedInAll: readCheckedInAll,
    initials: initials,
    formatLastNameFirst: formatLastNameFirst,
    getPatientDisplayName: getPatientDisplayName,
    PHONE_PREFIX: PHONE_PREFIX,
    PHONE_SEGMENTS: PHONE_SEGMENTS,
    PHONE_SEPARATORS: PHONE_SEPARATORS,
    LINDA_ID: LINDA_ID,
    syncChartSidebarHeight: syncChartSidebarHeight,
    setActiveSidebarTab: setActiveSidebarTab
  };
})();
