var ACTIVITY_USERS = ['demo@imp.com', 'maya.chen@imp.com', 'iris.kim@imp.com', 'emi.park@imp.com', 'lina.patel@imp.com', 'noah.reed@imp.com', 'leo.silva@imp.com', 'ps1@astra-imp.com'];
var ROW_COUNT = 8;

function pad2(n) { return n < 10 ? '0' + n : String(n); }

function formatDateTime(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function formatDateOnly(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function buildActivityRows() {
  var rows = [];
  var cursor = new Date();
  for (var i = 0; i < ROW_COUNT; i++) {
    if (i > 0) cursor.setDate(cursor.getDate() - (1 + Math.floor(Math.random() * 2)));
    var rowDate = new Date(cursor);
    rowDate.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60), 0, 0);
    rows.push({
      date: formatDateTime(rowDate),
      activity: Math.random() < 0.5 ? 'IDENTIFICATION' : 'VERIFICATION',
      user: ACTIVITY_USERS[Math.floor(Math.random() * ACTIVITY_USERS.length)]
    });
  }
  return rows;
}

function buildDemographicRows() {
  var dates = ['2026-11-25 10:58', '2026-11-25 05:10', '2026-11-24 09:17', '2026-11-20 11:34', '2026-11-15 14:24', '2026-11-13 11:04', '2026-11-12 15:02'];
  return dates.map(function (date) {
    return { date: date, dataUpdated: 'Photo', previousValue: 'N/A', newValue: 'N/A' };
  });
}

function buildHl7Rows() {
  var rules = [
    { date: '2026-11-25 10:58', rule: 'Testing' },
    { date: '2026-11-25 05:10', rule: 'Patient Admission Check' },
    { date: 'N/A', rule: 'Patient ID Verification' },
    { date: 'N/A', rule: 'Medication Reconciliation' },
    { date: 'N/A', rule: 'Lab Result Review' },
    { date: 'N/A', rule: 'Bed Assignment Check' },
    { date: 'N/A', rule: 'Discharge Readiness Check' },
    { date: 'N/A', rule: 'Allergy Check' }
  ];
  return rules.map(function (r) { return { date: r.date, rule: r.rule }; });
}

function renderPatientCard(p) {
  var card = document.getElementById('patientCard');
  card.innerHTML =
    '<div class="patient-photo-col">' +
      '<div class="patient-photo-frame">' +
        '<img src="' + p.photo + '" alt="' + p.firstName + ' ' + p.lastName + '" />' +
        '<span class="photo-label">Enrollment Photo</span>' +
      '</div>' +
      '<span class="photo-caption">Captured ' + p.enrolledOn + '</span>' +
    '</div>' +
    '<div class="patient-info">' +
      '<h2>' + p.lastName + ', ' + p.firstName + '</h2>' +
      '<div class="patient-detail-list">' +
        '<div class="patient-detail-row"><img src="assets/icons/icon-email.svg" alt="" />' + p.email + '</div>' +
        '<div class="patient-detail-row"><img src="assets/icons/icon-phone.svg" alt="" />' + p.phone + '</div>' +
        '<div class="patient-detail-row">' + p.dob + ' (' + computeAge(p.dob) + 'yrs)</div>' +
        '<div class="patient-detail-row">MRN: ' + p.mrn + '</div>' +
        '<div class="patient-detail-row">Enrolled by cesar.gomez on ' + p.enrolledOn + '</div>' +
      '</div>' +
      '<button class="btn-secondary" type="button">Delete</button>' +
    '</div>';
}

document.addEventListener('DOMContentLoaded', function () {
  var params = new URLSearchParams(window.location.search);
  var mrn = params.get('mrn');
  var patient = mrn ? findPatientByMrn(mrn) : null;

  if (!patient) {
    document.getElementById('patientCard').innerHTML = '<div class="no-patient">No patient found. <a href="patients.html">Back to patient search</a></div>';
    document.querySelector('.patient-tabs').style.display = 'none';
    document.querySelector('.activity-table-wrap').style.display = 'none';
    return;
  }

  renderPatientCard(patient);

  document.getElementById('dataAsOf').textContent = 'data as of ' + formatDateTime(new Date());

  var rows = buildActivityRows();
  document.getElementById('rowsOfTotal').textContent = '1-' + rows.length + ' of ' + rows.length;
  document.getElementById('pageOfTotal').textContent = '1 of 1';

  var tbody = document.getElementById('activityRows');
  tbody.innerHTML = rows.map(function (r) {
    return '' +
      '<tr>' +
        '<td>' + r.date + '</td>' +
        '<td><span class="activity-tag">' + r.activity + '</span></td>' +
        '<td><span class="result-success"><span class="result-dot">•</span>Success</span></td>' +
        '<td>CosmosDemo</td>' +
        '<td>' + r.user + '</td>' +
      '</tr>';
  }).join('');

  var demographicRows = buildDemographicRows();
  var demographicBody = document.getElementById('demographicRows');
  demographicBody.innerHTML = demographicRows.map(function (r) {
    return '' +
      '<tr>' +
        '<td>' + r.date + '</td>' +
        '<td>' + r.dataUpdated + '</td>' +
        '<td>' + r.previousValue + '</td>' +
        '<td>' + r.newValue + '</td>' +
      '</tr>';
  }).join('');

  var hl7Rows = buildHl7Rows();
  var hl7Body = document.getElementById('hl7Rows');
  hl7Body.innerHTML = hl7Rows.map(function (r) {
    return '' +
      '<tr>' +
        '<td>' + r.date + '</td>' +
        '<td><span class="result-success"><span class="result-dot">•</span>Success</span></td>' +
        '<td><a class="view-details-link">' + r.rule + '</a></td>' +
        '<td><a class="view-details-link">View details</a></td>' +
      '</tr>';
  }).join('');

  var tabs = document.querySelectorAll('.patient-tab[data-tab]');
  var activityWrap = document.getElementById('activityTableWrap');
  var demographicWrap = document.getElementById('demographicTableWrap');
  var hl7Wrap = document.getElementById('hl7TableWrap');
  var tabToolbarCounts = {
    activity: { rowsOfTotal: '1-' + rows.length + ' of ' + rows.length, pageOfTotal: '1 of 1' },
    demographic: { rowsOfTotal: '1-' + demographicRows.length + ' of ' + demographicRows.length, pageOfTotal: '1 of 1' },
    hl7: { rowsOfTotal: '1-' + hl7Rows.length + ' of ' + hl7Rows.length, pageOfTotal: '1 of 1' }
  };

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');

      var key = tab.dataset.tab;
      activityWrap.style.display = key === 'activity' ? '' : 'none';
      demographicWrap.style.display = key === 'demographic' ? '' : 'none';
      hl7Wrap.style.display = key === 'hl7' ? '' : 'none';

      var counts = tabToolbarCounts[key];
      if (counts) {
        document.getElementById('rowsOfTotal').textContent = counts.rowsOfTotal;
        document.getElementById('pageOfTotal').textContent = counts.pageOfTotal;
      }
    });
  });

  var dashboardLink = document.querySelector('#navBar a[href="dashboard.html"]');
  var overlay = document.getElementById('pageLoadingOverlay');
  dashboardLink.addEventListener('click', function (e) {
    e.preventDefault();
    overlay.classList.add('is-active');
    setTimeout(function () { window.location.href = 'dashboard.html'; }, 700);
  });
});
