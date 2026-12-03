(function () {
  "use strict";

  var STORAGE_KEY = "cosmosemr:scheduleCheckedIn";

  document.addEventListener("DOMContentLoaded", function () {
    var addPatientTab = document.getElementById("tab-add-patient");
    var identifyTab = document.getElementById("tab-identify");
    var tbody = document.getElementById("schedule-body");

    // Clear state on a hard reload; keep it across in-app navigations.
    var navEntry = performance.getEntriesByType("navigation")[0];
    if (navEntry && navEntry.type === "reload") {
      sessionStorage.removeItem(STORAGE_KEY);
    }

    renderNewAppointments(tbody);
    restoreCheckedInRows(tbody);

    addPatientTab.addEventListener("click", function () {
      window.location.href = "add-patient.html";
    });
    identifyTab.addEventListener("click", function () {
      window.location.href = "identify.html";
    });

    tbody.addEventListener("click", function (event) {
      var btn = event.target.closest(".btn-check-in");
      if (!btn || !tbody.contains(btn)) return;
      var cell = btn.parentElement;
      var key = rowKey(btn);
      var row = btn.closest("tr");
      var patientId = row ? row.getAttribute("data-patient-id") : null;
      var apptId = row ? row.getAttribute("data-appt-id") : null;
      var frameSrc = "../workflows/verify.html";
      if (patientId) {
        frameSrc += "?patient=" + encodeURIComponent(patientId);
      }
      window.PatientTab.launchWorkflow({
        src: frameSrc,
        title: "Verify patient",
        onClose: function (opened) {
          if (opened) {
            var set = readCheckedInSet();
            set.add(key);
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
            if (apptId && window.PatientTab && typeof window.PatientTab.markAppointmentCompleted === "function") {
              window.PatientTab.markAppointmentCompleted(apptId);
            }
            cell.innerHTML = '<span class="status-label status-completed">Completed</span>';
          }
        }
      });
    });
  });

  function renderNewAppointments(tbody) {
    if (!window.PatientTab || typeof window.PatientTab.getAllAppointments !== "function") return;
    var all = window.PatientTab.getAllAppointments();
    var patientIds = Object.keys(all);
    if (!patientIds.length) return;

    var added = 0;
    patientIds.forEach(function (patientId) {
      var appointments = all[patientId] || [];
      if (!appointments.length) return;
      var patientName = getPatientName(patientId);
      appointments.forEach(function (appointment) {
        tbody.appendChild(buildRow(appointment, patientName, patientId));
        added++;
      });
    });

    if (added > 0) updateRecordCount(added);
  }

  function buildRow(appointment, patientName, patientId) {
    var row = document.createElement("tr");
    if (appointment.id) row.setAttribute("data-appt-id", appointment.id);
    if (patientId) row.setAttribute("data-patient-id", patientId);

    var dateCell = document.createElement("td");
    dateCell.textContent = extractTime(appointment.date);
    row.appendChild(dateCell);

    var typeCell = document.createElement("td");
    typeCell.textContent = appointment.type;
    row.appendChild(typeCell);

    var patientCell = document.createElement("td");
    patientCell.textContent = patientName;
    if (patientName) patientCell.setAttribute("title", patientName);
    row.appendChild(patientCell);

    var descriptionCell = document.createElement("td");
    descriptionCell.textContent = appointment.description;
    row.appendChild(descriptionCell);

    var statusCell = document.createElement("td");
    var checkInBtn = document.createElement("button");
    checkInBtn.className = "btn-check-in";
    checkInBtn.type = "button";
    checkInBtn.textContent = "Check in";
    statusCell.appendChild(checkInBtn);
    row.appendChild(statusCell);

    return row;
  }

  function extractTime(dateString) {
    if (!dateString) return "";
    var match = dateString.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))\s*$/i);
    return match ? match[1] : dateString;
  }

  function getPatientName(patientId) {
    if (window.PatientTab && typeof window.PatientTab.getPatientDisplayName === "function") {
      return window.PatientTab.getPatientDisplayName(patientId);
    }
    return patientId;
  }

  function updateRecordCount(delta) {
    var el = document.getElementById("appointment-count");
    if (!el) return;
    var current = parseInt(el.textContent, 10) || 0;
    el.textContent = (current + delta) + " records";
  }

  function restoreCheckedInRows(tbody) {
    var checkedIn = readCheckedInSet();
    var changed = false;
    tbody.querySelectorAll(".btn-check-in").forEach(function (btn) {
      var row = btn.closest("tr");
      var apptId = row ? row.getAttribute("data-appt-id") : null;
      var sharedCompleted = apptId && window.PatientTab && typeof window.PatientTab.isAppointmentCompleted === "function" && window.PatientTab.isAppointmentCompleted(apptId);
      if (checkedIn.has(rowKey(btn)) || sharedCompleted) {
        if (sharedCompleted && !checkedIn.has(rowKey(btn))) {
          checkedIn.add(rowKey(btn));
          changed = true;
        }
        btn.parentElement.innerHTML = '<span class="status-label status-completed">Completed</span>';
      }
    });
    if (changed) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(checkedIn)));
  }

  var rowKey = window.PatientTab.rowKey;

  function readCheckedInSet() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch (e) {
      return new Set();
    }
  }

})();
