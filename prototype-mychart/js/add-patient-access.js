// Continue opens the Imprivata link the way a patient would, so a wrong MyChart address
// is caught here rather than by the first patient.
// Prototype: ?result=unreachable shows the failure.
document.addEventListener('DOMContentLoaded', () => {
  const nextBtn = document.getElementById('next-btn');
  const nextHref = nextBtn.getAttribute('href');

  nextBtn.addEventListener('click', async (event) => {
    event.preventDefault();
    const outcome = await window.wizardCheck.run('Testing your link...', () => 'ok');
    if (outcome === 'unreachable') {
      window.wizardCheck.showBanner('error', 'We couldn\'t open your link',
        'Check that your MyChart URL is right and that MyChart is reachable, then try again. You can change the URL on Connect MyChart.');
      return;
    }
    await window.wizardCheck.showResult('Your link works', 1500);
    location.href = nextHref;
  });
});
