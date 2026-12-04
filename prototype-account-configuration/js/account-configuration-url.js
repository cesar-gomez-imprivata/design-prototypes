(() => {
  const ehrConfig = {
    epic: {
      logoSrc: '../assets/ehr-epic-logo.svg',
      logoAlt: 'Epic',
      logoWidth: 200,
      logoHeight: 120,
      defaultUrl: 'https://interconnect.example-health.org',
      correctUrl: 'https://interconnect.example-health.org',
      infoPara1: 'Your Epic technical coordinator can give you this. Some organizations also publish theirs at <a href="https://open.epic.com/MyApps/Endpoints" target="_blank" rel="noopener noreferrer">open.epic.com/MyApps/Endpoints</a>, though many aren\'t listed.',
      infoPara2: 'Production and non-production are separate servers. Use the non-production one, not your live server.',
    },
    generic: {
      logoText: 'Generic',
      defaultUrl: 'https://launcher-dev.patientsecure.cloud',
      correctUrl: 'https://launcher-dev.patientsecure.cloud',
      infoPara1: 'Your technical coordinator or EHR vendor can give you this. It\'s the FHIR R4 base URL for your non-production environment — check your vendor\'s documentation or support portal if you\'re not sure.',
      infoPara2: 'Production and non-production are separate servers. Use the non-production one, not your live server.',
    },
  };

  const selectedEhr = window.localStorage.getItem('selected-ehr');
  const config = ehrConfig[selectedEhr] || ehrConfig.epic;

  const logoImg = document.getElementById('ehr-logo');
  if (config.logoText) {
    logoImg.hidden = true;
    const logoText = document.createElement('span');
    logoText.textContent = config.logoText;
    logoText.className = 'ehr-logo-display__name';
    logoImg.parentElement.appendChild(logoText);
  } else {
    logoImg.src = config.logoSrc;
    logoImg.alt = config.logoAlt;
    logoImg.width = config.logoWidth;
    logoImg.height = config.logoHeight;
  }

  document.getElementById('info-panel-body-1').innerHTML = config.infoPara1;
  document.getElementById('info-panel-body-2').innerHTML = config.infoPara2;

  const urlInput = document.getElementById('interconnect-url');
  urlInput.value = config.defaultUrl;

  const nextBtn = document.getElementById('next-btn');
  const overlay = document.getElementById('testing-overlay');
  const errorBanner = document.getElementById('error-banner');

  // Track the URL value at the time the user last clicked Continue
  let urlAtLastAttempt = null;
  // Track whether we've returned from a failed attempt
  let awaitingCorrection = false;
  let bannerFadeTimer = null;

  const disableNext = () => {
    nextBtn.classList.add('is-disabled');
    nextBtn.setAttribute('aria-disabled', 'true');
  };

  const showErrorBanner = () => {
    clearTimeout(bannerFadeTimer);
    errorBanner.classList.remove('paui-banner-alert--fading');
    errorBanner.hidden = false;
    disableNext();
    bannerFadeTimer = window.setTimeout(() => {
      errorBanner.classList.add('paui-banner-alert--fading');
      errorBanner.addEventListener('transitionend', () => {
        errorBanner.hidden = true;
        errorBanner.classList.remove('paui-banner-alert--fading');
        updateNextState();
      }, { once: true });
    }, 3000);
  };

  const hideErrorBanner = () => {
    clearTimeout(bannerFadeTimer);
    errorBanner.classList.remove('paui-banner-alert--fading');
    errorBanner.hidden = true;
    updateNextState();
  };

  const updateNextState = () => {
    const isEmpty = urlInput.value.trim() === '';
    const unchanged = awaitingCorrection && urlInput.value.trim() === urlAtLastAttempt;
    const disabled = isEmpty || unchanged;
    nextBtn.classList.toggle('is-disabled', disabled);
    if (disabled) {
      nextBtn.setAttribute('aria-disabled', 'true');
    } else {
      nextBtn.removeAttribute('aria-disabled');
    }
  };

  urlInput.addEventListener('input', () => {
    // Clear error state as soon as the user types anything
    if (urlInput.value.trim() !== '') {
      urlInput.closest('.field').classList.remove('has-error');
    }
    updateNextState();

    // Hide error banner while the user is editing
    if (awaitingCorrection) {
      hideErrorBanner();
    }
  });

  urlInput.addEventListener('blur', () => {
    if (urlInput.value.trim() === '') {
      urlInput.closest('.field').classList.add('has-error');
    }
  });

  nextBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (nextBtn.classList.contains('is-disabled')) return;

    const enteredUrl = urlInput.value.trim();

    // If we're in a correction attempt, check whether the URL has been fixed
    if (awaitingCorrection) {
      overlay.hidden = false;
      nextBtn.classList.add('is-disabled');
      nextBtn.setAttribute('aria-disabled', 'true');
      window.setTimeout(() => {
        overlay.hidden = true;
        nextBtn.classList.remove('is-disabled');
        nextBtn.removeAttribute('aria-disabled');
        if (enteredUrl === config.correctUrl) {
          // Correct — proceed
          awaitingCorrection = false;
          window.location.href = 'patient-identifiers.html';
        } else {
          // Still wrong — record this attempt and show error banner again
          urlAtLastAttempt = enteredUrl;
          showErrorBanner();
        }
      }, 1500);
      return;
    }

    // First attempt — show loading then check if the URL was modified from default
    urlAtLastAttempt = enteredUrl;
    overlay.hidden = false;
    nextBtn.classList.add('is-disabled');
    nextBtn.setAttribute('aria-disabled', 'true');
    window.setTimeout(() => {
      overlay.hidden = true;
      nextBtn.classList.remove('is-disabled');
      nextBtn.removeAttribute('aria-disabled');

      if (enteredUrl !== config.correctUrl) {
        // URL is wrong — return to this page with error banner
        awaitingCorrection = true;
        showErrorBanner();
      } else {
        // URL is correct — proceed
        window.location.href = 'patient-identifiers.html';
      }
    }, 1500);
  });

  // If we land on this page with a stored error state (e.g. back navigation),
  // restore awaitingCorrection so the banner logic still works
  if (window.sessionStorage.getItem('fhir-url-error') === '1') {
    awaitingCorrection = true;
    showErrorBanner();
    window.sessionStorage.removeItem('fhir-url-error');
  }

  updateNextState();
})();
