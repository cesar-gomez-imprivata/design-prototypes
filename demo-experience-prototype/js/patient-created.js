(function () {
  "use strict";

  var initials = window.PatientTab.initials;
  var formatLastNameFirst = window.PatientTab.formatLastNameFirst;

  function applyAvatarPhoto(name, photoSrc) {
    var avatarEl = document.getElementById("created-avatar-initials");
    if (!avatarEl) return;
    var photo = document.createElement("img");
    photo.id = "created-avatar-initials";
    photo.className = "profile-photo profile-photo-real";
    photo.src = photoSrc;
    photo.alt = name;
    avatarEl.replaceWith(photo);
  }

  function applyPatientRecord(patient) {
    var ageLabel = patient.age === null || patient.age === undefined ? "Age unknown" : patient.age + "Y";

    document.title = "cosmosEMR · " + patient.name + " · Demographics";

    document.getElementById("created-avatar-initials").textContent = initials(patient.name);
    document.getElementById("created-sidebar-name").textContent = formatLastNameFirst(patient.name);
    document.getElementById("created-sidebar-meta").textContent = patient.sex + ", " + ageLabel + ", " + patient.dob;
    document.getElementById("created-sidebar-mrn").textContent = "MRN: " + patient.mrn;
    document.getElementById("created-sidebar-pcp").textContent = "PCP: " + patient.provider;

    document.getElementById("demo-name").value = patient.name;
    document.getElementById("demo-dob").value = patient.dob;
    document.getElementById("demo-sex").value = patient.sex;

    document.getElementById("demo-address").value = patient.address2 ? patient.address1 + ", " + patient.address2 : patient.address1;
    document.getElementById("demo-city").value = patient.city;
    document.getElementById("demo-state").value = patient.state;
    document.getElementById("demo-zip").value = patient.zip;
    document.getElementById("demo-county").value = patient.county;
    var homePhone = (patient.phones && patient.phones.home) || patient.phone || "";
    var stripped = String(homePhone).replace(/^\(\+1\)\s*/, "");
    document.getElementById("demo-phone").textContent = window.PatientTab.PHONE_PREFIX + stripped;
    document.getElementById("demo-email").value = patient.email;

    if (typeof patient.sex === "string" && patient.sex.trim().toLowerCase() === "male") {
      document.getElementById("demo-maiden-name").value = "Not available";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var PT = window.PatientTab;

    var patientId = PT.getCurrentPatientId();
    var createdPatient = PT.getPatientRecord(patientId);
    var patientName = createdPatient ? createdPatient.name : "Linda Moreno";

    if (createdPatient) {
      applyPatientRecord(createdPatient);
    }

    if (PT.isBiometricEnrolled(patientId)) {
      applyAvatarPhoto(patientName, PT.getPatientPhotoSrc(createdPatient));
    }

    PT.initPatientPage({
      href: PT.getCurrentPatientHref(),
      returnHref: PT.getCurrentPatientHref()
    });
  });
})();
