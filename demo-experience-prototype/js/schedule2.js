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
    // patient-tab.js's initChartSidebarHeightSync already ran (its
    // DOMContentLoaded listener is registered first) and measured/locked
    // .chart-sidebar's height via inline style before the rows above were
    // appended, so it locked in the pre-append (shorter) height. Re-sync now
    // that the table reflects its real row count.
    if (window.PatientTab && typeof window.PatientTab.syncChartSidebarHeight === "function") {
      window.PatientTab.syncChartSidebarHeight();
    }

    addPatientTab.addEventListener("click", function () {
      window.location.href = "add-patient.html";
    });
    identifyTab.addEventListener("click", function () {
      window.location.href = "identify.html";
    });

    tbody.addEventListener("click", function (event) {
      var deleteBtn = event.target.closest(".btn-delete-row");
      if (deleteBtn && tbody.contains(deleteBtn)) {
        handleDeleteRow(deleteBtn);
        return;
      }

      var btn = event.target.closest(".btn-check-in");
      if (!btn || !tbody.contains(btn)) return;
      var cell = btn.parentElement;
      var key = rowKey(btn);
      var row = btn.closest("tr");
      var apptId = row ? row.getAttribute("data-appt-id") : null;
      var nameCell = row ? row.cells[2] : null;
      var rowName = nameCell ? nameCell.textContent.trim() : "";
      window.PatientTab.ensureEmmaRecordSeeded();
      var frameSrc = "../workflows/verify.html?patient=" + encodeURIComponent(window.PatientTab.EMMA_ID) +
        (rowName ? "&name=" + encodeURIComponent(rowName) : "");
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
            btn.remove();
            cell.insertBefore(buildStatusLabel("completed", "Completed"), cell.firstChild);
          }
        }
      });
    });

    var resetBtn = document.getElementById("btn-reset-appointments");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        handleResetAppointments(tbody);
      });
    }
  });

  function handleDeleteRow(deleteBtn) {
    var row = deleteBtn.closest("tr");
    if (!row) return;

    if (row.getAttribute("data-simulate-delete-failure") === "true") {
      if (window.PatientTab && typeof window.PatientTab.showBanner === "function") {
        window.PatientTab.showBanner({
          modifierClass: "appointment-banner-warning",
          iconVariant: "warning",
          title: "Couldn’t update appointments",
          subtitle: "An error occurred, no changes were made",
          noOverlay: true
        });
      }
      return;
    }

    var rowType = row.getAttribute("data-row-type");
    var apptId = row.getAttribute("data-appt-id");

    if (rowType === "user") {
      // User-created appointment: permanently deleted.
      if (apptId && window.PatientTab && typeof window.PatientTab.deleteAppointment === "function") {
        window.PatientTab.deleteAppointment(apptId);
      }
    }
    // Demo appointment: moves to the same time tomorrow (removed from today's list).
    row.remove();
    updateRecordCount(-1);
    if (window.PatientTab && typeof window.PatientTab.syncChartSidebarHeight === "function") {
      window.PatientTab.syncChartSidebarHeight();
    }
  }

  function handleResetAppointments(tbody) {
    tbody.querySelectorAll("tr").forEach(function (row) {
      var statusCell = row.querySelector("td.status-cell");
      if (!statusCell) return;
      var descriptionCell = row.children[3];
      var deleteBtn = statusCell.querySelector(".btn-delete-row");

      statusCell.innerHTML = "";
      statusCell.appendChild(buildCheckInButton());
      if (deleteBtn) statusCell.appendChild(deleteBtn);
      if (descriptionCell) descriptionCell.textContent = "Upcoming";

      var apptId = row.getAttribute("data-appt-id");
      if (apptId && window.PatientTab && typeof window.PatientTab.unmarkAppointmentCompleted === "function") {
        window.PatientTab.unmarkAppointmentCompleted(apptId);
      }
    });
    sessionStorage.removeItem(STORAGE_KEY);
  }

  function buildCheckInButton() {
    var btn = document.createElement("button");
    btn.className = "btn-check-in";
    btn.type = "button";
    btn.textContent = "Check in";
    return btn;
  }

  function buildStatusLabel(modifier, text) {
    var span = document.createElement("span");
    span.className = "status-label status-" + modifier;
    span.textContent = text;
    return span;
  }

  function buildDeleteButton() {
    var btn = document.createElement("button");
    btn.className = "btn-delete-row";
    btn.type = "button";
    btn.setAttribute("aria-label", "Delete row");
    var img = document.createElement("img");
    img.src = "../assets/icons/icon-delete-row.svg";
    img.alt = "";
    btn.appendChild(img);
    var tooltip = document.createElement("span");
    tooltip.className = "tooltip";
    tooltip.textContent = "Delete row";
    btn.appendChild(tooltip);
    return btn;
  }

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
    row.setAttribute("data-row-type", "user");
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
    statusCell.className = "status-cell";
    statusCell.appendChild(buildCheckInButton());
    statusCell.appendChild(buildDeleteButton());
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
        var cell = btn.parentElement;
        btn.remove();
        cell.insertBefore(buildStatusLabel("completed", "Completed"), cell.firstChild);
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
