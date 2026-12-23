// Shared state for the Remote Patient Workflows setup (per browser tab): what the customer
// chose to set up, the MyChart URL they entered, and every value derived from those
// plus what account setup and the tenant already know.
window.wizardState = (() => {
  const KEY = 'psa-10934-wizard';
  const DEFAULTS = {
    mychartUrl: '', // empty until the customer enters it, per the onboarding field convention
    remoteEnrollment: true,
    // A required check the customer skipped because a server couldn't be reached. The
    // step shows as not verified (orange) until its check passes.
    buildUnverified: false,
    linkUnverified: false,
  };

  // Saved by account setup before this flow starts (Connect to Epic and the patient
  // identifier steps). Fixed demo values here.
  const ACCOUNT = {
    fhirBaseUrl: 'https://epicproxy.imprivata.com/Interconnect-TST/api/FHIR/R4',
    enterpriseOid: 'urn:oid:1.2.840.114350.1.13.861.1.7.5.737384.14',
  };

  // Known from the tenant alone. The tenant ID is lowercase because Epic needs a
  // lowercase Issuer URI. The OID is derived from the tenant ID (ps-cryptography
  // PatientIdOidExtension). The Client ID is a GUID the Admin Console mints on the first
  // save today; the goal is to derive it from the tenant too, so it is shown as known.
  const TENANT_ID = 'k3p9x2mw7qa5d';
  const TENANT = {
    tenantId: TENANT_ID,
    clientId: '7f3e9c2a-4b1d-4e8f-9a6c-2d5b8e1f4a3c',
    issuerUri: `https://${TENANT_ID}.sys.imprivata.com/pa-patient-web`,
    // SMART on FHIR app launch MyChart opens for remote enrollment.
    launchUrl: `https://${TENANT_ID}.sys.imprivata.com/pa-patient-web/api/v1/fhir/launch?Impr-Tenant-Id=${TENANT_ID}`,
    issuerOid: 'urn:oid:2.16.840.1.113883.3.8787.2.1314955633028543034.3',
    epicAppId: '9e897101-a4a4-4a64-90e1-37fb479ce1d7', // non-production
  };

  const REDIRECT_SUFFIX = '/OpenId/AuthorizeResult';
  const JWKS_SUFFIX = '/api/epic/2019/Security/Open/PublicKeys/32601/1';

  // First path segments that are pages or routes, not the Epic instance name.
  const MYCHART_PAGES = new Set(['authentication', 'home', 'signup', 'openid', 'app', 'inside.asp', 'default.asp',
    'scripts', 'accesscheck', 'billing', 'messaging', 'visits', 'clinical', 'community', 'publicforms', 'prelogin',
    'passwordreset', 'recoverlogin', 'en-us', 'es-us']);
  const INTERCONNECT_ROUTES = new Set(['api', 'oauth2', 'wcf', 'fhir', 'openid', 'interconnect-api']);

  const stored = () => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  };

  const get = (key) => {
    const value = stored()[key];
    return value === undefined ? DEFAULTS[key] : value;
  };

  const set = (key, value) => {
    sessionStorage.setItem(KEY, JSON.stringify({ ...stored(), [key]: typeof value === 'string' ? value.trim() : value }));
  };

  // Returning to the start of the flow (the logo) means starting over.
  const reset = () => sessionStorage.removeItem(KEY);

  // People paste whatever is in the address bar; reduce it to scheme + host + instance.
  // Returns '' when it isn't a usable web address.
  const baseUrl = (raw, isRoute) => {
    let text = (raw || '').trim().replace(/^[\s"'<(]+|[\s"'>),.;]+$/g, '');
    if (!text) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
    try {
      const url = new URL(text);
      // The field asks for an https address; an http one is rejected rather than rewritten.
      if (url.protocol !== 'https:' || !url.hostname.includes('.')) return '';
      const first = url.pathname.split('/').filter(Boolean)[0];
      const origin = `https://${url.host.toLowerCase()}`;
      return first && !isRoute(first.toLowerCase()) ? `${origin}/${first}` : origin;
    } catch {
      return '';
    }
  };

  const mychartBase = (raw = get('mychartUrl')) => baseUrl(raw, (s) => MYCHART_PAGES.has(s));
  // The Interconnect server is the one behind the FHIR R4 base URL from account setup.
  const interconnectBase = (raw = ACCOUNT.fhirBaseUrl) => baseUrl(raw, (s) => INTERCONNECT_ROUTES.has(s));

  const values = () => {
    const mychart = mychartBase();
    const interconnect = interconnectBase();
    const host = mychart ? new URL(mychart).host : '';
    return {
      ...ACCOUNT,
      ...TENANT,
      mychartBase: mychart,
      interconnectBase: interconnect,
      redirectUri: mychart ? mychart + REDIRECT_SUFFIX : '',
      jwksUri: interconnect ? interconnect + JWKS_SUFFIX : '',
      // MyChart's own test workflow; it lands on OpenId?op=…&workflow=test.
      testWorkflowUrl: mychart ? `${mychart}/OpenId/testworkflow` : '',
      // One link for sign-up and recovery: signing up again resets an existing account.
      // op= is the FDI record name.
      verificationLink: mychart
        ? `${mychart}/OpenId?op=${encodeURIComponent('Imprivata MyChart Verification')}&workflow=selfsignup&redirect_domain=${host}`
        : '',
    };
  };


  const render = () => {
    const v = values();
    document.querySelectorAll('[data-bind]').forEach((el) => {
      el.textContent = v[el.dataset.bind] || '—';
    });
    document.querySelectorAll('[data-href-bind]').forEach((el) => {
      el.setAttribute('href', v[el.dataset.hrefBind] || '#');
    });

    // Hide summary lines for a workflow that was skipped, then number the stepper.
    const chosen = { account: true, enroll: get('remoteEnrollment') };
    document.querySelectorAll('[data-group]').forEach((el) => {
      el.hidden = !chosen[el.dataset.group];
    });
    // A skipped check shows on its step once the customer has moved past it; the step
    // they're on keeps its current-step look.
    const unverified = { build: get('buildUnverified'), link: get('linkUnverified') };
    document.querySelectorAll('.step-h[data-check]').forEach((el) => {
      el.classList.toggle('is-warning', Boolean(unverified[el.dataset.check]) && !el.classList.contains('is-active'));
    });

    const visible = Array.from(document.querySelectorAll('.wizard-stepper__dots .step-h')).filter((el) => !el.hidden);
    visible.forEach((el, i) => {
      el.querySelector('.step-h__circle').textContent = String(i + 1);
      el.classList.toggle('is-first', i === 0);
      el.classList.toggle('is-last', i === visible.length - 1);
    });
  };

  // Restore a previously entered value into the input, then keep storage in sync with it.
  const bind = (input, key) => {
    input.value = get(key);
    input.addEventListener('input', () => {
      set(key, input.value);
      render();
    });
  };

  document.addEventListener('DOMContentLoaded', render);

  return { get, set, reset, bind, render, values, mychartBase, interconnectBase };
})();
