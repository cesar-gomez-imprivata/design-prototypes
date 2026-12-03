// The signing keys are checked as the page opens, so the steps only include F6
// (Rotate OpenId JWKS) when the Interconnect server has no keys yet. Next re-checks.
// Prototype: ?result=found | missing | unreachable forces an outcome; by default the page
// opens with no keys found and the check on Next finds them.
document.addEventListener('DOMContentLoaded', () => {
  const nextBtn = document.getElementById('next-btn');
  const nextHref = nextBtn.getAttribute('href');
  const f6Step = document.getElementById('generate-keys');
  const status = document.getElementById('key-status');
  const statusIcon = status.querySelector('img');
  const statusText = document.getElementById('key-status-text');
  const forced = new URLSearchParams(location.search).get('result');
  let keysFound = false;

  const setStatus = (state, text) => {
    status.className = `key-status key-status--${state}`;
    statusIcon.src = {
      checking: '../assets/hex-spinner.svg',
      found: '../assets/icon-banner-success.svg',
      missing: '../assets/icon-info.svg',
      error: '../assets/icon-banner-error.svg',
    }[state];
    statusText.textContent = text;
  };

  const apply = (outcome) => {
    keysFound = outcome === 'found';
    f6Step.hidden = outcome !== 'missing';
    if (outcome === 'found') {
      setStatus('found', 'Signing keys found');
    } else if (outcome === 'missing') {
      setStatus('missing', 'No signing keys yet. Step 5 below creates them.');
    } else {
      setStatus('error', "We couldn't reach your Interconnect server");
      window.wizardCheck.showBanner('error', 'Connection not verified',
        "We couldn't reach your Interconnect server. Check your server settings and try again to continue setup.");
    }
  };

  // On load: a quiet inline check, no modal.
  window.setTimeout(() => apply(forced || 'missing'), 1000);

  nextBtn.addEventListener('click', async (event) => {
    event.preventDefault();
    if (!keysFound) {
      apply(await window.wizardCheck.run('Checking your signing keys...', () => 'found'));
      if (!keysFound) return;
      await window.wizardCheck.showResult('Signing keys found');
    }
    location.href = nextHref;
  });
});
