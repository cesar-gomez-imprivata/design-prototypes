(function () {
  "use strict";

  var STORAGE_KEY = "cosmosemr:patientScheduleCheckedIn";

  document.addEventListener("DOMContentLoaded", function () {
    var PT = window.PatientTab;
    var scheduleTbody = document.querySelector(".schedule-grid tbody");

    var navEntry = performance.getEntriesByType("navigation")[0];
    if (navEntry && navEntry.type === "reload") {
      sessionStorage.removeItem(STORAGE_KEY);
    }

    PT.initPatientPage({
      href: PT.getCurrentPatientHref(),
      returnHref: PT.getCurrentPatientHref()
    });

    renderTodayDates();
    renderNewAppointments();
    restoreCheckedInRows();
    consumeNextAppointmentPending();
    PT.renderNextAppointmentButton();

    // renderNewAppointments() can grow the table after patient-tab.js's own
    // DOMContentLoaded handler has already measured and pinned the right
    // sidebar's height, so re-sync now that the final row count is in.
    PT.syncChartSidebarHeight();

    window.completeNextScheduleAppointment = completeNextScheduleAppointment;

    scheduleTbody.addEventListener("click", function (event) {
      var btn = event.target.closest(".btn-check-in");
      if (!btn || !scheduleTbody.contains(btn)) return;

      if (!PT.isBiometricEnrolled()) {
        PT.launchEnrollWorkflow(function (completed) {
          if (completed) {
            PT.setBiometricEnrolled(true);
            completeRow(btn);
            PT.renderNextAppointmentButton();
          }
          window.location.href = "patient-demographics.html";
        }, { mode: "check-in" });
        return;
      }

      PT.launchVerifyWorkflow(function (verified) {
        if (!verified) return;
        completeRow(btn);
        PT.renderNextAppointmentButton();
      });
    });
  });

  function completeRow(btn) {
    var cell = btn.parentElement;
    var key = rowKey(btn);
    var set = readCheckedInSet();
    set.add(key);
    writeCheckedInSet(set);
    markSharedCompleted(btn);
    cell.innerHTML = '<span class="status-label status-completed">Completed</span>';
  }

  function completeNextScheduleAppointment() {
    var btn = document.querySelector(".schedule-grid tbody .btn-check-in");
    if (!btn) return false;
    completeRow(btn);
    return true;
  }

  function markSharedCompleted(btn) {
    var row = btn.closest("tr");
    if (!row) return;
    var apptId = row.getAttribute("data-appt-id");
    if (apptId) window.PatientTab.markAppointmentCompleted(apptId);
  }

  function consumeNextAppointmentPending() {
    var flagKey = window.PatientTab.getNextAppointmentPendingKey();
    var pendingPatientId = sessionStorage.getItem(flagKey);
    if (!pendingPatientId) return;
    sessionStorage.removeItem(flagKey);
    if (pendingPatientId !== window.PatientTab.getCurrentPatientId()) return;
    completeNextScheduleAppointment();
  }

  var rowKey = window.PatientTab.rowKey;
  var readAllCheckedIn = window.PatientTab.readCheckedInAll;

  function readCheckedInSet() {
    var all = readAllCheckedIn();
    var patientId = window.PatientTab.getCurrentPatientId();
    return new Set(all[patientId] || []);
  }

  function writeCheckedInSet(set) {
    var all = readAllCheckedIn();
    var patientId = window.PatientTab.getCurrentPatientId();
    all[patientId] = Array.from(set);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }

  function restoreCheckedInRows() {
    var checkedIn = readCheckedInSet();
    var changed = false;
    document.querySelectorAll(".btn-check-in").forEach(function (btn) {
      var row = btn.closest("tr");
      var apptId = row ? row.getAttribute("data-appt-id") : null;
      var sharedCompleted = apptId && window.PatientTab.isAppointmentCompleted(apptId);
      if (checkedIn.has(rowKey(btn)) || sharedCompleted) {
        if (sharedCompleted && !checkedIn.has(rowKey(btn))) {
          checkedIn.add(rowKey(btn));
          changed = true;
        }
        btn.parentElement.innerHTML = '<span class="status-label status-completed">Completed</span>';
      }
    });
    if (changed) writeCheckedInSet(checkedIn);
  }

  function formatTodayDate() {
    var today = new Date();
    var month = String(today.getMonth() + 1).padStart(2, "0");
    var day = String(today.getDate()).padStart(2, "0");
    var year = String(today.getFullYear());
    return month + "/" + day + "/" + year;
  }

  function renderTodayDates() {
    var todayDate = formatTodayDate();
    document.querySelectorAll(".schedule-date-pinned").forEach(function (cell) {
      cell.textContent = todayDate + " " + cell.getAttribute("data-time");
    });
  }

  function renderNewAppointments() {
    var appointments = window.PatientTab.getAppointments(window.PatientTab.getCurrentPatientId());
    if (!appointments.length) return;

    var tbody = document.querySelector(".schedule-grid tbody");
    var recordCount = document.querySelector(".schedule-table-title span:last-child");
    var previousSeparator = tbody.querySelector(".schedule-separator");

    appointments.forEach(function (appointment) {
      var row = document.createElement("tr");
      if (appointment.id) row.setAttribute("data-appt-id", appointment.id);

      var dateCell = document.createElement("td");
      dateCell.textContent = appointment.date;
      row.appendChild(dateCell);

      var typeCell = document.createElement("td");
      typeCell.textContent = appointment.type;
      row.appendChild(typeCell);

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

      tbody.insertBefore(row, previousSeparator);
    });

    if (recordCount) {
      var currentTotal = parseInt(recordCount.textContent, 10) || 0;
      recordCount.textContent = currentTotal + appointments.length + " records";
    }
  }
})();
