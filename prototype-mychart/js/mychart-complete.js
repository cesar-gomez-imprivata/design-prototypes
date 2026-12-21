// Remote enrollment stays in the stepper either way; it shows as done only when it was set up.
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('enroll-step').classList.toggle('is-success', window.wizardState.get('remoteEnrollment'));
});
