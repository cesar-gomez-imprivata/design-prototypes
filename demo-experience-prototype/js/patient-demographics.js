(function () {
  "use strict";

  function splitName(fullName) {
    var parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { first: "", last: "" };
    if (parts.length === 1) return { first: parts[0], last: "" };
    return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
  }

  function setNameField(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    var full = value || "";
    el.value = full;
    if (full) {
      el.setAttribute("title", full);
    } else {
      el.removeAttribute("title");
    }
  }

  function applyPatientDemographics(patient) {
    var nameParts = splitName(patient.name);
    setNameField("demo-name", nameParts.first);
    setNameField("demo-last-name", nameParts.last);
    document.getElementById("demo-dob").value = patient.dob;
    document.getElementById("demo-sex").value = patient.sex;
    document.getElementById("demo-address").value = patient.address2 ? patient.address1 + ", " + patient.address2 : patient.address1;
    document.getElementById("demo-city").value = patient.city;
    document.getElementById("demo-state").value = patient.state;
    document.getElementById("demo-zip").value = patient.zip;
    document.getElementById("demo-county").value = patient.county;
    document.getElementById("demo-email").value = patient.email;

    var phoneEl = document.getElementById("demo-phone");
    var phone = (patient.phones && patient.phones.home) || patient.phone;
    if (phoneEl && phone) {
      var stripped = String(phone).replace(/^\(\+1\)\s*/, "");
      phoneEl.value = window.PatientTab.PHONE_PREFIX + stripped;
    }

    if (typeof patient.sex === "string" && patient.sex.trim().toLowerCase() === "male") {
      var maiden = document.getElementById("demo-maiden-name");
      if (maiden) maiden.value = "Not available";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var PT = window.PatientTab;

    var patientId = PT.getCurrentPatientId();
    var patientRecord = PT.getPatientRecord(patientId);
    if (patientRecord) {
      applyPatientDemographics(patientRecord);
    }

    PT.initPatientPage({
      href: "patient-demographics.html",
      returnHref: "patient-demographics.html"
    });
  });
})();
