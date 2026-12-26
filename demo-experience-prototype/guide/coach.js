/* ============================================================================
   Guided demo coach marks - driver.

   Purely additive and purely observational, with one deliberate exception. This
   file never calls into, patches, or monkey-patches the prototype's own scripts
   (js/app.js, js/patient-tab.js, js/add-patient.js, js/login.js,
   workflows/js/{enroll,verify,identify}.js). It works out which hint to show by
   reading DOM state those scripts already produce; the apps navigate themselves
   for every real step. The exception is "Start guided flow"/"Continue guided
   flow" resuming a left-off tour: see RESUME_KEY / RESUME_SCREEN /
   notifyResumePoint() - a plain window.location.href handoff back to whichever
   HOST screen last showed a real bubble, never into an app workflow itself, plus
   (only for a patientScoped step, and only when the wrong patient tab is active)
   a call to the app's OWN public PatientTab.open() to switch tabs first - the
   exact same call the app's own tab-strip click handler makes, not a bypass of
   it. See bookmarkWrongPatient() and the click handler in buildGuideButton().

   Loaded on 11 pages via a single <script> tag (1 of them, pages/patient-created.html,
   mirror-only - no bubble or button of its own; see MIRROR_ONLY_SCREENS). The
   same file runs both in the cosmosEMR host document and inside the Patient
   Access iframe; which mode it is in is detected structurally, not by
   frame-busting checks.

   To remove the guide entirely: delete the guide/ folder and the two injected
   lines (one <link>, one <script>) from each of the 11 HTML files.

   The enroll-phase hints (steps 3, 5, 6, 7, 8, 9) address the reader as "you":
   in the self-serve evaluation experience this journey is built for, there is
   no registrar and no fictional patient — one person types their own name,
   enrolls their own face, and checks themself in, on a record that is purged
   when the session ends. #field-name and #field-last-name (pages/add-patient.html)
   start empty, so step 3's hint asks the reader to type their own first and
   last name; any name works except the reserved demo personas.
   Linda Moreno, the separate already-enrolled walk-in identified in steps 10-12,
   is deliberately left alone: she is a genuinely different record, not the
   person going through the demo, so naming her is accurate rather than a
   leftover persona. */
(function () {
  'use strict';

  var GAP = 14;   // distance from target to bubble
  var PAD = 12;   // minimum distance from the container edge
  var OFF_KEY = 'guided:off';
  var RESUME_KEY = 'guided:resume';   // JSON {screen, patientId} - see readResumeBookmark()
  var PROGRESS_KEY = 'guided:progress';   // highest step.order reached this session
  var PROOF_DISMISSED_KEY = 'guided:proofDismissed';   // see proofDismissed()/dismiss()
  var INTRO_SEEN_KEY = 'guided:introSeen';             // set once Start or Close is clicked
  var STEP2_TALK_TRACK_KEY = 'guided:step2TalkTrack';  // Talk track auto-opened at step 2
  var TT_ACTIVE_KEY = 'guided:ttActive';  // Talk track entry last shown as active

  /* ------------------------------------------------------------ mode ------ */

  /* .app-window exists only in the Patient Access documents. Deliberately NOT
     `window.parent !== window`: the structural test means a workflow page opened
     standalone in its own tab is still guided, which matters while building. */
  var container = document.querySelector('.app-window');
  var CONTAINED = !!container;

  /* Host-side only: tracks whether the workflow iframe currently open has ever
     actually earned its keep this session, i.e. whether it has EVER mirrored
     back a resumeScreen matching this host's own SCREEN (see the message
     listener in observe()). frameConfirmedOnTrack resets to false the instant
     a NEW iframe opens (see render()) and, once set true, deliberately stays
     true for the rest of that iframe's lifetime - the iframe legitimately
     sits in a busy/capturing/processing sub-state for real stretches of a
     genuine session, and re-arming on every such gap would flicker the guide
     button exactly the way keying off bubble.hidden already does elsewhere.
     Used by syncGuideButton() and the "Continue guided flow" click handler to
     tell a legitimate-but-busy workflow apart from one opened by skipping
     straight past its real prerequisites (e.g. clicking Identify from step 2
     with no patient enrolled yet) - see closeStuckWorkflowFrame(). */
  var frameWasOpen = false;
  var frameConfirmedOnTrack = false;

  /* A legitimately-opened iframe still needs real wall-clock time before it
     can EVER confirm itself: workflows/js/{enroll,verify,identify}.js each
     hold their own launching-screen up for 1000ms before running their first
     render() tick, so notifyResumePoint() cannot post the confirming message
     back until at least that long has passed. Without this grace window,
     stuckInFrame() below would read as true for that entire opening stretch
     of every legitimate workflow too, flashing "Continue guided flow" on the
     guide button for something that is not actually stuck - the bug this
     grace period exists to prevent. A GENUINELY stuck iframe (e.g. clicking
     Identify straight from step 2) never confirms at all, so it still reads
     as stuck once the grace period elapses - see stuckInFrame(). */
  var STUCK_GRACE_MS = 1300;
  var frameOpenedAt = 0;

  /* Shared by syncGuideButton() and the click handler's stuck-iframe branch,
     so both apply the exact same grace window rather than one of them
     drifting out of sync with the other. */
  function stuckInFrame() {
    return frameWasOpen && !frameConfirmedOnTrack && (Date.now() - frameOpenedAt >= STUCK_GRACE_MS);
  }

  /* Host-side only, same lifetime as frameConfirmedOnTrack: highestOrderReached()
     at the moment the currently-open iframe first opened. If the customer
     abandons it - clicks the frame's own X (.win-btn-close in
     workflows/js/{enroll,verify,identify}.js, which posts
     {source:'identify-workflow', reason:'close'} - see the message listener
     in observe()) instead of completing it - this is what PROGRESS_KEY gets
     rolled back to, undoing the advance that iframe's own steps made while
     briefly open. Without it, opening enroll from step 5, seeing step 6's
     bubble once, then closing without submitting would leave step 5
     permanently skipped by resolve()'s regression gate even though
     enrollment never actually happened. */
  var preFrameOrder = 0;

  /* CONTAINED-only: true from the moment this iframe's OWN close (X) button
     is clicked. launchWorkflow() (js/patient-tab.js) delays the actual
     frame.remove() by 350ms after that click, and this document's own
     render() keeps ticking the whole time (the 250ms safety-net interval
     alone guarantees at least one more pass) - so without this flag, that
     one extra tick re-resolves step 6/8/11 (the capture panel's own state
     hasn't changed yet, only the close was clicked), re-advances THIS
     document's PROGRESS_KEY, and relays it back to the host via
     notifyResumePoint - undoing the very rollback the host just made when it
     received this same dismiss and called resetOrderTo(). Checked first
     thing in render(), skipping everything else: there is nothing left for
     this soon-to-be-removed document to correctly compute once its own
     dismiss has fired. */
  var dismissed = false;

  /* True only while the index.html intro card is on screen, between
     showIntroCard() appending it and either of its two buttons being
     clicked. render() treats this exactly like tipsOff(): the step 1 bubble
     stays hidden, so the card gets the screen to itself rather than sharing
     it with a hint for a step the customer has not agreed to start yet.
     Never persisted - INTRO_SEEN_KEY is what survives a reload, and once
     that is set showIntroCard() returns before this is ever set again. */
  var introPending = false;

  /* Step 3 -> 4 on add-patient.html: bumped by "Got it" or by leaving a step 3
     field once name and date of birth are complete. Never persisted; it resets on every page
     load, by design. */
  var subStep = 0;

  /* workflows/identify.html never loads js/patient-tab.js, so ctx() below has no
     window.PatientTab of its own there and cannot tell whether the enroll/verify
     phase actually ran before this document opened - a customer who clicks
     Identify straight from step 2 lands here exactly the same as one who
     finished steps 3-9 first. The host page (pages/identify.html) already knows
     the real answer (it gates its own step 10 on this), so it mirrors it in via
     postMessage - see notifyWorkflowFrame() - the same cross-document channel
     already used to mirror Skip tips. Defaults to 0 (hidden) until a message
     arrives, which is the safe side: a legitimate identify session briefly shows
     no bubble for at most one 250ms tick rather than an illegitimate one showing
     a bubble it hasn't earned. */
  var mirroredEnrolledCreated = 0;

  /* Same problem, one level more specific: workflows/verify.html's own STEPS
     (step 8) must not fire just because SOME patient somewhere has biometrics -
     it has to be the one this particular verify session is actually about.
     enrolledCreated can't answer that (it's an aggregate, and is deliberately
     Linda-exclusive - see ctx() below - while a verify session can legitimately
     target Linda). The launching host page reads the real per-patient fact for
     the exact id its own iframe's src carries and mirrors THAT in - see
     notifyWorkflowFrame(). Defaults to false for the same safe-side reason as
     mirroredEnrolledCreated. */
  var mirroredVerifyPatientEnrolled = false;

  /* Same relay, for isGuidedPatientId() rather than enrollment: enroll.html
     and verify.html both carry ?patient=<id> in their own URL (see
     notifyWorkflowFrame()), but neither can look that id's record up itself -
     no window.PatientTab here - to test it. The launching host page does that
     lookup and mirrors the boolean result in. Defaults to false for the same
     safe-side reason as the two above: a legitimate session briefly shows no
     bubble for at most one tick, rather than the reserved walk-in's session
     showing one it was never scripted for. */
  var mirroredWorkflowPatientIsGuided = false;

  /* ------------------------------------------------------ screen identity -- */

  function screenKey() {
    var parts = window.location.pathname.split('/').filter(Boolean);
    var file = parts[parts.length - 1] || 'index.html';
    var dir = parts.length > 1 ? parts[parts.length - 2] : '';
    // identify.html exists in BOTH pages/ and workflows/, so the key must carry
    // the directory or the two would collide.
    return (dir === 'pages' || dir === 'workflows') ? dir + '/' + file : file;
  }

  var SCREEN = screenKey();

  /* Resuming after Skip tips can only land the customer back on a HOST page -
     navigating straight into a workflow iframe's own screen would open it
     standalone, outside the overlay that normally hosts it, and its finish
     button posts a close-message no standalone parent is listening for. So a
     step inside one of these resolves to the HOST screen that launches it -
     the same page whose own step (5, 7, or 10) has the button to reopen it -
     rather than to its own screen. Screens absent from this map (every host
     page) resolve to themselves; see RESUME_SCREEN below. */
  var IFRAME_RESUME_SCREEN = {
    'workflows/enroll.html': 'pages/patient-demographics.html',
    'workflows/enroll-v2.html': 'pages/patient-demographics.html',
    'workflows/verify.html': 'pages/patient-demographics.html',
    'workflows/identify.html': 'pages/identify.html'
  };
  var RESUME_SCREEN = IFRAME_RESUME_SCREEN[SCREEN] || SCREEN;

  /* When a progressOrder postMessage arrives while tips are off, the resume
     bookmark must still advance to the NEXT step's screen so "Continue guided
     flow" navigates to the right place. Maps completed order → next step's host
     screen and whether that step is patientScoped (needs the patient relayed). */
  var PROGRESS_NEXT_SCREEN = {
    6:  { screen: 'pages/patient-demographics.html', patientScoped: true },
    8:  { screen: 'pages/patient-schedule.html',     patientScoped: true },
    12: { screen: 'pages/patient-demographics.html', patientScoped: true }
  };

  /* Listed screens only - never the workflows/* iframe screens. There is
     exactly one of these buttons on screen at a time: it lives on the host
     page and sits above the workflow iframe (see .gd-start-btn's z-index),
     rather than a second copy being injected inside the iframe. OFF_KEY is
     sessionStorage, mirrored across documents by both the 'storage' event
     and notifyCrossFrame()'s postMessage fallback (see observe()), so
     clicking this button while the enroll workflow is open reaches the
     bubble inside that iframe too, and a "Skip tips" click inside the
     iframe reaches back out to this button - with no direct reference
     between the two documents. Declared this early so it can also widen
     the "nothing to do on this screen" bail below: pages/patient-chart-review.html
     has no bubble step of its own, but still carries the button to control
     the enroll iframe it can open. index.html sits under the itg-menubar,
     so its button needs extra bottom clearance the other screens don't
     have. */
  var GUIDE_BUTTON_SCREENS = [
    'index.html', 'pages/identify.html', 'pages/add-patient.html', 'pages/patient-demographics.html',
    'pages/patient-schedule.html', 'pages/patient-chart-review.html', 'pages/schedule.html'
  ];

  /* pages/patient-created.html has no STEPS entry and no "Start guided flow"
     button of its own, but can still open the verify workflow iframe through
     app UI the tour doesn't own - it carries the same
     #enroll-biometric-btn/#next-appointment-btn pair every other patient-chart
     page has. No bubble shows there, but it still needs to run the render loop
     long enough to mirror real state into whatever workflow iframe it opens -
     see notifyWorkflowFrame() - or that iframe's own step would wrongly stay
     gated shut for a launch that is entirely legitimate. */
  var MIRROR_ONLY_SCREENS = ['pages/patient-created.html'];

  /* --------------------------------------------------------- small helpers - */

  function q(sel) { return document.querySelector(sel); }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function hasClass(el, name) { return !!el && el.classList.contains(name); }

  function anyClass(el, names) {
    if (!el) return false;
    for (var i = 0; i < names.length; i++) {
      if (el.classList.contains(names[i])) return true;
    }
    return false;
  }

  function isVisible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    if (el.closest && el.closest('[hidden]')) return false;
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  }

  function param(name) {
    try { return new URLSearchParams(window.location.search).get(name) || ''; }
    catch (e) { return ''; }
  }

  /* Steps 5-9 narrate the create-patient persona through the enroll/verify
     arc: the first patient created with an eligible name (any first + last
     name works, Isabella Johnson included, except the
     reserved Linda Moreno / Emma (Sophia) Johnson personas). add-patient.js
     flags that record `guidedPersona` at creation; js/patient-tab.js owns the
     rule (isEligibleGuidedName / isGuidedPersona) and this file asks it
     through window.PatientTab, so the check lives in one place. Records saved
     before the flag existed still count when named Isabella Johnson.

     Linda Moreno is never eligible either way: she is baked into the markup
     already enrolled and is reserved for the identify closer (steps 10-12),
     so her tab is never the patient the enroll phase is walking through. */
  function isGuidedPatientId(pt, id) {
    if (!pt || !id || typeof pt.isGuidedPersona !== 'function') return false;
    try { return pt.isGuidedPersona(id); } catch (e) { return false; }
  }

  /* Steps 3/4 happen before a record exists at all, so there's no saved
     patient name yet to check - read the name fields on the page directly
     and require them to currently hold the pinned persona. A customer who
     types a different name can still click Create (the app doesn't care),
     it just never satisfies these two steps' when(), so no checkmark and no
     watermark advance for either. */
  /* Step 3's three mandatory inputs, in form order. */
  var STEP3_FIELDS = ['#field-name', '#field-last-name', '#field-dob'];

  /* Leaving any step 3 field once all three are complete (eligible name,
     valid date of birth, Create enabled) does what step 3's "Got it" does:
     moves the bubble on to step 4. Runs on focusout; add-patient.js already
     updates the Create button on every input, so its state is current. */
  function advanceStep3OnFieldBlur(e) {
    if (!e.target || !e.target.id || subStep !== 0) return;
    if (STEP3_FIELDS.indexOf('#' + e.target.id) === -1) return;
    var c = ctx();
    var step = resolve(c);
    if (!step || step.order !== 3 || !step.counts(c)) return;
    subStep += 1;
    schedule();
  }

  /* Name eligible for the guided flow and Create enabled (add-patient.js only
     enables it for a valid, 13+ date of birth and a non-duplicate name). */
  function isStep3Complete(c) {
    var btn = c.q('#create-btn');
    return !!btn && !btn.disabled && isGuidedNameFieldsFilled(c);
  }

  /* Step 4 -> back to step 3: on add-patient.html, before any guided patient
     exists, erasing or invalidating a mandatory field (Create disabled again)
     drops the flow back to step 3 - bubble, subStep and the Talk Track
     watermark. Moving forward again takes step 3's own rules ("Got it" or
     leaving a field once everything is filled and valid). */
  function returnToStep3IfIncomplete(c) {
    if (SCREEN !== 'pages/add-patient.html' || c.patientCount > 0) return;
    if (subStep === 0 && highestOrderReached() !== 4) return;
    if (highestOrderReached() > 4 || isStep3Complete(c)) return;
    subStep = 0;
    resetOrderTo(3);
  }

  function wasDuplicateCleared(c) {
    return !!c.q('#field-name[data-duplicate-cleared]');
  }

  function isDuplicateNameShown(c) {
    var msg = c.q('#field-name-wrap.field-error .field-error-message');
    return !!msg && /already exists/i.test(msg.textContent);
  }

  function isGuidedNameFieldsFilled(c) {
    var first = c.q('#field-name');
    var last = c.q('#field-last-name');
    if (!first || !last || !first.value.trim() || !last.value.trim()) return false;
    if (!c.pt || typeof c.pt.isEligibleGuidedName !== 'function') return false;
    return c.pt.isEligibleGuidedName(first.value + ' ' + last.value);
  }

  /* Steps 5-9 narrate ONE created patient through the enroll/verify/schedule
     arc - but isGuidedPatient alone can't tell "the" patient apart from a
     SECOND patient also named Isabella Johnson (e.g. deleted and recreated,
     or two tabs open at once). Without this, creating another patient while
     the watermark still sits at the
     just-finished step's own order (eligible per resolve()'s
     [highest, highest+1] window - necessary so a step's bubble survives its
     own multi-click sequence) re-satisfies the same when() for the new
     patient, and both the bubble and the Talk Track checkmark incorrectly
     reset for them. Pin the FIRST patient who legitimately reaches step 5
     and require every later match to be that SAME patient. */
  var GUIDED_PATIENT_KEY = 'guided:patientId';

  function pinnedGuidedPatientId() {
    try { return sessionStorage.getItem(GUIDED_PATIENT_KEY) || null; } catch (e) { return null; }
  }

  /* Write-once: never overwrites an existing pin with a different id, so a
     stale or out-of-order sync message (see notifyWorkflowFrame()) can't
     clobber the patient already locked in. */
  function pinGuidedPatientId(id) {
    if (!id) return;
    try {
      if (!sessionStorage.getItem(GUIDED_PATIENT_KEY)) sessionStorage.setItem(GUIDED_PATIENT_KEY, id);
    } catch (e) {}
  }

  /* True when `id` is allowed to drive steps 5-9's bubble: either no patient
     is pinned yet (this one becomes the pin) or `id` IS the pinned patient. */
  function isPinnedGuidedPatient(id) {
    if (!id) return false;
    var pinned = pinnedGuidedPatientId();
    if (!pinned) { pinGuidedPatientId(id); return true; }
    return pinned === id;
  }

  /* Same host-vs-iframe source as notifyResumePoint()'s own patientId read:
     a host page's activePatientId reflects whichever tab is open; an
     enroll/verify iframe has no tab of its own and resolves the patient from
     its own ?patient= query param instead. */
  function candidatePatientId(c) {
    return CONTAINED ? (param('patient') || null) : (c.activePatientId || null);
  }

  /* An iframe overlay is open over a host page. Checked frame-first and the
     frame check is authoritative: js/app.js launchIdentifyWorkflow() does NOT
     set body.workflow-open - only js/patient-tab.js launchWorkflow() does - so
     relying on the class alone would leave the step 2 bubble visible behind the
     identify overlay. */
  function frameOpen() {
    return !!q('.identify-workflow-frame') ||
           document.body.classList.contains('workflow-open');
  }

  /* .launching-screen is z-index 5, below our bubble, so without this gate the
     hint would render on top of the ~1000ms loading overlay on every workflow
     page. Driven by the app's own signal rather than a timer of ours that could
     drift against its 1000ms / 1200ms delays. */
  function ready() {
    var l = document.getElementById('launching-screen');
    return !(l && !l.hidden);
  }

  /* ------------------------------------------------------------ context ---- */

  function ctx() {
    var PT = window.PatientTab; // host pages only
    var ids = [];
    if (PT && typeof PT.getAllPatients === 'function') {
      try {
        var allPatients = PT.getAllPatients() || {};
        // Only the pinned guided persona counts - see
        // isGuidedPatientId.
        // Linda never appears here regardless: she is baked into the markup
        // and is never written to cosmosemr:patients.
        ids = Object.keys(allPatients).filter(function (id) {
          return isGuidedPatientId(PT, id);
        });
      } catch (e) { ids = []; }
    }
    var enrolled = 0;
    if (PT && typeof PT.isBiometricEnrolled === 'function') {
      for (var i = 0; i < ids.length; i++) {
        try { if (PT.isBiometricEnrolled(ids[i])) enrolled++; } catch (e) { /* ignore */ }
      }
    } else {
      enrolled = mirroredEnrolledCreated; // this document has no PatientTab of its own
    }

    var activeId = (PT && PT.getCurrentPatientId) ? PT.getCurrentPatientId() : null;
    var isGuided;
    if (PT && activeId) {
      isGuided = isGuidedPatientId(PT, activeId);
    } else if (!PT) {
      isGuided = mirroredWorkflowPatientIsGuided; // this document has no PatientTab of its own
    } else {
      isGuided = false; // a host page with no active tab at all - nobody to check
    }

    return {
      q: q,
      pt: PT || null,
      activePatientId: activeId,
      lindaId: (PT && PT.LINDA_ID) ? PT.LINDA_ID : 'linda-moreno',
      // Both count only the pinned guided persona - see the
      // ids filter above.
      patientCount: ids.length,
      // How far through the enroll phase we are. This is what tells the two
      // visits to pages/identify.html apart: 0 on the way in, >0 on the way back.
      enrolledCreated: enrolled,
      // Whether the SPECIFIC patient the currently-open verify iframe targets
      // (not just "someone, somewhere") is really enrolled - see
      // mirroredVerifyPatientEnrolled above and notifyWorkflowFrame() below.
      verifyPatientEnrolled: mirroredVerifyPatientEnrolled,
      // Whether the patient in play is one steps 5-8 narrate - see
      // isGuidedPatientId. True for the active patient on a host page, or
      // mirrored in for whichever patient an enroll/verify iframe targets.
      isGuidedPatient: isGuided,
      mode: param('mode')
    };
  }

  /* --------------------------------------------------------- the step table - */

  /* 'emergency' is deliberately absent, for the same reason 'verified' is
     absent from VERIFY_BUSY below: it is a settled mode, not an in-flight
     transient. Step 11's copy now walks the customer through turning
     Emergency Search on, so the hint has to survive the toggle - listing it
     here would make the instructions vanish the instant they were followed. */
  var IDENTIFY_BUSY = ['processing', 'updating-photo'];
  /* 'capturing'/'processing' are deliberately absent: auto-capture runs with
     no click, so step 6 must keep matching through it or the host marks the
     frame stuck and enables "Continue guided flow". */
  var ENROLL_BUSY = ['submit', 'final'];
  /* 'capturing'/'processing' are deliberately absent, same as ENROLL_BUSY:
     verify auto-captures right after its 1s launch screen, so step 8 must keep
     matching through it or the host marks the frame stuck (STUCK_GRACE_MS)
     and enables "Continue guided flow" until verification finishes. The
     bubble stays hidden meanwhile because #done-btn is display:none until
     'verified'. 'verified' is absent too: it is the settled state where
     #done-btn waits to be clicked. */
  var VERIFY_BUSY = ['submit'];

  function identContent() { return q('.identify-content'); }
  function panel() { return q('#capture-panel'); }

  /* identify.js splits its capture state across two elements: showCapturing()
     puts 'capturing' on #identify-video ~1.5s before .identify-content ever gets
     'processing'. Checking only .identify-content leaves a window where neither
     element looks busy, and the bubble sits over a live capture. */
  function identifyBusy() {
    return anyClass(identContent(), IDENTIFY_BUSY) ||
           anyClass(q('#identify-video'), ['capturing', 'processing']);
  }

  /* Which of step 11's two controls is the live primary action. Keyed on the
     button rather than the DOB field because the two paths through this screen
     disagree about the field: typing a valid date enables Capture, but turning
     Emergency Search on CLEARS #dob-input and enables Capture anyway
     (identify.js setEmergencySwitch/updateValidity). A DOB-length test would
     keep pointing at an empty field that is no longer the thing to use.
     identifyBusy() already excludes the in-flight states, so a disabled button
     here only ever means "the date is not usable yet". */
  function identifyCaptureReady() {
    var btn = q('#capture-btn');
    return !!btn && !btn.disabled;
  }

  var STEPS = [

    /* -- 1 ------------------------------------------------- index.html ----- */
    {
      screen: 'index.html',
      eyebrow: 'Phase one: Enroll',
      title: 'Step 1 &middot; Sign in',
      // Narrative position, independent of array order or screen - see
      // resolve()'s regression gate and PROGRESS_KEY. Never shown again
      // once a HIGHER order has been reached this session.
      order: 1,
      target: '#tap-card-btn',
      place: 'right',
      // The hexagon is a clip-path polygon, so a rounded rect around its
      // bounding box would frame empty background at four corners. It is also a
      // 200x174 white shape on a dark blue screen; it needs no help.
      ring: false,
      when: function (c) {
        var btn = c.q('#tap-card-btn');
        var pnl = c.q('#itg-login-panel');
        // Hide once the hex reads "reading...", before the 1200ms navigation.
        // Also hide while the username panel is open: login.js closes that panel
        // on focusout, so the bubble must not be there to be clicked.
        return btn && !btn.classList.contains('tapping') &&
               (!pnl || pnl.hidden || !pnl.classList.contains('is-open'));
      },
      body: 'Click to simulate a badge tap and sign in.'
    },

    /* -- 2, 10 ----------------------------------- pages/identify.html ------ */
    /* This screen is visited twice: on the way in to create a patient, and on the
       way back for the identify closer. enrolledCreated tells them apart - it is
       0 until the enroll phase finishes, and the two predicates cannot both hold. */
    {
      screen: ['pages/identify.html', 'pages/schedule.html'],
      eyebrow: 'Phase one: Enroll',
      title: 'Step 2 &middot; Add a patient',
      order: 2,
      target: '#tab-add-patient',
      place: 'below',
      ring: true,
      when: function (c) { return c.patientCount === 0; },
      body: 'Click <strong>Add patient</strong>.<br>' +
            'You are creating a new patient the way a registrar would for someone new to ' +
            'your organization.'
    },
    {
      screen: 'pages/identify.html',
      eyebrow: 'Phase three: Identify',
      title: 'Step 10 &middot; Search by face',
      order: 10,
      target: '#identify-btn',
      place: 'below',
      ring: true,
      when: function (c) { return c.enrolledCreated > 0; },
      body: 'Click <strong>Identify</strong>.<br>' +
            'With no appointment scheduled, Identify searches across the entire enrolled ' +
            'population (1:N).'
    },

    /* -- 11, 12 ------------------------------- workflows/identify.html ----- */
    /* Step 11 tracks the primary action dynamically - DOB input first, then
       Capture once the DOB is settled. Merged into one bubble (same as steps 6
       and 8) so the copy stays on screen through the whole interaction. */
    {
      screen: 'workflows/identify.html',
      eyebrow: 'Phase three: Identify',
      title: 'Step 11 &middot; Narrow, then confirm',
      order: 11,
      target: function () {
        return identifyCaptureReady() ? '#capture-btn' : '#dob-input';
      },
      place: 'below',
      forceLeft: function () {
        return identifyCaptureReady() ? 530 : 40;
      },
      ring: true,
      // Sequence gate: without this, clicking Identify straight from step 2
      // (before any patient is enrolled) would show this step out of order.
      // See mirroredEnrolledCreated above.
      when: function (c) {
        return c.enrolledCreated > 0 &&
               !identifyBusy() &&
               !hasClass(identContent(), 'final');
      },
      body: 'Type the date of birth shown on the patient&rsquo;s chart, then click ' +
            '<strong>Capture</strong>.<br>' +
            'The date of birth narrows the search, and the face match confirms the record.<br>' +
            '<strong>Optional: Emergency Search</strong>. Toggle <strong>Emergency Search</strong> ' +
            'on, confirm the prompt, and capture without entering a date of birth. This is for ' +
            'Emergency Department staff identifying an unresponsive patient who cannot provide ' +
            'one, so the patient can be matched to their real record instead of a placeholder ' +
            '&ldquo;Jane or John Doe&rdquo;. Close your eyes as you capture the photo to try it out.'
    },
    {
      screen: 'workflows/identify.html',
      eyebrow: 'Phase three: Identify',
      title: 'Step 12 &middot; Open the chart',
      order: 12,
      target: '.identify-open-patient',
      // Right, not below: there is no room below inside the identify window,
      // so 'below' flipped above and covered the match photos.
      place: 'right',
      ring: true,
      when: function (c) { return c.enrolledCreated > 0 && hasClass(identContent(), 'final'); },
      body: 'Click <strong>Open patient.</strong><br>' +
            'The patient&rsquo;s chart opens and registration carries on as normal.<br>' +
            'The patient arrived with no appointment and nothing in hand, and the correct ' +
            'record was pulled up.'
    },

    /* -- 5, 7, proof ----------------- pages/patient-demographics.html ------ */
    /* Three hints share this one URL. The predicates are provably disjoint: 5 and
       7 require not-Linda and differ on #enroll-biometric-btn.disabled, and the
       proof card requires Linda, who is only ever reached by the identify closer
       at the very end. */
    {
      screen: 'pages/patient-demographics.html',
      eyebrow: 'Phase one: Enroll',
      title: 'Step 5 &middot; Start the enrollment',
      order: 5,
      target: '#enroll-biometric-btn',
      place: 'right',
      ring: true,
      // Tied to a SPECIFIC patient's chart, unlike most steps - see
      // notifyResumePoint() and patientScoped's other use below.
      patientScoped: true,
      // Only follows the pinned guided persona's tab - see
      // isGuidedPatientId.
      when: function (c) {
        var enroll = c.q('#enroll-biometric-btn');
        return c.activePatientId !== c.lindaId && c.isGuidedPatient && enroll && !enroll.disabled &&
               isPinnedGuidedPatient(candidatePatientId(c));
      },
      body: 'On the chart that opens, click <strong>Enroll biometric.</strong>'
    },
    {
      screen: 'pages/patient-demographics.html',
      // First step of phase two, so the phase block carries the hand-off
      // sentence from the enroll phase as well as the phase label.
      eyebrow: 'Phase two: Verify<br>' +
               '<span class="gd-eyebrow-note">The patient now has a face on file. Next, check ' +
               'in for an appointment.</span>',
      title: 'Step 7 &middot; Start a visit',
      order: 7,
      target: '#next-appointment-btn',
      place: 'right',
      ring: true,
      patientScoped: true,
      when: function (c) {
        var enroll = c.q('#enroll-biometric-btn');
        var next = c.q('#next-appointment-btn');
        // #next-appointment-btn is visible as soon as a patient tab is active
        // (renderNextAppointmentButton() in js/patient-tab.js), so this step
        // still gates on enroll.disabled itself to land only once biometrics
        // are actually enrolled. The !next.disabled guard means we show
        // nothing rather than point at a dead button when there are no
        // appointments left.
        return c.activePatientId !== c.lindaId && c.isGuidedPatient &&
               enroll && enroll.disabled &&
               next && !next.hidden && !next.disabled &&
               isPinnedGuidedPatient(candidatePatientId(c));
      },
      body: 'Click <strong>Check-in for next visit</strong>.<br>' +
            'You are simulating a return visit, and signing in using <strong>Verify</strong>.'
    },
    {
      /* The closer's landing screen. enrolledCreated alone is NOT enough to
         gate this - it goes true the moment step 6 (enroll) finishes and
         stays true for the rest of the session, so a customer who is only
         as far as, say, step 7 and switches to Linda's patient tab would
         otherwise land straight on this card with verify/schedule/identify
         (8-12) never having happened. order:13 puts it through resolve()'s
         own [highest, highest+1] window (same fix as step 10's - see
         resolve()'s comment): eligible only once step 12 has genuinely been
         reached, never earlier just because SOME enrollment happened. */
      screen: 'pages/patient-demographics.html',
      kind: 'proof',
      order: 13,
      when: function (c) {
        return c.activePatientId === c.lindaId && c.enrolledCreated > 0;
      }
    },

    /* -- 3, 4 --------------------------------- pages/add-patient.html ------ */
    {
      screen: 'pages/add-patient.html',
      eyebrow: 'Phase one: Enroll',
      title: 'Step 3 &middot; Enter name and date of birth',
      order: 3,
      // Points at Date of birth from below, so the bubble sits under the
      // three mandatory inputs instead of over the date of birth row.
      target: '#field-dob',
      place: 'below',
      ring: true,
      // One ring spanning the three mandatory inputs, matching the instruction.
      ringAround: STEP3_FIELDS,
      next: 'Got it',
      // "Got it" only once it can lead somewhere: names and a valid date of
      // birth entered and Create enabled - the same test as counts().
      showNext: function (c) { return isStep3Complete(c); },
      when: function (c) {
        var btn = c.q('#create-btn');
        // Stays up while the user edits the name, so the hint doesn't vanish
        // mid-typing; counts() below still decides whether the step is reached.
        // Gives way to the "already exists" aside for a duplicate name.
        return subStep === 0 && !!btn && !isDuplicateNameShown(c);
      },
      counts: function (c) { return isStep3Complete(c); },
      body: 'Type the first name, last name, and date of birth.'
    },
    {
      screen: 'pages/add-patient.html',
      eyebrow: 'Phase one: Enroll',
      title: 'Step 4 &middot; Create the record',
      order: 4,
      target: '#create-btn',
      place: 'above',
      ring: true,
      // subStep alone can't tell step 4 apart from a fresh page load: it is
      // deliberately NOT persisted (see its own declaration), so navigating
      // away and back - e.g. "Continue guided flow" resuming to this exact
      // bookmark - reloads the document with subStep back at 0, even though
      // the customer had already clicked "Got it" on step 3 in the visit
      // that got bookmarked. highestOrderReached() carries that fact across
      // the reload where subStep can't; resolve()'s own regression gate
      // already keeps this from misfiring on an unrelated later visit (any
      // highest past 4 excludes order 4 before when() is ever called).
      when: function (c) {
        var btn = c.q('#create-btn');
        return (subStep >= 1 || highestOrderReached() >= 4) && btn && !btn.disabled && isGuidedNameFieldsFilled(c);
      },
      body: 'Click <strong>Create</strong>.<br>' +
            'The record saves the way it does today, and is usable before any biometric ' +
            'is captured.'
    },
    {
      // Aside for a name that already belongs to an existing patient: typed,
      // or restored into the fields by the browser on back/forward (which
      // add-patient.js blanks on load). Indifferent to which name collided.
      screen: 'pages/add-patient.html',
      // No step line on purpose: this is a courtesy aside, not a numbered
      // step (see notifyResumePoint()'s "ordered steps only" note), so it
      // carries the phase label alone and render() stands the divider down.
      eyebrow: 'Phase one: Enroll',
      // Still step 3 for the Talk track while it shows, so the sidebar
      // doesn't drop back to step 2 for a duplicate name. Display only.
      talkTrackOrder: 3,
      // Same spot as step 3: under Date of birth, so the bubble leaves both
      // name inputs free to edit. The ring marks just the names to change.
      target: '#field-dob',
      place: 'below',
      ring: true,
      ringAround: ['#field-name', '#field-last-name'],
      // Two real duplicate signals only - an empty or partial name also
      // disables Create, so the button state alone would claim a patient
      // exists when none does:
      //  - add-patient.js cleared a prefilled name that already exists
      //    (data-duplicate-cleared, dropped once the user types), or
      //  - the page is showing its own "already exists" name error.
      // Having no `order`, resolve()'s regression gate never excludes this
      // step, so it is gated explicitly to the guided flow (before the
      // step 13 closer).
      when: function (c) {
        return (wasDuplicateCleared(c) || isDuplicateNameShown(c)) && highestOrderReached() < 13;
      },
      body: function (c) {
        return wasDuplicateCleared(c)
          ? 'This patient already exists, so the form cleared itself. Enter a different name ' +
            'to create another record, or use the patient tabs above to go back.'
          : 'This patient already exists. Enter a different name to create another record, ' +
            'or use the patient tabs above to go back.';
      }
    },

    /* -- 6 ---------------------- workflows/enroll.html + enroll-v2.html ---- */
    /* enroll-v2.html is byte-identical to enroll.html apart from 8 lines of
       patient data, so all element ids match and one definition covers both.
       Nothing matches the 'final' state on purpose - see the note in render(). */
    /* enroll.js captures automatically, so the only action to point at is
       Submit while the photo is under review. */
    {
      screen: ['workflows/enroll.html', 'workflows/enroll-v2.html'],
      eyebrow: 'Phase one: Enroll',
      title: 'Step 6 &middot; Capture and submit',
      order: 6,
      target: '#submit-btn',
      // Right-hand button of the Recapture/Submit pair, so drop below it.
      place: 'below',
      ring: true,
      // Tied to a SPECIFIC patient (read from this iframe's own ?patient=,
      // same as verify - see notifyResumePoint()), not just this screen.
      patientScoped: true,
      // Only follows the pinned guided persona - see
      // isGuidedPatientId and mirroredWorkflowPatientIsGuided.
      when: function (c) {
        if (c.mode === 'update-photo') return false;
        if (!c.isGuidedPatient) return false;
        if (!isPinnedGuidedPatient(candidatePatientId(c))) return false;
        var p = panel();
        /* Also matches during the auto-capture countdown so the host sees this
           frame as on track; the bubble stays hidden until #submit-btn shows.
           Clicking Submit swaps capture-end for 'submit', which ends the hint. */
        return p && !p.hidden && !anyClass(p, ENROLL_BUSY);
      },
      body: 'The enrollment photo is captured <strong>automatically</strong>. Check it, then click ' +
            '<strong>Submit</strong>.<br>' +
            'Once the enrollment photo is captured, the patient can use their face to sign ' +
            'in for all future visits.'
    },

    /* -- 8 ------------------------------------- workflows/verify.html ------ */
    /* verify.js captures automatically (idle -> capturing -> processing ->
       verified), so the only action to point at is Done once verified. */
    {
      screen: 'workflows/verify.html',
      eyebrow: 'Phase two: Verify',
      title: 'Step 8 &middot; Verify and finish',
      order: 8,
      target: '#done-btn',
      place: 'below',
      ring: true,
      // Sequence gate: without this, opening this iframe for a patient who was
      // never actually enrolled (e.g. pages/schedule.html's ungated "Check in"
      // rows) would show this step anyway. See mirroredVerifyPatientEnrolled.
      // Also tied to a SPECIFIC patient for resume purposes - see patientScoped.
      patientScoped: true,
      when: function (c) {
        if (c.mode === 'update-photo') return false;
        if (!c.verifyPatientEnrolled) return false;
        if (!c.isGuidedPatient) return false;
        if (!isPinnedGuidedPatient(candidatePatientId(c))) return false;
        var p = panel();
        /* Also matches during the auto-capture countdown so the host sees this
           frame as on track; the bubble stays hidden until #done-btn shows.
           The hint ends when the iframe closes on Done. */
        return p && !p.hidden && !anyClass(p, VERIFY_BUSY);
      },
      body: 'The photo is captured <strong>automatically</strong>. Click <strong>Done</strong>. ' +
            'Verified in a couple of seconds against the one photo on file for this patient.'
    },

    /* -- 9 ---------------------------- pages/patient-schedule.html --------- */
    /* Where patient-tab.js navigates itself after verify. The appointment row is
       now Completed, which is part of the proof, so this hint points at the left
       rail rather than covering the schedule. */
    {
      screen: 'pages/patient-schedule.html',
      // Step 9 opens phase three. The eyebrow carries the phase label in bold
      // followed by a normal-weight handoff sentence, matching the Figma spec
      // which uses two lines inside one phase text block.
      eyebrow: 'Phase three: Identify<br>' +
               '<span class="gd-eyebrow-note">Verify works for a patient with an appointment. ' +
               'Now we will simulate a patient who arrives without one.</span>',
      title: 'Step 9 &middot; Switch to Identify',
      order: 9,
      target: '#tab-identify',
      place: 'right',
      ring: true,
      // Same reasoning as steps 5/7: this narrates Isabella's own just-completed
      // visit specifically, not "whichever patient happens to be active" -
      // enrolledCreated is an aggregate, so a third patient's tab could
      // otherwise satisfy it purely because ISABELLA, elsewhere, is enrolled.
      patientScoped: true,
      when: function (c) {
        return c.activePatientId !== c.lindaId && c.isGuidedPatient && c.enrolledCreated > 0 &&
               isPinnedGuidedPatient(candidatePatientId(c));
      },
      body: 'Click the <strong>Identify</strong> icon in the left rail.'
    }
  ];

  function matchesScreen(step) {
    if (Array.isArray(step.screen)) return step.screen.indexOf(SCREEN) !== -1;
    return step.screen === SCREEN;
  }

  var SCREEN_STEPS = STEPS.filter(matchesScreen);

  // Nothing to do on this screen - no bubble step, not one of the screens
  // that carries the "Start guided flow" button, and not one that still
  // needs to mirror state into a workflow iframe it can open.
  if (!SCREEN_STEPS.length && GUIDE_BUTTON_SCREENS.indexOf(SCREEN) === -1 &&
      MIRROR_ONLY_SCREENS.indexOf(SCREEN) === -1) return;

  function resolve(c) {
    var highest = highestOrderReached();
    for (var i = 0; i < SCREEN_STEPS.length; i++) {
      var s = SCREEN_STEPS[i];
      /* An ordered step is only eligible while its order sits in
         [highest, highest+1] - already-passed (order < highest, the
         regression case) and not-yet-unlocked (order > highest+1, the
         skip-ahead case) are both excluded by the same check. The skip-ahead
         half matters because several steps' own `when()` checks an AGGREGATE
         fact rather than "did the immediately preceding step actually
         happen" - step 10's `enrolledCreated > 0` has been true ever since
         step 6, long before steps 7-9 (verify, schedule) ever ran, so without
         this a customer sitting on step 7's bubble who wanders to
         pages/identify.html would see step 10 fire early, exactly as if
         they'd already finished verifying. Unordered entries (the
         add-patient "already exists" fallback, the proof card) are exempt by
         design - see their own declarations - and always fall through to
         their own when(). */
      if (typeof s.order === 'number' && (s.order < highest || s.order > highest + 1)) continue;
      try { if (s.when(c)) return s; } catch (e) { /* a missing node just means no match */ }
    }
    return null;
  }

  /* -------------------------------------------------------------- DOM ------ */

  var bubble, ring, bodyEl, eyebrowEl, titleEl, dividerEl, nextEl, skipEl;
  var proofBuilt = false;

  /* Session-persisted, unlike proofBuilt: the closer's card is a one-time
     moment, and switching to another patient tab and back is a full page
     reload of this document (a fresh coach.js instance, proofBuilt reset to
     false) - without reading this back from sessionStorage the demo would
     have no memory of "already closed" and would rebuild the card from
     scratch the moment resolve() matches Linda's chart again. */
  function proofDismissed() {
    try { return sessionStorage.getItem(PROOF_DISMISSED_KEY) === '1'; } catch (e) { return false; }
  }

  /* Shared by dismiss() (closing the card live) and render()'s proof branch
     (a fresh page load that lands here already dismissed) - both need the
     same "demo's over, offer a restart" button, forced active rather than
     synced from tipsOff() since from here it means "restart the demo", not
     "reopen tips". */
  function showDismissedGuideButton() {
    if (!guideBtn) return;
    guideBtn.hidden = false;
    guideBtn.disabled = false;
    guideBtnIcon.src = ASSET_PREFIX + 'icon-guided-flow.svg';
  }

  function build() {
    bubble = document.createElement('div');
    bubble.className = 'gd-bubble' + (CONTAINED ? ' gd-contained' : '');
    bubble.setAttribute('role', 'note');
    bubble.setAttribute('aria-live', 'polite');
    bubble.hidden = true;
    bubble.innerHTML =
      '<p class="gd-eyebrow"></p>' +
      '<p class="gd-title"></p>' +
      '<hr class="gd-divider">' +
      '<p class="gd-body"></p>' +
      '<div class="gd-actions">' +
        '<button class="gd-skip" type="button">Skip tips</button>' +
        '<button class="gd-next" type="button" hidden></button>' +
      '</div>';

    ring = document.createElement('div');
    ring.className = 'gd-ring' + (CONTAINED ? ' gd-contained' : '');
    ring.setAttribute('aria-hidden', 'true');
    ring.hidden = true;

    var host = CONTAINED ? container : document.body;
    host.appendChild(ring);
    host.appendChild(bubble);

    eyebrowEl = bubble.querySelector('.gd-eyebrow');
    titleEl = bubble.querySelector('.gd-title');
    dividerEl = bubble.querySelector('.gd-divider');
    bodyEl = bubble.querySelector('.gd-body');
    nextEl = bubble.querySelector('.gd-next');
    skipEl = bubble.querySelector('.gd-skip');

    /* One line, three hazards defused without touching app code: login.js closes
       #itg-login-panel on focusout, add-patient.js handleNameBlur() steals focus
       to #create-btn, and identify.js revalidates on #dob-input blur. Stopping
       mousedown's default prevents the bubble ever taking focus, while click
       still fires normally on its buttons. */
    bubble.addEventListener('mousedown', function (e) { e.preventDefault(); });

    skipEl.addEventListener('click', function () {
      try { sessionStorage.setItem(OFF_KEY, '1'); } catch (e) {}
      notifyCrossFrame('1');
      animateOutAndHide();
    });

    nextEl.addEventListener('click', function () {
      subStep += 1;
      // Moving on to step 4 (Create): drop focus from the step 3 field the
      // user was typing in, usually Date of birth. subStep is already bumped,
      // so the resulting focusout does not re-trigger the step 3 advance.
      var active = document.activeElement;
      if (active && active.id && STEP3_FIELDS.indexOf('#' + active.id) !== -1) active.blur();
      schedule();
    });
  }

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  /* Skip tips is the one dismissal a person actually clicked, so it plays the
     bubble's own entrance animation in reverse rather than vanishing instantly.
     animatingOut holds off the render loop's own hideAll() calls (the 250ms
     interval, resize, etc. all fire while this is in flight) so nothing yanks
     [hidden] onto the bubble mid-animation and cuts it short. */
  var animatingOut = false;

  function animateOutAndHide() {
    if (!bubble || bubble.hidden || prefersReducedMotion()) { hideAll(); return; }
    animatingOut = true;
    bubble.classList.add('gd-closing');
    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      bubble.removeEventListener('animationend', done);
      bubble.classList.remove('gd-closing');
      animatingOut = false;
      hideAll();
    }
    bubble.addEventListener('animationend', done);
    window.setTimeout(done, 220); // safety net in case animationend never fires
  }

  function hideAll() {
    if (animatingOut) return;
    if (bubble) bubble.hidden = true;
    if (ring) ring.hidden = true;
    markRingTarget(null);
    // Reverses the one place that hides the button outright (showProof(),
    // the closer) - every other caller of hideAll() wants the button
    // present, just possibly disabled, so this is the right default.
    if (guideBtn) guideBtn.hidden = false;
    syncGuideButton();
  }

  function tipsOff() {
    try { return sessionStorage.getItem(OFF_KEY) === '1'; } catch (e) { return false; }
  }

  /* Bookmarks { screen, patientId } as "where the customer left off", every
     render tick a real step is actually shown - which, since render() bails
     out on tipsOff() before ever reaching that call site, means this
     naturally stops updating the instant Skip tips is clicked and freezes on
     the last bubble they actually saw. "Start guided flow" reads it back to
     decide whether it needs to navigate - and which patient tab to switch to
     - before resuming; see the click handler in buildGuideButton().

     patientId is only ever populated for step.patientScoped steps (5, 7, and
     their mapped iframe equivalents 6, 8) - cosmosEMR's "active tab" is a
     single global pointer (js/patient-tab.js), not part of the URL, so two
     patients' demographics charts are otherwise indistinguishable by SCREEN
     alone. Left null for every other step deliberately: those don't depend
     on which patient (if any) happens to be active, and bookmarking one
     anyway would force a pointless tab-switch on resume.

     Only ever a host-page WRITE to sessionStorage: an iframe document mirrors
     its own RESUME_SCREEN (already the mapped HOST screen, not its own) up via
     postMessage rather than sessionStorage, for the identical file:// reason
     notifyCrossFrame() does. Its own patient id comes from its OWN ?patient=
     query param (enroll.html/verify.html both carry one - see
     js/patient-tab.js's buildEnrollUrl()/launchVerifyWorkflow()), not from any
     host coordination - identify.html carries none, correctly, since none of
     its steps are patientScoped.

     Ordered steps only: an unordered entry (the add-patient "this patient
     already exists" fallback is the one that exists today - see its own
     declaration) is a courtesy aside, not real progress, and is deliberately
     exempt from resolve()'s regression gate for that reason - it must stay
     reachable no matter how far along the customer is. Bookmarking it here
     would silently overwrite a real, ordered bookmark (e.g. step 5's) with
     one "Continue guided flow" could never usefully resume to, since the
     fallback's own screen would just show the SAME fallback again on return
     - which is exactly what was happening before this guard existed: create
     Isabella (step 5 bookmarked), revisit add-patient.html to create a second
     patient, and the fallback firing there (Isabella's default-prefilled name
     collides with the still-showing "Isabella"/"Johnson" field values)
     clobbered the step 5 bookmark before the customer had even finished
     creating patient two. */
  function notifyResumePoint(step, c) {
    if (typeof step.order !== 'number') return;
    var patientId = null;
    if (step.patientScoped) {
      patientId = CONTAINED ? (param('patient') || null) : (c.activePatientId || null);
    }

    if (CONTAINED) {
      try {
        if (window.parent && window.parent !== window) {
          // progressOrder relays THIS document's own markOrderReached() call
          // (render() makes it right after this one) back to the host, whose
          // own sessionStorage is otherwise a separate store under file:// -
          // see PROGRESS_KEY's declaration. Without this, closing the iframe
          // and returning to the host would leave the host still thinking
          // the highest step reached is whatever it was BEFORE the iframe
          // opened.
          window.parent.postMessage(
            {
              source: 'gd-coach', resumeScreen: RESUME_SCREEN, resumePatientId: patientId,
              progressOrder: (typeof step.order === 'number' ? step.order : null)
            }, '*');
        }
      } catch (e) {}
    } else {
      try {
        sessionStorage.setItem(RESUME_KEY, JSON.stringify({ screen: SCREEN, patientId: patientId }));
      } catch (e) {}
    }
  }

  /* Safe read-back for the bookmark above. Returns null for anything that
     isn't a well-formed { screen, patientId } object - a missing key, a
     stale plain-string value from before this shape existed, or JSON.parse
     throwing on corrupt storage - so every caller can treat "no bookmark" and
     "malformed bookmark" identically without its own try/catch. */
  function readResumeBookmark() {
    var raw = null;
    try { raw = sessionStorage.getItem(RESUME_KEY); } catch (e) {}
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.screen === 'string') return parsed;
    } catch (e) {}
    return null;
  }

  /* Converts a screen key (e.g. 'pages/identify.html', always relative to the
     app root - see screenKey()) into an href relative to THIS document, the
     same directory-depth test ASSET_PREFIX below already uses. */
  function screenHref(targetScreen) {
    return (SCREEN.indexOf('/') === -1 ? '' : '../') + targetScreen;
  }

  /* null on any screen that never loads js/patient-tab.js (index.html,
     pages/identify.html, pages/add-patient.html) - every caller already
     treats null as "can't tell, assume no mismatch" rather than a mismatch
     in itself. */
  function currentActivePatientId() {
    return (window.PatientTab && window.PatientTab.getCurrentPatientId) ?
      window.PatientTab.getCurrentPatientId() : null;
  }

  /* True only when the bookmark names a patientScoped step's patient AND we
     can read a current one AND they disagree - e.g. the step 5 bubble was on
     Isabella's chart, but Linda's tab is active now. Both sides silently
     stay uninformative (null) for every non-patientScoped bookmark, so this
     is always false for those regardless of which tab is active. */
  function bookmarkWrongPatient(bookmark) {
    var current = currentActivePatientId();
    return !!(bookmark && bookmark.patientId && current && bookmark.patientId !== current);
  }

  /* Once a step is done, its own screen must not show it - or any earlier
     step - again this session, even if the customer navigates back to it (a
     browser back button, or a nav tab that happens to lead there): the DOM
     resets to whatever that screen's OWN state looks like on a fresh visit,
     which is indistinguishable from never having done it. PROGRESS_KEY is the
     one thing that ISN'T DOM state - a plain "highest step.order reached"
     watermark - so resolve() can tell the two apart. Reset only by an actual
     browser reload (js/reload-guard.js already clears ALL of sessionStorage
     on one) or an explicit restart (restartDemo() does the same) - both
     pre-existing, blanket clears this deliberately piggybacks on rather than
     duplicating with a THIRD reset path of its own. */
  function highestOrderReached() {
    var raw = null;
    try { raw = sessionStorage.getItem(PROGRESS_KEY); } catch (e) {}
    var n = raw ? parseInt(raw, 10) : 0;
    return isFinite(n) ? n : 0;
  }

  /* Local write only - never broadcasts on its own. The two places progress
     actually needs to cross a document boundary (host -> newly (re)opened
     iframe, and iframe -> host once a real step shows inside it) already have
     their own well-timed messages - notifyWorkflowFrame() and
     notifyResumePoint() - so this just piggybacks progressOrder onto those
     rather than adding a third, independently-timed broadcast that could race
     them. The receiving side's message listener calls this same function,
     which is what keeps that path a plain "raise the watermark" write too. */
  function markOrderReached(order) {
    if (typeof order !== 'number' || order <= highestOrderReached()) return;
    try { sessionStorage.setItem(PROGRESS_KEY, String(order)); } catch (e) {}
  }

  /* Unlike markOrderReached(), this LOWERS the watermark - used only to undo
     an abandoned iframe's own advance (see preFrameOrder's declaration).
     Guarded the same way: writes nothing for a non-number, and (unlike
     markOrderReached) writes nothing if order is not actually LOWER than the
     current value either, since by the time the close message arrives some
     other, unrelated advance could conceivably have already happened. */
  function resetOrderTo(order) {
    if (typeof order !== 'number' || order >= highestOrderReached()) return;
    try { sessionStorage.setItem(PROGRESS_KEY, String(order)); } catch (e) {}
  }

  /* ------------------------------------------------------- talk track ---- */

  /* The right-sidebar "Talk track" panel (pages/patient-demographics.html,
     patient-schedule.html, patient-chart-review.html, patient-created.html)
     ships as static markup - 12 identical entries, always in their default
     grey state, with no notion of progress at all. This paints it to match
     PROGRESS_KEY: the highest step reached is "active" (white card, navy
     badge, step number), every earlier step is "checked" (blue badge,
     checkmark), everything after is left untouched in its default state.
     PROGRESS_KEY can reach 13 (the proof card's own order - see render()),
     one past the last real entry: since none of the 12 rendered elements has
     n===13, the loop below simply never assigns "active" to anything once
     the whole journey (including step 12) is done, leaving all 12 "checked"
     instead of step 12 staying lit forever as if still in progress.

     Read directly from highestOrderReached() rather than gated behind
     tipsOff(), unlike the bubble: the Talk Track is a passive progress
     record the registrar can glance at any time, not narration. Clicking
     Skip tips must not blank or reset it - it keeps showing whichever step
     was last active, exactly as PROGRESS_KEY already left it, since this
     function only ever READS that number and this call site sits ahead of
     render()'s own tipsOff() bail. It flips to "checked" the next time
     PROGRESS_KEY actually advances - which, same as the bubble, requires
     tips to be back on (either "Continue guided flow" or a fresh Skip),
     since markOrderReached() is only ever called from render()'s normal
     path, past that same bail. */
  function ensureTalkTrackAugmented(panel) {
    if (panel.getAttribute('data-gd-augmented')) return;
    panel.setAttribute('data-gd-augmented', '1');
    var badges = panel.querySelectorAll('.talk-track-badge');
    for (var i = 0; i < badges.length; i++) {
      var badge = badges[i];
      var num = (badge.textContent || '').trim();
      badge.textContent = '';

      var numberEl = document.createElement('span');
      numberEl.className = 'talk-track-badge-number';
      numberEl.textContent = num;

      var checkEl = document.createElement('img');
      checkEl.className = 'talk-track-badge-check';
      checkEl.alt = '';
      checkEl.src = ASSET_PREFIX + 'icon-talk-track-check.svg';

      badge.appendChild(numberEl);
      badge.appendChild(checkEl);
    }
  }

  /* Centres activeEl in the actual browser viewport, not in panel's own
     bounding box - those are NOT the same thing here. .chart-sidebar sits in
     a flex ROW with align-items:stretch next to .chart-middle, so it always
     stretches to match whichever sibling's CONTENT is taller; on any chart
     page long enough to make the page itself scroll (patient-demographics.html
     routinely is), the sidebar - and this panel inside it - ends up far
     taller than window.innerHeight, with a big chunk of its own box
     rendered below the fold. Targeting panelRect's centre in that case
     lands the "centred" step ~300px below the middle of the actual screen,
     which is the bug reported: every step from 5 on read as "centred" by
     the old panel-relative math while sitting nowhere near the visible
     centre. window.innerHeight / 2 is what a customer actually perceives as
     centre; clamping it to [panelRect.top, panelRect.bottom] keeps the
     target achievable, since no amount of internal scrolling can render
     panel content above or below where the panel's own box already sits on
     the page - the panel does not move, only its content does.

     Still setting panel.scrollTop directly, never scrollIntoView(): that
     method walks every scrollable ANCESTOR of the target, not just the
     nearest one, so on a document that itself happens to scroll it can move
     the whole page along with (or instead of) the panel. getBoundingClientRect()
     deltas are used rather than el.offsetTop, since offsetTop is relative to
     offsetParent (the nearest POSITIONED ancestor - here that is
     .chart-sidebar, not the static-positioned panel itself), which would put
     the maths in the wrong coordinate space; viewport rects need no such
     caveat and this function only ever writes panel.scrollTop, so no other
     element can move.

     Initial page load is always an instant jump (animate=false): every page
     in this app is a full navigation, so init() calls this on a freshly
     loaded, scrollTop:0 panel on EVERY page visit - an animated scroll there
     plays as a visible slide on every single navigation, not just on a
     genuine same-page step advance. Landing already-centred reads as correct
     placement instead. Subsequent same-page step advances pass animate=true
     and get a smooth scroll. */
  function centerInPanel(panel, el, animate) {
    var panelRect = panel.getBoundingClientRect();
    var elRect = el.getBoundingClientRect();
    var targetCenter = clamp(window.innerHeight / 2, panelRect.top, panelRect.bottom);
    var delta = (elRect.top + elRect.height / 2) - targetCenter;
    var target = clamp(panel.scrollTop + delta, 0, panel.scrollHeight - panel.clientHeight);
    if (animate && Math.abs(delta) > 2) {
      panel.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      panel.scrollTop = target;
    }
  }

  // The step element last centred, so a step that is STILL active on the
  // next render tick (the common case - most ticks land mid-step, not on a
  // transition) doesn't get re-centred every 250ms and fight a customer who
  // has manually scrolled the panel themselves.
  var lastScrolledTalkTrackStep = null;

  // onScreenOrder: the order of the step whose bubble is showing, or 0. The
  // active entry is the further of that and the progress watermark.
  function updateTalkTrack(onScreenOrder) {
    var panel = document.getElementById('sidebar-panel-talk-track');
    if (!panel) return;
    var steps = panel.querySelectorAll('.talk-track-step');
    if (!steps.length) return;

    ensureTalkTrackAugmented(panel);

    var active = Math.max(highestOrderReached(), onScreenOrder || 0);
    var activeEl = null;

    for (var i = 0; i < steps.length; i++) {
      var el = steps[i];
      var n = i + 1; // the 12 entries are always rendered in step order 1-12
      el.classList.remove('talk-track-step-active', 'talk-track-step-checked', 'talk-track-step-no-divider');
      if (n === active) {
        el.classList.add('talk-track-step-active');
        activeEl = el;
      } else if (n < active) {
        el.classList.add('talk-track-step-checked');
        // Per the design reference, only the checked step immediately before
        // the active one drops its divider - every other checked step keeps
        // showing one, same as an untouched default step would.
        if (n === active - 1) el.classList.add('talk-track-step-no-divider');
      }
    }

    // Keeps the container's own size untouched - centerInPanel() only ever
    // writes panel.scrollTop, never anything on the page around it.
    // Every change of active step, forward or back, scrolls smoothly to the
    // new entry. Most steps arrive with a page navigation, so on the first
    // scroll of a page the panel is first placed (instantly) on the step
    // that was active on the previous page, then scrolls from there - the
    // same movement a same-page change gets. With no change since the last
    // page (a tab switch, Talk track reopened) it simply lands in place.
    if (activeEl && activeEl !== lastScrolledTalkTrackStep) {
      var isFirstScroll = lastScrolledTalkTrackStep === null;
      lastScrolledTalkTrackStep = activeEl;
      var smooth = !prefersReducedMotion();
      if (isFirstScroll) {
        var prev = lastTalkTrackActive();
        var prevEl = prev && prev !== active ? steps[prev - 1] : null;
        if (prevEl && smooth) {
          centerInPanel(panel, prevEl, false);
          centerInPanel(panel, activeEl, true);
        } else {
          centerInPanel(panel, activeEl, false);
        }
      } else {
        centerInPanel(panel, activeEl, smooth);
      }
    }
    if (active !== lastTalkTrackActive()) {
      try { sessionStorage.setItem(TT_ACTIVE_KEY, String(active)); } catch (e) {}
    }
  }

  // The Talk track entry last shown as active, carried across page loads so
  // the next page can scroll on from it (see updateTalkTrack()).
  function lastTalkTrackActive() {
    var raw = null;
    try { raw = sessionStorage.getItem(TT_ACTIVE_KEY); } catch (e) {}
    var n = raw ? parseInt(raw, 10) : 0;
    return isFinite(n) ? n : 0;
  }

  /* sessionStorage is shared with a same-origin iframe when the app is
     served over http(s) - the 'storage' event in observe() is enough there.
     Opened as file:// instead (double-clicking the HTML rather than running
     serve.py), Chromium gives the workflow iframe its own isolated storage
     bucket even though both report origin "file://", so that channel goes
     silent. This is the same signal sent a second way: postMessage works
     regardless of storage partitioning, reaching up to a parent (if this
     document is itself the iframe) and down to a currently-open workflow
     iframe (if this document is the host), so skip/resume are visible on
     both sides under either origin scheme. offKey mirrors what was just
     written locally so the receiving side's tipsOff() agrees with the
     sender's, even though the two are, under file://, reading from
     genuinely different storage areas. */
  function notifyCrossFrame(offKey) {
    var msg = { source: 'gd-coach', offKey: offKey };
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*');
    } catch (e) {}
    try {
      var openFrame = document.querySelector('.identify-workflow-frame');
      if (openFrame && openFrame.contentWindow) openFrame.contentWindow.postMessage(msg, '*');
    } catch (e) {}
  }

  /* Mirrors real state into whichever workflow iframe is open, on every render
     tick it stays open - see mirroredEnrolledCreated and
     mirroredVerifyPatientEnrolled above for why. Piggybacks on the render
     loop's own cadence (mutation-triggered, plus the 250ms safety net) rather
     than a one-shot send on frame-open: postMessage delivers nothing if the
     iframe's message listener has not attached yet, and this way that first
     lost message just gets resent ~250ms later once it has. */
  function notifyWorkflowFrame(c) {
    var f = q('.identify-workflow-frame');
    if (!f || !f.contentWindow) return;
    // Sent every tick this iframe is open (not just once on open), so a
    // freshly (re)opened iframe - whose own sessionStorage starts this
    // document's progress at 0 regardless of how far the session has
    // actually gotten - is corrected within one 250ms tick rather than
    // momentarily allowing one of ITS OWN earlier-ordered steps to reappear.
    var msg = {
      source: 'gd-coach',
      enrolledCreated: c.enrolledCreated,
      progressOrder: highestOrderReached(),
      // See isPinnedGuidedPatient()'s declaration - the enroll/verify iframe
      // has its own isolated sessionStorage under file://, so the pin
      // established on this host page (steps 5/7/9) needs the same
      // cross-frame relay as enrolledCreated/progressOrder above.
      guidedPatientId: pinnedGuidedPatientId()
    };

    // enroll.html/enroll-v2.html and verify.html both resolve their own
    // patient purely from their OWN ?patient= query param (verify falls back
    // to its default Linda markup when absent - see workflows/js/verify.js),
    // so read the exact same src this host just handed the iframe rather than
    // trusting any page-local "current patient" notion - that can be stale,
    // or (pages/schedule.html's roster rows) not apply at all, since that
    // page isn't scoped to one active chart. identify.html carries no
    // ?patient= at all and is intentionally left out here - none of its steps
    // are patientScoped or isGuidedPatient-gated, since Identify searches
    // across every enrolled patient, not one specific one.
    var src = f.getAttribute('src') || '';
    var isVerify = src.indexOf('verify.html') !== -1;
    var isEnroll = src.indexOf('enroll.html') !== -1 || src.indexOf('enroll-v2.html') !== -1;
    if (isVerify || isEnroll) {
      var m = /[?&]patient=([^&]+)/.exec(src);
      var pid = m ? decodeURIComponent(m[1]) : c.lindaId;

      msg.workflowPatientIsGuided = isGuidedPatientId(c.pt, pid);

      if (isVerify) {
        msg.verifyPatientEnrolled = false;
        if (c.pt && typeof c.pt.isBiometricEnrolled === 'function') {
          try { msg.verifyPatientEnrolled = pid !== c.lindaId && c.pt.isBiometricEnrolled(pid); }
          catch (e) {}
        }
      }
    }

    try { f.contentWindow.postMessage(msg, '*'); } catch (e) {}
  }

  /* "Continue guided flow" when the open iframe never earned it (see
     frameConfirmedOnTrack) closes it rather than navigating anywhere - there
     is nowhere else to go, the host page IS already the right screen. Cannot
     remove the frame/overlay directly: that would skip document.body's
     'workflow-open' class and options.onClose(), leaving launchWorkflow()'s
     own state stale. Cannot forge the app's close message from here either -
     its onMessage (js/patient-tab.js) checks event.source === frame.contentWindow,
     which only the iframe's own script can produce. So this only asks; the
     iframe relays the genuine close in its own message listener (see
     observe()), and the app's real cleanup removes the frame, which the
     existing childList MutationObserver already picks up and re-renders from. */
  function closeStuckWorkflowFrame() {
    var f = q('.identify-workflow-frame');
    if (!f || !f.contentWindow) return;
    try { f.contentWindow.postMessage({ source: 'gd-coach', closeWorkflow: true }, '*'); }
    catch (e) {}
  }

  /* Same reset semantics reload-guard.js already uses, rather than
     inventing new ones. Shared by the proof card's own "Start over" and by
     "Start guided flow" once the proof card has been closed - at that
     point there is no further step on this screen for the button to
     reopen (Linda's chart matches nothing else in STEPS), so restarting
     the whole demo is the only thing left for it to usefully do. */
  function restartDemo() {
    try { sessionStorage.clear(); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    window.location.href = '../index.html';
  }

  /* ---------------------------------------------------------- positioning -- */

  /* Measured placement rather than hard-coded top/left. The Patient Access
     iframe is min(983px,95vw) x min(780px,95vh), so its internal pixel geometry
     changes with the browser window - fixed offsets would be wrong on any
     screen but the author's. Also follows .chart-wrapper's real scrolling. */
  // The area the bubble can actually be seen in, in viewport coordinates.
  // Inside a workflow iframe the container (.app-window) can be taller or
  // wider than the iframe's own viewport once the browser window shrinks,
  // so the part of the container past the viewport edge is not usable.
  function visibleBounds() {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (!CONTAINED) return { left: 0, top: 0, width: vw, height: vh };
    var c = container.getBoundingClientRect();
    var left = Math.max(c.left, 0), top = Math.max(c.top, 0);
    return { left: left, top: top,
             width: Math.max(0, Math.min(c.right, vw) - left),
             height: Math.max(0, Math.min(c.bottom, vh) - top) };
  }

  // Scroll the nearest scrolling ancestor (or the page) just enough to bring
  // an off-screen target back into view. Only called when a step first shows
  // and after a window resize - never from scroll events, so it can't fight
  // a user who scrolls away on purpose. Writes scrollTop directly rather than
  // scrollIntoView(), which would also scroll every ancestor document.
  function revealTarget(target) {
    var h = visibleBounds();
    var t = target.getBoundingClientRect();
    var room = GAP + 12 + PAD; // clearance for the ring and the arrow
    var delta = 0;
    if (t.bottom > h.top + h.height - room) delta = t.bottom - (h.top + h.height - room);
    else if (t.top < h.top + room) delta = t.top - (h.top + room);
    if (!delta) return;
    var el = target.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) break;
      el = el.parentElement;
    }
    if (!el || el === document.body || el === document.documentElement) {
      el = document.scrollingElement || document.documentElement;
    }
    el.scrollTop += delta;
  }

  function place(step, target) {
    var t = target.getBoundingClientRect();
    var h = visibleBounds();
    var b = bubble.getBoundingClientRect(); // measured AFTER text is set

    // Resolved live, like target/place: a step that follows a moving primary
    // button may want the ring on one of those buttons but not another - see
    // step 8, where verify.js already force-focus-rings #done-btn itself.
    var wantRing = typeof step.ring === 'function' ? step.ring() : step.ring;

    // The arrow tip sits flush with the target's edge (zero extra gap), which
    // is correct against a plain border. .gd-ring adds a further ~12px of
    // visual footprint beyond the target (4px padding + 8px glow spread), so
    // a ringed target needs that much more clearance or the tip pokes into
    // the glow instead of sitting just outside it.
    var gap = GAP + (wantRing ? 12 : 0);

    function at(side) {
      if (side === 'right') return [t.top, t.right + gap];
      if (side === 'left') return [t.top, t.left - gap - b.width];
      if (side === 'below') return [t.bottom + gap, t.left];
      return [t.top - gap - b.height, t.left]; // above
    }

    // How far a side overflows the visible bounds. Only the axis pointing
    // away from the target counts in full: the other axis is clamped below
    // and the arrow re-centres on the target, so it only has to be long
    // enough to hold the bubble at all.
    function overflow(side) {
      var p = at(side);
      var lo = h.left + PAD, hi = h.left + h.width - PAD;
      var top = h.top + PAD, bottom = h.top + h.height - PAD;
      var across = (side === 'right' || side === 'left')
        ? Math.max(0, b.height - (bottom - top))
        : Math.max(0, b.width - (hi - lo));
      var along = (side === 'right' || side === 'left')
        ? Math.max(0, lo - p[1]) + Math.max(0, p[1] + b.width - hi)
        : Math.max(0, top - p[0]) + Math.max(0, p[0] + b.height - bottom);
      return along + across;
    }

    var OPPOSITE = { right: 'left', left: 'right', below: 'above', above: 'below' };
    var CROSS = { right: ['below', 'above'], left: ['below', 'above'],
                  below: ['right', 'left'], above: ['right', 'left'] };
    // A step whose target moves between sub-states can want a different side
    // for each - see step 6's Capture/Submit pair. Resolved live, like when().
    var side = (typeof step.place === 'function' ? step.place() : step.place) || 'right';
    // Preferred side, then its opposite, then the two perpendicular sides.
    // When the window is too small for any of them, the side that overflows
    // least wins, so the bubble stays beside its target instead of being
    // clamped on top of it. The designed side keeps its place while it only
    // eats into the edge margin (clamping then shifts it by a few pixels).
    var order = [side, OPPOSITE[side]].concat(CROSS[side]);
    var best = side, bestOver = Infinity;
    for (var i = 0; i < order.length; i++) {
      var over = overflow(order[i]);
      if (over === 0 || (i === 0 && over <= PAD)) { best = order[i]; break; }
      if (over < bestOver) { best = order[i]; bestOver = over; }
    }
    side = best;
    var p = at(side);

    // Design override: pin the box's horizontal position instead of the
    // usual target-relative left, while the arrow-centring below still
    // points at the target's true centre. Used where the design tucks the
    // bubble toward a screen edge rather than hugging the anchor. Only for a
    // bubble above or below its target: pinned beside it, the pin would drop
    // the bubble on top of the target.
    var resolvedForceLeft = typeof step.forceLeft === 'function' ? step.forceLeft() : step.forceLeft;
    if (typeof resolvedForceLeft === 'number' && (side === 'below' || side === 'above')) {
      p[1] = resolvedForceLeft;
    }

    var top = clamp(p[0], h.top + PAD, Math.max(h.top + PAD, h.top + h.height - b.height - PAD));
    var left = clamp(p[1], h.left + PAD, Math.max(h.left + PAD, h.left + h.width - b.width - PAD));

    // The bubble and ring are positioned inside the container, so convert
    // from viewport coordinates using the container's own box (h may be
    // smaller than it - see visibleBounds()).
    var cRect = CONTAINED ? container.getBoundingClientRect() : null;
    var originTop = CONTAINED ? cRect.top : 0;
    var originLeft = CONTAINED ? cRect.left : 0;
    if (CONTAINED) { top -= originTop; left -= originLeft; }

    bubble.style.top = Math.round(top) + 'px';
    bubble.style.left = Math.round(left) + 'px';
    bubble.setAttribute('data-gd-arrow', side);

    // Keep the arrow pointing at the target's centre even after clamping.
    var centre = (side === 'right' || side === 'left')
      ? (t.top + t.height / 2) - originTop - top
      : (t.left + t.width / 2) - originLeft - left;
    var span = (side === 'right' || side === 'left') ? b.height : b.width;
    bubble.style.setProperty('--gd-arrow-offset',
      Math.round(clamp(centre, 14, Math.max(14, span - 14))) + 'px');

    if (wantRing) {
      // ringAround: optional selector list; the ring spans the union of
      // those elements instead of the bubble's target.
      var ringEls = [target];
      if (step.ringAround) {
        ringEls = step.ringAround.map(function (sel) { return document.querySelector(sel); })
                                 .filter(Boolean);
        if (!ringEls.length) ringEls = [target];
      }
      var r = ringEls.reduce(function (acc, el) {
        var e = el.getBoundingClientRect();
        return acc ? { top: Math.min(acc.top, e.top), left: Math.min(acc.left, e.left),
                       right: Math.max(acc.right, e.right), bottom: Math.max(acc.bottom, e.bottom) }
                   : { top: e.top, left: e.left, right: e.right, bottom: e.bottom };
      }, null);
      ring.style.top = Math.round(r.top - 4 - originTop) + 'px';
      ring.style.left = Math.round(r.left - 4 - originLeft) + 'px';
      ring.style.width = Math.round(r.right - r.left + 8) + 'px';
      ring.style.height = Math.round(r.bottom - r.top + 8) + 'px';
      ring.hidden = false;
      markRingTarget(ringEls);
    } else {
      ring.hidden = true;
      markRingTarget(null);
    }
  }

  // The workflow's own focus ring would draw a second border inside .gd-ring.
  var ringTargets = [];
  function markRingTarget(els) {
    els = els ? [].concat(els) : [];
    if (els.length === ringTargets.length &&
        els.every(function (el, i) { return el === ringTargets[i]; })) return;
    ringTargets.forEach(function (el) { el.classList.remove('gd-ring-target'); });
    ringTargets = els;
    els.forEach(function (el) { el.classList.add('gd-ring-target'); });
  }

  /* --------------------------------------------------------- proof point --- */

  /* -------------------------------------------------- intro card (index.html) */

  /* Shown once per session on index.html before step 1 appears. The card
     explains the three workflows and sets expectations (camera needed, data
     is purged). Start → dismiss card, tips stay on, step 1 bubble renders
     normally. Close → dismiss card and set OFF_KEY so guide button shows
     instead of the bubble. */
  function introSeen() {
    try { return sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch (e) { return false; }
  }

  function showIntroCard() {
    if (SCREEN !== 'index.html') return;
    if (introSeen()) return;
    if (tipsOff()) return;
    // Don't show over a resumed session that already passed step 1.
    if (highestOrderReached() > 0) return;
    if (readResumeBookmark()) return;

    // Dimmed like the proof card's closer (see .gd-intro-scrim). It also
    // blocks clicks, so the only two ways past the card are its own Start and
    // Close buttons - which is what keeps step 1 genuinely gated rather than
    // merely covered up.
    var scrim = document.createElement('div');
    scrim.className = 'gd-scrim gd-intro-scrim';

    var card = document.createElement('div');
    card.className = 'gd-proof gd-intro-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'gd-intro-title');
    card.innerHTML =
      '<h2 class="gd-proof-title" id="gd-intro-title">Patient Access:<br>Your Guided Walkthrough</h2>' +
      '<p class="gd-proof-body">Let\'s walk through three key Patient Access workflows on a record ' +
      'you create: <strong>enroll</strong> a face, <strong>verify</strong> a patient who has an ' +
      'appointment, and <strong>identify</strong> a patient who walks in without one.</p>' +
      '<p class="gd-proof-body">You will see what a registrar would see while checking in a patient. ' +
      'You can enroll yourself, or flip your camera around and have your coworker play the role of ' +
      'the patient.</p>' +
      '<hr class="gd-intro-divider">' +
      '<p class="gd-intro-section-title">Before you start</p>' +
      '<p class="gd-proof-body"><strong>You will need</strong> about five minutes and a working ' +
      'camera on this computer.</p>' +
      '<p class="gd-proof-body"><strong>Your data.</strong> You are working on a test patient record ' +
      'in a Patient Access sandbox. The name you type and the face you enroll are used for this walkthrough ' +
      'and are removed when your trial period ends.</p>' +
      '<p class="gd-proof-body"><strong>If you get lost,</strong> click the <strong>Guided Flow</strong> ' +
      'button to show the hints, or refresh the page to restart the demo.</p>' +
      '<div class="gd-proof-actions">' +
        '<button class="gd-intro-close gd-btn-pill gd-btn-pill--outline" type="button">Close</button>' +
        '<button class="gd-intro-start gd-btn-pill gd-btn-pill--filled" type="button">Start</button>' +
      '</div>';

    document.body.appendChild(scrim);
    document.body.appendChild(card);
    introPending = true;
    /* The guide button is deliberately left visible and un-touched here: the
       Figma reference keeps it on the page, occluded by the card. Hiding it
       would not stick anyway - render()'s introPending branch calls hideAll(),
       which un-hides the button by design. .gd-intro-scrim / .gd-intro-card
       out-rank its z-index instead, so it sits behind the card and cannot be
       clicked through the scrim. */

    function markSeen() {
      try { sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch (e) {}
      introPending = false;
      scrim.remove();
      card.remove();
    }

    card.querySelector('.gd-intro-start').addEventListener('click', function () {
      markSeen();
      // Tips stay on — render() will show step 1 on the next tick.
      schedule();
    });

    card.querySelector('.gd-intro-close').addEventListener('click', function () {
      markSeen();
      // Treat same as "skip tips": set OFF_KEY so guide button is active.
      try { sessionStorage.setItem(OFF_KEY, '1'); } catch (e) {}
      syncGuideButton();
    });
  }

  function showProof() {
    if (proofDismissed()) return;
    hideAll();
    // The closer earns its own moment - no floating chrome competing with it.
    if (guideBtn) guideBtn.hidden = true;
    if (proofBuilt) return;
    proofBuilt = true;

    var scrim = document.createElement('div');
    scrim.className = 'gd-scrim';

    var card = document.createElement('div');
    card.className = 'gd-proof';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'false');
    card.innerHTML =
      '<h2 class="gd-proof-title">Enroll Once. Use Everywhere.</h2>' +
      '<p class="gd-proof-body"><strong>Enroll</strong> once at the desk, alongside the check-in ' +
      'you already do. <strong>Verify</strong> a booked appointment against the record on file. ' +
      '<strong>Identify</strong> a walk-in who has no appointment and no ID by searching across ' +
      'enrolled patients.</p>' +
      '<hr class="gd-proof-divider">' +
      '<p class="gd-proof-section-title">Where to go from here.</p>' +
      '<p class="gd-proof-body"><strong>Run it again. Start over</strong> on the final card ' +
      'returns you to the login screen. Try another verify or identify, or enroll a ' +
      'colleague.</p>' +
      '<p class="gd-proof-body"><strong>Bring us your questions.</strong> Your Imprivata contact ' +
      'can walk through how this connects to your EMR, what your privacy and legal review will ' +
      'want to see, and what a rollout looks like on your timeline.</p>' +
      '<div class="gd-proof-actions">' +
        '<button class="gd-proof-secondary gd-btn-pill gd-btn-pill--outline" type="button">Close</button>' +
        '<button class="gd-proof-primary gd-btn-pill gd-btn-pill--filled" type="button">Start over</button>' +
      '</div>';

    document.body.appendChild(scrim);
    document.body.appendChild(card);

    function dismiss() {
      try { sessionStorage.setItem(PROOF_DISMISSED_KEY, '1'); } catch (e) {}
      scrim.hidden = true;
      card.hidden = true;
      // Once dismissed, showProof() short-circuits above and never reaches
      // hideAll() again, so this is the only remaining path back to visible.
      showDismissedGuideButton();
    }

    card.querySelector('.gd-proof-secondary').addEventListener('click', dismiss);
    scrim.addEventListener('click', dismiss);

    card.querySelector('.gd-proof-primary').addEventListener('click', restartDemo);
  }

  /* ------------------------------------------------------ start guided flow */

  var ASSET_PREFIX = (SCREEN.indexOf('/') === -1 ? 'assets/' : '../assets/') + 'icons/';
  var guideBtn, guideBtnIcon, guideBtnLabel;

  /* Whichever right-sidebar tab (Reports / Visit reports / Talk track) the
     customer last clicked is remembered per patient (js/patient-tab.js's
     SIDEBAR_TAB_MAP_KEY, keyed by patient id) - so straying onto
     "Reports" on Isabella's chart, then wandering off to another patient
     tab, leaves "Reports" sitting there for when "Continue guided flow"
     brings the customer back to her. targetPatientId is whichever patient
     the click handler is actually resuming to (the bookmark's patientId,
     when the bookmark names one) - NOT necessarily whoever's tab is active
     on the current screen right now, since bookmarkWrongPatient is exactly
     the case where those two differ.

     A real click on THIS page's own tab is only correct when the target IS
     the patient already active here: clicking runs the app's own activate()
     (js/patient-tab.js), which flips the panel immediately and persists the
     choice for whichever patient is currently active - the right outcome
     only when that happens to be targetPatientId too. Every other case
     (some other patient's chart hasn't loaded yet, or this screen has no
     such tab at all - pages/identify.html, add-patient.html, the workflow
     iframes) writes the preference directly via the exported setter instead,
     so the page being navigated TO still reads it correctly on its own
     load. */
  function activateTalkTrackTab(targetPatientId) {
    var currentId = currentActivePatientId();
    var tab = document.getElementById('sidebar-tab-talk-track');
    if (tab && (!targetPatientId || targetPatientId === currentId)) {
      tab.click();
      return;
    }
    if (window.PatientTab && window.PatientTab.setActiveSidebarTab) {
      window.PatientTab.setActiveSidebarTab('talk-track', targetPatientId || currentId);
    }
  }

  function buildGuideButton() {
    if (GUIDE_BUTTON_SCREENS.indexOf(SCREEN) === -1) return;

    guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.className = 'gd-start-btn gd-btn-pill gd-btn-pill--filled' +
      (SCREEN === 'index.html' ? ' gd-has-menubar' : '');
    guideBtn.disabled = true;

    guideBtnIcon = document.createElement('img');
    guideBtnIcon.className = 'gd-start-btn-icon';
    guideBtnIcon.alt = '';
    guideBtnIcon.src = ASSET_PREFIX + 'icon-guided-flow-disabled.svg';

    guideBtnLabel = document.createElement('span');
    guideBtnLabel.textContent = 'Start guided flow';

    guideBtn.appendChild(guideBtnIcon);
    guideBtn.appendChild(guideBtnLabel);
    document.body.appendChild(guideBtn);

    guideBtn.addEventListener('click', function () {
      if (proofDismissed()) { restartDemo(); return; }
      try { sessionStorage.removeItem(OFF_KEY); } catch (e) {}
      notifyCrossFrame(null);

      // Read before activateTalkTrackTab() below so it can target whichever
      // patient this click is actually resuming to, not just whoever's tab
      // happens to be active on the CURRENT screen - see its own comment.
      var bookmark = readResumeBookmark();
      activateTalkTrackTab(bookmark && bookmark.patientId);

      // Resume where they left off: if the last bubble they actually saw was
      // on a different screen than this one, OR the same screen but the
      // wrong patient tab (cosmosEMR's "active tab" is one global pointer,
      // not part of the URL - see bookmarkWrongPatient()), follow them back
      // there instead of just re-rendering in place, where nothing - or the
      // wrong, out-of-sequence step - might currently match. Checked BEFORE
      // the stuck-iframe case right below: navigating away destroys whatever
      // iframe is open here anyway, so closing it first would just spend one
      // click on a no-op animation and force a second click to actually get
      // back to the bookmarked step - e.g. leaving step 3 to click "Check-in
      // for next visit" elsewhere opens an equally-unearned verify iframe on
      // a DIFFERENT screen than the step 3 bookmark; closing it in place
      // would only land back on that different screen, one click short.
      if (bookmark && (bookmark.screen !== SCREEN || bookmarkWrongPatient(bookmark))) {
        // Switch back to the bookmarked patient's own tab first, exactly the
        // way the app's own tab strip does it (js/patient-tab.js's tab click
        // handler): PatientTab.open() re-asserts that tab's real name and
        // calls setActiveTabId internally - a synchronous localStorage write
        // that lands before the navigation below reads it back, the same
        // two-step sequence add-patient.js's own create flow already relies
        // on. Guarded on window.PatientTab existing: screens that never load
        // patient-tab.js (index.html, pages/identify.html, add-patient.html)
        // can still resume to a plain screen, just without a tab to restore.
        if (bookmarkWrongPatient(bookmark) && window.PatientTab && window.PatientTab.open) {
          var name = window.PatientTab.getPatientDisplayName ?
            window.PatientTab.getPatientDisplayName(bookmark.patientId) : bookmark.patientId;
          // Every patientScoped step lives on/maps to pages/patient-demographics.html
          // (steps 5, 7, 6, 8 - see the STEPS table), so that bare filename is
          // always correct here, matching how the app's own tabs store `href`.
          window.PatientTab.open(bookmark.patientId, name, 'patient-demographics.html');
        }
        window.location.href = screenHref(bookmark.screen);
        return;
      }

      // Bookmark (if any) is THIS screen, so a stuck iframe open right here
      // has nowhere to navigate to - the open iframe never showed a real
      // step this session (see frameConfirmedOnTrack). Close it in place,
      // which hands the customer straight back to whatever bubble is
      // actually correct on this screen.
      if (stuckInFrame()) {
        closeStuckWorkflowFrame();
        return;
      }

      schedule();
    });
  }

  /* Three independent reasons to offer resuming, each with its own label:
     - Skip tips was clicked (tipsOff()) - the original "Start guided flow".
     - The customer wandered to a screen other than the one RESUME_KEY last
       bookmarked - OR the same screen but the wrong patient tab active,
       for a patientScoped step (see bookmarkWrongPatient()) - with tips
       still nominally on - "Continue guided flow".
     - A workflow iframe is open right here but never earned it, and the
       grace period for it to still legitimately do so has elapsed (see
       stuckInFrame(), e.g. clicking Identify straight from step 2) - also
       "Continue guided flow".
     Deliberately NOT keyed on bubble.hidden alone for the second case: the
     bubble also hides for reasons that are NOT wandering off (mid-tap on
     #tap-card-btn, the login panel open, between-step typing), all of which
     happen without SCREEN ever changing. Comparing screens, not bubble
     visibility, is what keeps the button disabled and inert through those -
     it only offers to resume once the customer has actually left the screen
     the last real bubble was on, or opened a workflow that was never going
     to show one. */
  function syncGuideButton() {
    if (!guideBtn) return;

    var bookmark = readResumeBookmark();
    var offTrack = !!bookmark && (bookmark.screen !== SCREEN || bookmarkWrongPatient(bookmark));
    var isStuck = stuckInFrame();

    var disabled = !offTrack && !isStuck && !tipsOff();
    guideBtn.disabled = disabled;
    // Show "Continue guided flow" when: off-track, stuck iframe, OR tips were
    // skipped and there is a real bookmark to resume (i.e. the user already
    // started the guided flow before skipping tips).
    var hasPriorBookmark = !!bookmark;
    guideBtnLabel.textContent = (offTrack || isStuck || (tipsOff() && hasPriorBookmark)) ? 'Continue guided flow' : 'Start guided flow';
    guideBtnIcon.src = ASSET_PREFIX + 'icon-guided-flow' + (disabled ? '-disabled' : '') + '.svg';
  }

  /* -------------------------------------------------------------- render --- */

  function render() {
    // See dismissed's own declaration - this document has nothing left to
    // correctly compute once its own close button has been clicked.
    if (dismissed) return;

    // Tracked unconditionally, ahead of the tipsOff() bail below, so
    // frameConfirmedOnTrack reflects reality by the time a "Continue guided
    // flow" click re-enables tips and needs to already know whether this
    // iframe earned its keep. A NEW iframe opening always resets it to
    // false; see the module-level comment by its declaration.
    var frameIsOpen = !CONTAINED && frameOpen();
    if (frameIsOpen && !frameWasOpen) {
      frameConfirmedOnTrack = false;
      frameOpenedAt = Date.now();
      preFrameOrder = highestOrderReached();
      // Steps 5 and 7 both live on this page and their own target button
      // (#enroll-biometric-btn, #next-appointment-btn) is what opens this
      // very iframe - so preFrameOrder, captured a line up, is still 5 or 7
      // at exactly this instant. If the customer had wandered off to Reports
      // or Visit reports first, clicking that button should bring the
      // narration back into view rather than leaving it hidden behind a
      // tab that has nothing to do with what just happened.
      if (preFrameOrder === 5 || preFrameOrder === 7) activateTalkTrackTab();
    }
    frameWasOpen = frameIsOpen;

    // PROGRESS_KEY advances are gated on tips being on: steps are only
    // marked done after the user follows the guided sequence. The Talk
    // Track paint itself is NOT gated the same way - updateTalkTrack() only
    // ever READS highestOrderReached(), so calling it unconditionally keeps
    // the panel showing the last step actually completed (checked/active
    // badges) across every page load, including after Skip tips and across
    // switching to a different patient's chart - rather than leaving a
    // freshly loaded page's badges unpainted because this call never ran.
    // It resumes advancing from there once tips are back on (either
    // "Continue guided flow" or a fresh Skip). Painted once per tick, right
    // after the visible step is resolved below.

    var c = ctx();

    var step = null;
    if (frameIsOpen) {
      // Still mirrors its own enrolledCreated etc. in regardless of tips -
      // see notifyWorkflowFrame(). Steps 6/8/11/12 need those facts to
      // resolve at all, tips on or off.
      notifyWorkflowFrame(c);
    } else if (ready()) {
      if (c.patientCount > 0) markOrderReached(4);
      returnToStep3IfIncomplete(c);

      step = resolve(c);
      if (step) {
        // The visible step is where the user is, so it is always the resume
        // point (otherwise arriving at an empty step 3 would leave the
        // bookmark on step 2's screen and offer "Continue guided flow").
        if (step.kind !== 'proof') notifyResumePoint(step, c);
        // counts(): optional - a step can be visible without yet counting as
        // reached (step 3 shows while name and date of birth are typed).
        if (!step.counts || step.counts(c)) markOrderReached(step.order);
      }
    }

    // A step on screen is the active one in the Talk track too, even before
    // it counts as reached (step 3 while name and date of birth are still
    // being typed). Display only: PROGRESS_KEY, and so the resume point,
    // still waits for counts(). With tips off no bubble is shown, so the
    // panel keeps showing progress alone.
    var shownOrder = step ? (typeof step.order === 'number' ? step.order : step.talkTrackOrder) : null;
    var onScreenOrder = (step && step.kind !== 'proof' && !tipsOff() &&
                         typeof shownOrder === 'number') ? shownOrder : 0;
    updateTalkTrack(onScreenOrder);

    // The closer is shown regardless of Skip tips, ahead of the tipsOff()
    // bail right below: it is the demo's proof point, not a hint about one,
    // so a customer who skipped tips on step 12 and then clicks Open patient
    // still has to see how the journey paid off. showProof() is idempotent
    // (proofBuilt/proofDismissed guard it), so calling this on every tick
    // step resolves to the closer is exactly as safe as it already was.
    if (step && step.kind === 'proof') {
      // Already closed earlier this session - maybe even on a different
      // page load entirely (another patient tab, since switching tabs
      // reloads this document fresh). showProof() itself only short-circuits
      // the card; without this, a fresh load landing back on Linda's chart
      // would leave guideBtn stuck in its initial disabled state forever,
      // since nothing else on this branch ever reaches syncGuideButton().
      if (proofDismissed()) { showDismissedGuideButton(); return; }
      showProof();
      return;
    }

    // Step 1 must not appear behind the intro card - see introPending.
    if (introPending) { hideAll(); return; }

    if (tipsOff()) { hideAll(); return; }

    // A workflow iframe is open over this host page. Every workflow hint lives
    // inside that iframe's own document, so the host bubble simply stands down -
    // which is why it never needs to beat z-index 101.
    if (frameIsOpen) { hideAll(); return; }

    if (!ready()) { hideAll(); return; }

    if (!step) { hideAll(); return; }

    // Also resolved live: one step can track whichever element is currently
    // the primary action - see step 6's Capture-then-Submit target.
    var target = q(typeof step.target === 'function' ? step.target() : step.target);
    if (!isVisible(target)) { hideAll(); return; }

    eyebrowEl.innerHTML = step.eyebrow || '';
    // The one unordered step (the add-patient "already exists" aside) carries
    // no step line, so its divider stands down with it rather than drawing a
    // rule under an empty row.
    titleEl.innerHTML = step.title || '';
    titleEl.hidden = !step.title;
    dividerEl.hidden = !step.title;
    bodyEl.innerHTML = (typeof step.body === 'function' ? step.body(c) : step.body) || '';
    if (step.next && (!step.showNext || step.showNext(c))) {
      nextEl.hidden = false;
      nextEl.textContent = step.next;
    } else {
      nextEl.hidden = true;
    }

    // Steps 5 and 7 land on patient-demographics.html where Talk track is
    // the relevant sidebar content - activate it if it is not already visible
    // so the panel is always in view while the hint is on screen.
    if (step.order === 5 || step.order === 7 || step.order === 9) {
      var ttPanel = document.getElementById('sidebar-panel-talk-track');
      if (ttPanel && ttPanel.hidden) activateTalkTrackTab();
    }

    // Step 2 (schedule.html): Reports stays the default sidebar tab, except for
    // someone following the bubbles from the intro card's Start - reaching this
    // bubble opens Talk track once. Close turns tips off, so this never runs
    // for them. One-shot, so switching back to Reports isn't overridden.
    if (step.order === 2) {
      var seen = null;
      try { seen = sessionStorage.getItem(STEP2_TALK_TRACK_KEY); } catch (e) {}
      if (!seen) {
        try { sessionStorage.setItem(STEP2_TALK_TRACK_KEY, '1'); } catch (e) {}
        var ttPanel2 = document.getElementById('sidebar-panel-talk-track');
        if (ttPanel2 && ttPanel2.hidden) activateTalkTrackTab();
      }
    }

    bubble.hidden = false;   // must be laid out before it can be measured
    syncGuideButton();
    // A new step or a new target within one (step 11 moves from Date of
    // birth to Capture) gets one chance to scroll its target into view; so
    // does every window resize (see observe()).
    if (step !== lastPlacedStep || target !== lastPlacedTarget) {
      lastPlacedStep = step;
      lastPlacedTarget = target;
      revealPending = true;
    }
    if (revealPending) {
      revealPending = false;
      revealTarget(target);
    }
    place(step, target);
  }
  var lastPlacedStep = null, lastPlacedTarget = null, revealPending = false;

  /* ------------------------------------------------------------ scheduling - */

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(function () {
      pending = false;
      try { render(); } catch (e) { hideAll(); }
    });
  }

  /* ------------------------------------------------------------ observers -- */

  /* Watched because these are the elements the app's own scripts mutate to
     signal every transition in the journey. 'style' is in the filter because
     workflows/js/enroll.js writes capturePanel.style.display directly, which a
     class-only observer would miss entirely. */
  var OBSERVED = [
    '.app-window', '.identify-content', '#capture-panel', '#launching-screen',
    // #identify-video, because identify.js flags the capture there first;
    // #dob-input for its .invalid class, which is how a complete but impossible
    // date is signalled without #capture-btn changing state
    '#identify-video', '#dob-input', '#identify-final',
    '#capture-btn', '#submit-btn', '#done-btn',
    '#enroll-biometric-btn', '#next-appointment-btn', '#create-btn',
    '#itg-login-panel', '#tap-card-btn', '#left-panel'
  ];

  function observe() {
    var mo = new MutationObserver(schedule);
    OBSERVED.forEach(function (sel) {
      var el = q(sel);
      if (el) {
        mo.observe(el, {
          attributes: true,
          attributeFilter: ['class', 'hidden', 'style', 'disabled', 'aria-disabled']
        });
      }
    });
    // Catches the iframe overlay being inserted and removed.
    mo.observe(document.body, { childList: true });

    window.addEventListener('resize', function () { revealPending = true; schedule(); });
    window.addEventListener('scroll', schedule, true); // capture: .chart-wrapper scrolls
    window.addEventListener('focusin', schedule);
    window.addEventListener('focusout', advanceStep3OnFieldBlur);

    /* sessionStorage is shared with same-origin iframes, and the 'storage'
       event fires on every OTHER window sharing it the moment one of them
       writes - host and the enroll workflow iframe reach each other through
       this alone, with no direct reference between the two documents. It
       never fires on the window that made the write, which is fine: that
       window already reacted synchronously at the call site. */
    window.addEventListener('storage', schedule);

    /* Belt-and-suspenders for the case above: served over file:// instead of
       serve.py, Chromium isolates the iframe's sessionStorage from the
       host's, so 'storage' never fires between them at all. notifyCrossFrame()
       sends the same fact via postMessage, which works regardless of storage
       partitioning. Trusting event.source over event.origin here because a
       file:// origin is opaque ("null") and tells the two documents apart
       from nothing else on the page - this listener only ever acts on our
       own {source:'gd-coach'} shape either way. */
    window.addEventListener('message', function (e) {
      var data = e.data;

      // The app's OWN close signal (js/patient-tab.js's launchWorkflow()
      // listens for the very same broadcast to know when to tear the iframe
      // down) - 'close' means the customer clicked the frame's own X rather
      // than completing it. Roll this document's progress back to whatever
      // it was before this iframe opened - see preFrameOrder's declaration -
      // so the step that is genuinely still outstanding becomes eligible
      // again instead of staying skipped by resolve()'s regression gate.
      // Never fires on the iframe's own window - postMessage(msg, window.parent)
      // only ever reaches the parent, never the sender - so no CONTAINED
      // check is needed here; on a host document with no iframe currently
      // open this is simply never received at all.
      if (data && data.source === 'identify-workflow' && data.reason === 'close') {
        resetOrderTo(preFrameOrder);
        // Repaints the Talk Track (updateTalkTrack() reads this same
        // PROGRESS_KEY on every render()) immediately, rather
        // than waiting on the mutation observer to notice the iframe's own
        // delayed removal (launchWorkflow()'s 350ms teardown, js/patient-tab.js)
        // or the 250ms safety-net interval.
        schedule();
        return;
      }

      if (!data || data.source !== 'gd-coach') return;
      // 'offKey' in data, not data.offKey: notifyWorkflowFrame()'s messages
      // carry no offKey field at all, and data.offKey being merely falsy
      // (undefined) would otherwise be read as "clear it", silently un-skipping
      // anyone who had chosen Skip tips every time enrolledCreated is mirrored.
      if ('offKey' in data) {
        try {
          if (data.offKey) sessionStorage.setItem(OFF_KEY, data.offKey);
          else sessionStorage.removeItem(OFF_KEY);
        } catch (err) {}
      }
      if (typeof data.enrolledCreated === 'number') {
        mirroredEnrolledCreated = data.enrolledCreated;
      }
      // Relayed from notifyWorkflowFrame() - pinGuidedPatientId() is already
      // write-once, so this can't clobber a pin this document set itself.
      if (typeof data.guidedPatientId === 'string' && data.guidedPatientId) {
        pinGuidedPatientId(data.guidedPatientId);
      }
      if (typeof data.verifyPatientEnrolled === 'boolean') {
        mirroredVerifyPatientEnrolled = data.verifyPatientEnrolled;
      }
      if (typeof data.workflowPatientIsGuided === 'boolean') {
        mirroredWorkflowPatientIsGuided = data.workflowPatientIsGuided;
      }
      // Arrives both ways: notifyWorkflowFrame() sends the HOST's current
      // watermark down to a (re)opened iframe, notifyResumePoint() sends an
      // iframe's own advance back up to the host. markOrderReached() is a
      // plain "raise the watermark, never lower it" write either way, so
      // receiving a stale or already-known value here is always a no-op -
      // no re-broadcast loop to worry about.
      // Order 12 (the proof-card "open patient" click in workflows/identify.html)
      // is reachable the moment Identify can be launched at all - not only after
      // Isabella's enroll phase (steps 3-9) is actually done. A null patient
      // bookmark can't tell those two cases apart (see samePatient below), so
      // gate order 12 specifically on the watermark itself, tips on or off.
      var isPrematureProofOrder = data.progressOrder === 12 && highestOrderReached() < 9;
      if (typeof data.progressOrder === 'number' && !isPrematureProofOrder) {
        if (!tipsOff()) {
          // Tips are on: always advance the watermark — the guided sequence is
          // being followed, so every completed step genuinely belongs here.
          markOrderReached(data.progressOrder);
        } else {
          // Tips are off: only advance the watermark and update the resume
          // bookmark if this completion belongs to the same patient the
          // bookmark is currently tracking. A different patient's workflow
          // completing (e.g. a second patient's verify while Isabella's
          // step-5 bookmark is still pending) must NOT push the watermark
          // past Isabella's pending step or overwrite her bookmark.
          var incomingPatient = (typeof data.resumePatientId === 'string' && data.resumePatientId)
            ? data.resumePatientId : null;
          var existingBookmark = readResumeBookmark();
          var bookmarkPatient = existingBookmark ? existingBookmark.patientId : null;
          // Allow only when patient contexts are compatible:
          // - neither side locks to a patient (both null), OR
          // - both name the same patient.
          // A null incoming patient (e.g. identify flow) must NOT override a
          // patientScoped bookmark (e.g. Isabella at step 5).
          var samePatient = bookmarkPatient === incomingPatient;
          if (samePatient) {
            markOrderReached(data.progressOrder);
            var nextInfo = PROGRESS_NEXT_SCREEN[data.progressOrder];
            if (nextInfo) {
              try {
                sessionStorage.setItem(RESUME_KEY, JSON.stringify({
                  screen: nextInfo.screen,
                  patientId: nextInfo.patientScoped ? incomingPatient : null
                }));
              } catch (err) {}
            }
          }
        }
      }
      // Only ever arrives at a host window - notifyResumePoint() posts this to
      // window.parent, and only a host document is ever anyone's parent here.
      // Matching this host's OWN screen is what proves the currently-open
      // iframe has shown at least one real step this session - see
      // frameConfirmedOnTrack's declaration.
      if (typeof data.resumeScreen === 'string') {
        var incomingScreenPatient = (typeof data.resumePatientId === 'string' && data.resumePatientId)
          ? data.resumePatientId : null;
        var currentBookmark = readResumeBookmark();
        var currentBookmarkPatient = currentBookmark ? currentBookmark.patientId : null;
        // Same rule as progressOrder: null incoming must not override a
        // patientScoped bookmark. Only update when both sides match exactly.
        var screenSamePatient = currentBookmarkPatient === incomingScreenPatient;
        if (screenSamePatient) {
          var newBookmark = {
            screen: data.resumeScreen,
            patientId: incomingScreenPatient
          };
          try { sessionStorage.setItem(RESUME_KEY, JSON.stringify(newBookmark)); } catch (err) {}
        }
        if (data.resumeScreen === SCREEN) frameConfirmedOnTrack = true;
      }
      // Host -> iframe instruction from closeStuckWorkflowFrame(): relay the
      // app's OWN close signal to window.parent from inside the iframe, since
      // launchWorkflow()'s onMessage (js/patient-tab.js) only accepts a close
      // whose event.source is truly the iframe's contentWindow - the host
      // cannot forge that itself, only ask the iframe to send it genuinely.
      if (data.closeWorkflow === true && CONTAINED) {
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ source: 'identify-workflow', reason: 'close' }, '*');
          }
        } catch (err) {}
      }
      schedule();
    });

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(schedule);
      ro.observe(document.documentElement);
      if (container) ro.observe(container);
    }

    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(schedule);
    }

    // Cheap safety net for any state change neither the attribute filter nor
    // the childList observer catches. One rect measurement per tick.
    window.setInterval(schedule, 250);
  }

  /* Additive listener alongside the app's own (workflows/js/{enroll,verify,
     identify}.js already bind their own click handler on this same element,
     which actually starts the dismiss/teardown sequence - this never
     replaces or intercepts that, it only observes it) - see dismissed's own
     declaration for why this document needs to know the instant it fires. */
  function wireIframeClose() {
    if (!CONTAINED) return;
    var closeBtn = document.querySelector('.win-btn-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { dismissed = true; });
  }

  /* ---------------------------------------------------------------- init --- */

  function init() {
    if (!document.body) return;
    build();
    buildGuideButton();
    showIntroCard();
    wireIframeClose();
    observe();
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
