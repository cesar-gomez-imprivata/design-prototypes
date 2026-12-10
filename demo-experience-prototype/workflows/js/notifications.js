(function () {
  const bellBtn = document.querySelector('.notification-btn');
  if (!bellBtn) return;
  if (bellBtn.disabled || bellBtn.getAttribute('aria-disabled') === 'true') return;

  const POPOVER_HTML = `
    <div class="notification-popover" id="notification-popover" role="dialog" aria-labelledby="notification-popover-title" data-view="menu" hidden>
      <div class="notification-popover-header">
        <button class="notification-popover-back" id="notification-popover-back" type="button" aria-label="Back">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M10 3L5 8L10 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <h3 class="notification-popover-title" id="notification-popover-title">What's New?</h3>
        <button class="notification-popover-close" id="notification-popover-close" type="button" aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <ul class="notification-popover-list" id="notification-popover-menu">
        <li class="notification-popover-item">
          <button class="notification-popover-item-btn" id="notification-open-announcements" type="button">
            <span class="notification-popover-item-label">Announcements</span>
            <svg class="notification-popover-item-caret" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M6 3L11 8L6 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </li>
        <li class="notification-popover-item">
          <button class="notification-popover-item-btn" id="notification-open-releasenotes" type="button">
            <span class="notification-popover-item-label">Release Notes</span>
            <svg class="notification-popover-item-caret" width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M6 3L11 8L6 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </li>
      </ul>
      <ul class="notification-popover-links" id="notification-popover-announcements">
        <li><a class="notification-popover-link is-new" href="#" data-announcement="re-enrollment">Customer onboarding experience</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Endpoint tracking system</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Epic break-the-glass support</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Single photo identify to enroll</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Apple ID for IDV</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Introducing Re-enrollment!</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Self-Service MyChart Account Creation Available</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Emergency Search Available</a></li>
        <li><a class="notification-popover-link" href="#" data-announcement="re-enrollment">Remote Enrollment Available</a></li>
      </ul>
      <div class="release-notes-scroll" id="notification-popover-releasenotes">
        <article class="release-note-card">
          <p class="release-note-year">2026.7</p>
          <p class="release-note-date">JULY 25, 2026</p>
          <h4 class="release-note-title">CUSTOMER ONBOARDING EXPERIENCE</h4>
          <p class="release-note-body">Imprivata Patient Access introduces guided onboarding in the customer admin, helping teams complete setup, track progress, and collaborate across milestones. This flexible experience makes implementation clearer, faster, and easier to manage.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.6</p>
          <p class="release-note-date">JUNE 20, 2026</p>
          <h4 class="release-note-title">ENDPOINT HEALTH, DIAGNOSTICS, AND DEPLOYMENT TRACKING SYSTEM</h4>
          <p class="release-note-body">Imprivata Patient Access introduces proactive endpoint monitoring, enabling teams to view deployed clients, health status, location mapping, and rollout readiness. This enhancement helps identify issues earlier and streamline deployment troubleshooting.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.5</p>
          <p class="release-note-date">MAY 29, 2026</p>
          <h4 class="release-note-title">EPIC BREAK-THE-GLASS SUPPORT</h4>
          <p class="release-note-body">Imprivata Patient Access introduces native Break-the-Glass support for Epic, enabling providers to securely access restricted patient records without leaving the application. This streamlined workflow preserves continuity and ensures access is properly audited.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.4</p>
          <p class="release-note-date">APRIL 22, 2026</p>
          <h4 class="release-note-title">SINGLE PHOTO IDENTIFY TO ENROLL</h4>
          <p class="release-note-body">Imprivata Patient Access 2026.4 introduces single-photo identification and enrollment, enabling registrars to reuse a qualifying photo after an unsuccessful identification attempt. This streamlined workflow reduces duplicate photo capture and improves the patient experience.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.3</p>
          <p class="release-note-date">MARCH 27, 2026</p>
          <h4 class="release-note-title">APPLE DIGITAL ID FOR IDV</h4>
          <p class="release-note-body">Imprivata Patient Access introduces Apple Digital ID support, enabling eligible patients to verify their identity through Apple Wallet. This streamlined experience reduces steps, saves time, and makes remote enrollment faster and easier.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.2</p>
          <p class="release-note-date">FEBRUARY 23, 2026</p>
          <h4 class="release-note-title">RE-ENROLLMENT WITHIN THE VERIFY WORKFLOW</h4>
          <p class="release-note-body">Imprivata Patient Access 2026.2 introduces re-enrollment, enabling registrars to securely update a patient's facial biometric when authentication fails. This enhancement streamlines the registrar experience without requiring access to the admin console.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2026.1</p>
          <p class="release-note-date">JANUARY 26, 2026</p>
          <h4 class="release-note-title">REMOVE PHOTO SCORING FROM REGISTRAR UI &amp; NOTIFY REGISTRAR OF MAGIC ENROLLMENT</h4>
          <p class="release-note-body">This release delivers registrar UI enhancements that simplify feedback for photo capture and provide clearer context when a patient is enrolled using an existing Epic photo. These updates improve the registrar experience and streamline registrar workflows.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2025.12</p>
          <p class="release-note-date">DECEMBER 15, 2025</p>
          <h4 class="release-note-title">SELF-ENROLLMENT FROM THE EPIC WELCOME KIOSK, MULTI-APPOINTMENT WORKFLOW &amp; UI UPDATES</h4>
          <p class="release-note-body">Patients can now enroll into Patient Access from the Epic Welcome Kiosk. Additionally, registrars can now check patients in for multiple appointments using a single patient photo.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2025.11</p>
          <p class="release-note-date">NOVEMBER 17, 2025</p>
          <h4 class="release-note-title">SELF-SERVICE MYCHART ACCOUNT CREATION</h4>
          <p class="release-note-body">Patients can now use Imprivata Patient Access to securely create an Epic MyChart account. Patients can leverage their existing Patient Access enrollment or create a new enrollment using a government ID and selfie leveraging Imprivata's high-assurance identity verification workflows.</p>
        </article>
        <article class="release-note-card">
          <p class="release-note-year">2025.10</p>
          <p class="release-note-date">OCTOBER 20, 2025</p>
          <h4 class="release-note-title">EMERGENCY SEARCH</h4>
          <p class="release-note-body">Enables Emergency Department staff to identify unresponsive patients in exceptional circumstances using a photo of the patient's face. This feature enables fast, automated identification to improve patient safety and reduce the creation of placeholder "John Doe" records.</p>
        </article>
      </div>
    </div>
  `;

  const ANNOUNCEMENT_HTML = `
    <div class="announcement-overlay" id="announcement-overlay" hidden>
      <div class="announcement-modal" role="dialog" aria-modal="true" aria-labelledby="announcement-title">
        <button class="announcement-close" id="announcement-close" type="button" aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
        <div class="announcement-body">
          <p class="announcement-eyebrow">FEATURE ANNOUNCEMENT</p>
          <h3 class="announcement-title" id="announcement-title">Introducing Guided onboarding!</h3>
          <p class="announcement-lede"><a class="announcement-inline-link" href="#">Imprivata Patient Access</a> announces: Guided Onboarding.</p>
          <p class="announcement-copy">Guided onboarding within the customer admin walks administrators through the required setup steps for MyChart Account Access and Patient Access at Time of Service. The experience tracks progress across users and sessions, clearly displays completed and outstanding milestones, and supports flexible navigation to help teams coordinate implementation and confidently complete setup.</p>
          <p class="announcement-copy">To learn more about guided onboarding, check out the release <a class="announcement-inline-link" id="announcement-releasenotes-link" href="#">notes here.</a></p>
          <div class="announcement-preview">
            <img src="assets/images/guided-onboarding-preview.png" alt="Guided onboarding preview" />
          </div>
        </div>
        <div class="announcement-actions">
          <button class="btn-primary announcement-dismiss" id="announcement-dismiss" type="button">
            <span>Dismiss</span>
          </button>
        </div>
      </div>
    </div>
  `;

  bellBtn.id = bellBtn.id || 'notification-btn';
  bellBtn.setAttribute('type', 'button');
  bellBtn.setAttribute('aria-haspopup', 'dialog');
  bellBtn.setAttribute('aria-expanded', 'false');
  bellBtn.setAttribute('aria-controls', 'notification-popover');

  let popover = document.getElementById('notification-popover');
  if (!popover) {
    let wrap = bellBtn.closest('.notification-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'notification-wrap';
      bellBtn.parentNode.insertBefore(wrap, bellBtn);
      wrap.appendChild(bellBtn);
    }
    wrap.insertAdjacentHTML('beforeend', POPOVER_HTML);
    popover = document.getElementById('notification-popover');
  }

  let overlay = document.getElementById('announcement-overlay');
  if (!overlay) {
    const host = document.querySelector('.app-window') || document.body;
    host.insertAdjacentHTML('beforeend', ANNOUNCEMENT_HTML);
    overlay = document.getElementById('announcement-overlay');
  }

  const $ = (id) => document.getElementById(id);
  const on = (el, event, handler) => { if (el) el.addEventListener(event, handler); };

  const notificationBtn = bellBtn;
  const notificationPopover = popover;
  const notificationPopoverClose = $('notification-popover-close');
  const notificationPopoverBack = $('notification-popover-back');
  const notificationPopoverTitle = $('notification-popover-title');
  const openAnnouncementsBtn = $('notification-open-announcements');
  const openReleaseNotesBtn = $('notification-open-releasenotes');
  const announcementOverlay = overlay;
  const announcementClose = $('announcement-close');
  const announcementDismiss = $('announcement-dismiss');
  const announcementLinks = document.querySelectorAll('.notification-popover-link[data-announcement]');

  const NOTIFICATION_TITLES = {
    menu: "What's New?",
    announcements: 'Announcements',
    releasenotes: 'Release Notes'
  };

  function setNotificationView(view) {
    if (!notificationPopover || !notificationPopoverTitle) return;
    notificationPopover.dataset.view = view;
    notificationPopoverTitle.textContent = NOTIFICATION_TITLES[view] || NOTIFICATION_TITLES.menu;
  }

  function setNotificationOpen(open) {
    if (!notificationPopover) return;
    if (open && window.__closeCameraMenu) window.__closeCameraMenu();
    if (open) setNotificationView('menu');
    notificationPopover.hidden = !open;
    notificationBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function closeNotificationPopover() {
    setNotificationOpen(false);
    document.removeEventListener('pointerdown', handleOutsideNotificationClick, true);
    document.removeEventListener('keydown', handleNotificationEscape, true);
  }
  window.__closeNotificationPopover = closeNotificationPopover;

  function handleOutsideNotificationClick(e) {
    if (!notificationPopover || notificationPopover.hidden) return;
    const target = e.target;
    if (notificationPopover.contains(target) || notificationBtn.contains(target)) return;
    closeNotificationPopover();
  }

  function handleNotificationEscape(e) {
    if (e.key === 'Escape') closeNotificationPopover();
  }

  on(notificationBtn, 'click', function (e) {
    e.stopPropagation();
    const isOpen = notificationPopover && !notificationPopover.hidden;
    if (isOpen) {
      closeNotificationPopover();
    } else {
      setNotificationOpen(true);
      document.addEventListener('pointerdown', handleOutsideNotificationClick, true);
      document.addEventListener('keydown', handleNotificationEscape, true);
    }
  });

  on(notificationPopoverClose, 'click', function (e) {
    e.stopPropagation();
    closeNotificationPopover();
  });

  on(openAnnouncementsBtn, 'click', function (e) {
    e.stopPropagation();
    setNotificationView('announcements');
  });

  on(openReleaseNotesBtn, 'click', function (e) {
    e.stopPropagation();
    setNotificationView('releasenotes');
  });

  on(notificationPopoverBack, 'click', function (e) {
    e.stopPropagation();
    setNotificationView('menu');
  });

  function openAnnouncement() {
    if (!announcementOverlay) return;
    closeNotificationPopover();
    announcementOverlay.hidden = false;
    document.addEventListener('keydown', handleAnnouncementEscape, true);
  }

  function closeAnnouncement() {
    if (!announcementOverlay) return;
    announcementOverlay.hidden = true;
    document.removeEventListener('keydown', handleAnnouncementEscape, true);
  }

  function handleAnnouncementEscape(e) {
    if (e.key === 'Escape') closeAnnouncement();
  }

  announcementLinks.forEach(function (link) {
    on(link, 'click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openAnnouncement();
    });
  });

  on(announcementClose, 'click', function (e) {
    e.stopPropagation();
    closeAnnouncement();
  });

  on(announcementDismiss, 'click', function (e) {
    e.stopPropagation();
    closeAnnouncement();
  });

  on($('announcement-releasenotes-link'), 'click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    closeAnnouncement();
    setNotificationOpen(true);
    setNotificationView('releasenotes');
    document.addEventListener('pointerdown', handleOutsideNotificationClick, true);
    document.addEventListener('keydown', handleNotificationEscape, true);
  });
})();
