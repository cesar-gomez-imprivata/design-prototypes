// Continue opens the Imprivata link the way a patient would, so a wrong MyChart address
// is caught here rather than by the first patient. If MyChart can't be reached, the
// customer can skip the test; the step then shows as not verified.
// Prototype: ?result=unreachable shows the failure.
document.addEventListener('DOMContentLoaded', () => {
  const nextBtn = document.getElementById('next-btn');
  const skipBtn = document.getElementById('skip-btn');
  const nextHref = nextBtn.getAttribute('href');

  // Shown in the card, not as a banner, because it can appear with the link test banner.
  document.getElementById('build-warning').hidden = !window.wizardState.get('buildUnverified');

  // One message for every cause (a typo, the wrong path, or MyChart down or blocked): it
  // shows the address that was tried and the two things to check.
  const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const linkFailureBody = () => {
    const tried = escapeHtml(window.wizardState.mychartBase() || window.wizardState.get('mychartUrl'));
    return `Check that ${tried} is your MyChart address and that MyChart is running, then try again.`
      + '<span class="paui-banner-alert__links"><a class="paui-banner-alert__link" href="identity-setup.html">Change MyChart URL</a></span>';
  };

  nextBtn.addEventListener('click', async (event) => {
    event.preventDefault();
    const outcome = await window.wizardCheck.run('Testing your link...', () => 'ok');
    if (outcome === 'unreachable') {
      window.wizardCheck.showBanner('error', 'We couldn\'t open your link', linkFailureBody(),
        { wide: true, closable: false });
      skipBtn.hidden = false;
      return;
    }
    skipBtn.hidden = true;
    window.wizardState.set('linkUnverified', false);
    await window.wizardCheck.showResult('Your link works', 1500);
    location.href = nextHref;
  });

  skipBtn.addEventListener('click', () => window.wizardState.set('linkUnverified', true));
});
