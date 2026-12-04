// Remote enrollment is optional: Skip for now records the choice for the summary.
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('next-btn').addEventListener('click', () => window.wizardState.set('remoteEnrollment', true));
  document.getElementById('skip-btn').addEventListener('click', () => window.wizardState.set('remoteEnrollment', false));
});
