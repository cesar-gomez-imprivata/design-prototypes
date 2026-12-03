(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var PT = window.PatientTab;
    PT.initPatientPage({
      href: PT.getCurrentPatientHref(),
      returnHref: PT.getCurrentPatientHref()
    });
  });
})();
