// Remote enrollment stays in the stepper either way; it shows as done only when it was set up.
// When a check was skipped, the screen says what isn't verified instead of claiming it's all set up.
document.addEventListener('DOMContentLoaded', () => {
  const state = window.wizardState;
  document.getElementById('enroll-step').classList.toggle('is-success', state.get('remoteEnrollment'));

  const unverified = { build: state.get('buildUnverified'), link: state.get('linkUnverified') };
  if (!unverified.build && !unverified.link) return;

  document.getElementById('done-title').textContent = 'Almost set up';
  document.getElementById('done-subtitle').textContent =
    "Patients can't use Imprivata in MyChart until we verify the steps below.";
  document.getElementById('done-icon').hidden = true;
  document.getElementById('done-warnings').hidden = false;
  document.getElementById('build-warning').hidden = !unverified.build;
  document.getElementById('link-warning').hidden = !unverified.link;
  // Account access isn't on until both checks pass.
  document.querySelector('#done-list [data-group="account"]').hidden = true;
});
