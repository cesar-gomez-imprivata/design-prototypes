function matchesPatient(patient, filters) {
  var any = false;
  if (filters.mrn) {
    any = true;
    if (patient.mrn.indexOf(filters.mrn) === -1) return false;
  }
  if (filters.phone) {
    any = true;
    if (patient.phone.replace(/[^0-9]/g, '').indexOf(filters.phone.replace(/[^0-9]/g, '')) === -1) return false;
  }
  if (filters.firstName) {
    any = true;
    var firstNameCandidates = (patient.aliases || [patient.firstName]).map(function (n) { return n.toLowerCase(); });
    var query = filters.firstName.toLowerCase();
    if (!firstNameCandidates.some(function (n) { return n.indexOf(query) !== -1; })) return false;
  }
  if (filters.lastName) {
    any = true;
    if (patient.lastName.toLowerCase().indexOf(filters.lastName.toLowerCase()) === -1) return false;
  }
  return any;
}

function renderLoading() {
  var panel = document.getElementById('resultsPanel');
  panel.innerHTML =
    '<div class="results-header"><span>Patient</span><span>Enrollment details</span></div>' +
    '<div class="results-loading">' +
      '<svg class="dots-loader" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="60" height="60" role="img" aria-label="Loading">' +
        '<g fill="var(--color-primary-40)">' +
          '<animateTransform attributeName="transform" type="rotate" from="0 32 32" to="360 32 32" dur="1.2s" repeatCount="indefinite" />' +
          '<circle cx="32" cy="10" r="9"><animate attributeName="opacity" values="1;0.2;0.2;0.2;1" keyTimes="0;0.25;0.5;0.75;1" dur="0.7s" repeatCount="indefinite" begin="0s" /></circle>' +
          '<circle cx="54" cy="32" r="9"><animate attributeName="opacity" values="1;0.2;0.2;0.2;1" keyTimes="0;0.25;0.5;0.75;1" dur="0.7s" repeatCount="indefinite" begin="0.175s" /></circle>' +
          '<circle cx="32" cy="54" r="9"><animate attributeName="opacity" values="1;0.2;0.2;0.2;1" keyTimes="0;0.25;0.5;0.75;1" dur="0.7s" repeatCount="indefinite" begin="0.35s" /></circle>' +
          '<circle cx="10" cy="32" r="9"><animate attributeName="opacity" values="1;0.2;0.2;0.2;1" keyTimes="0;0.25;0.5;0.75;1" dur="0.7s" repeatCount="indefinite" begin="0.525s" /></circle>' +
        '</g>' +
      '</svg>' +
    '</div>';
}

function renderResults(results) {
  var panel = document.getElementById('resultsPanel');
  var rowsHtml = '';

  if (!results.length) {
    rowsHtml = '<div class="no-results">No patients to display.</div>';
  } else {
    results.forEach(function (p) {
      rowsHtml += '' +
        '<div class="result-row">' +
          '<div class="result-photo-col">' +
            '<button type="button" class="result-photo-link" data-mrn="' + p.mrn + '" aria-label="View patient details for ' + p.firstName + ' ' + p.lastName + '">' +
              '<img class="result-photo" src="' + p.photo + '" alt="' + p.firstName + ' ' + p.lastName + '" />' +
              '<span class="result-photo-overlay">View patient details</span>' +
            '</button>' +
            '<div class="result-identity">' +
              '<span class="name">' + p.lastName + ', ' + p.firstName + '</span>' +
              '<span>' + p.dob + '</span>' +
              '<span>MRN: ' + p.mrn + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="result-enrollment">' +
            '<span>Enrolled on ' + p.enrolledOn + '</span>' +
            '<span>by ' + p.enrolledBy + '</span>' +
            '<span>at ' + p.enrolledAt + '</span>' +
          '</div>' +
        '</div>';
    });
    rowsHtml += '' +
      '<div class="pagination">' +
        '<div class="pager-items">' +
          '<button class="caret-btn" type="button" aria-label="Previous page"><img src="assets/icons/icon-caret-left.svg" alt="" /></button>' +
          '<span class="page-num">1</span>' +
          '<button class="caret-btn" type="button" aria-label="Next page"><img src="assets/icons/icon-caret-right.svg" alt="" /></button>' +
        '</div>' +
      '</div>';
  }

  panel.innerHTML =
    '<div class="results-header"><span>Patient</span><span>Enrollment details</span></div>' +
    rowsHtml;

  panel.querySelectorAll('.result-photo-link').forEach(function (btn) {
    btn.addEventListener('click', function () {
      window.location.href = 'patient-details.html?mrn=' + encodeURIComponent(btn.getAttribute('data-mrn'));
    });
  });
}

document.addEventListener('DOMContentLoaded', function () {
  var form = document.getElementById('searchForm');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var filters = {
      mrn: document.getElementById('pf-mrn').value.trim(),
      phone: document.getElementById('pf-phone').value.trim(),
      firstName: document.getElementById('pf-first').value.trim(),
      lastName: document.getElementById('pf-last').value.trim()
    };
    var hasAnyFilter = filters.mrn || filters.phone || filters.firstName || filters.lastName;
    var results = hasAnyFilter ? PATIENTS.filter(function (p) { return matchesPatient(p, filters); }) : [];
    renderLoading();
    setTimeout(function () { renderResults(results); }, 2000);
  });
});
