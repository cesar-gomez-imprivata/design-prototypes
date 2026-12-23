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
  const skipBtn = document.getElementById('skip-btn');
  const dialog = document.getElementById('skip-dialog');
  const forced = new URLSearchParams(location.search).get('result');
  let keysFound = false;

  const setStatus = (state, text) => {
    status.className = `key-status key-status--${state}`;
    statusIcon.src = {
      found: '../assets/icon-banner-success.svg',
      missing: '../assets/icon-banner-info.svg',
      error: '../assets/icon-banner-error.svg',
    }[state];
    statusText.textContent = text;
  };

  const apply = (outcome) => {
    keysFound = outcome === 'found';
    f6Step.hidden = outcome !== 'missing';
    // Skip is offered only when the server couldn't be reached.
    skipBtn.hidden = outcome !== 'unreachable';
    if (keysFound) window.wizardState.set('buildUnverified', false);
    if (outcome === 'found') {
      setStatus('found', 'Signing keys found');
    } else if (outcome === 'missing') {
      setStatus('missing', 'No signing keys yet. Step 5 below creates them.');
    } else {
      setStatus('error', "We couldn't reach your Interconnect server");
      window.wizardCheck.showBanner('error', 'Connection not verified',
        "We couldn't reach your Interconnect server: check your server settings and try again, or skip for now and check later");
    }
  };

  // On load: a quiet inline check, no modal.
  const confirmAndContinue = async () => {
    await window.wizardCheck.showResult('Signing keys found', 1500);
    location.href = nextHref;
  };

  window.setTimeout(() => {
    apply(forced || 'missing');
    // Keys already on the server: confirm with the checkmark and keep moving.
    if (keysFound) confirmAndContinue();
  }, 2000);

  nextBtn.addEventListener('click', async (event) => {
    event.preventDefault();
    if (!keysFound) {
      apply(await window.wizardCheck.run('Checking your signing keys...', () => 'found'));
      if (!keysFound) return;
    }
    confirmAndContinue();
  });

  // Skipping needs a confirmation: without the keys, patients can't sign up or recover
  // their account with Imprivata.
  const closeDialog = () => {
    dialog.hidden = true;
    skipBtn.focus();
  };
  skipBtn.addEventListener('click', () => {
    dialog.hidden = false;
    document.getElementById('skip-cancel').focus();
  });
  document.getElementById('skip-cancel').addEventListener('click', closeDialog);
  document.getElementById('skip-close').addEventListener('click', closeDialog);
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDialog();
  });
  document.getElementById('skip-confirm').addEventListener('click', () => {
    window.wizardState.set('buildUnverified', true);
    location.href = nextHref;
  });
});
