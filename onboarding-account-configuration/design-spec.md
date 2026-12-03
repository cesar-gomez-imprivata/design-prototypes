# Account Configuration — Design Spec

**Audience:** Designers and stakeholders  
**Prototype:** Pure HTML/CSS/JS — no framework  
**Figma source:** [IPA — Admin Specs](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/)  
**Design system:** [IPA Design System](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/)

---

## Flow

```
EHR Selection
  → FHIR R4 URL + Test Connection
      [Testing overlay — 1.5 s]
  → Enterprise Identifier          ← success banner on arrival
  → Local Identifiers
  → Choose a Path                  ← end of flow
```

The three steps in the header stepper track progress across the flow. Steps turn green as the user completes them.

---

## Pages

### 1 — EHR Selection
**File:** `pages/account-configuration.html`  
**Figma:** [node 12246:1167](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-1167)  
**Stepper:** Step 1 active · Steps 2–3 inactive

The user picks their EHR system before anything else. The selection controls the logo, default URL, and help text on the next screen.

- Two radio-style cards: **Generic** and **Epic**.
- Next button is disabled until a card is selected.
- On selection, the chosen value (`"generic"` or `"epic"`) is saved to `localStorage` so the next page can read it.
- The Generic card displays the text label "Generic" styled with `.ehr-logo-display__name` — no logo image.

---

### 2 — FHIR R4 Base URL
**File:** `pages/account-configuration-url.html`  
**Figma:** [node 12246:1294](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-1294)  
**Stepper:** Step 1 active · Steps 2–3 inactive  
**Breadcrumb:** `ACCOUNT CONFIGURATION › your EHR › Server Connection`

The user provides the FHIR R4 base URL for their EHR server. The page adapts to whichever EHR was selected on the previous screen.

| EHR | Logo | Default URL |
|---|---|---|
| Epic | `ehr-epic-logo.svg` (200×120 px) | `https://interconnect.example-health.org/api/FHIR/R4` |
| Generic | Text label via `.ehr-logo-display__name` | `https://launcher-dev.patientsecure.cloud/v/r4/fhir` |

**"Not sure where to find it?" panel** — both EHR variants render the same two-paragraph info panel:
- Para 1: EHR-specific guidance on where to obtain the URL.
  - *Epic:* refers to the Epic technical coordinator and links to `open.epic.com/MyApps/Endpoints`.
  - *Generic:* refers to the technical coordinator or EHR vendor and points to vendor documentation/support portal.
- Para 2 (both): "Production and non-production are separate servers. Use the non-production one, not your live server."

**Connection test flow:**
- Continue button is disabled while the URL field is empty.
**Continue button** is implemented as a `<button>` element (not an `<a>`) so JS fully controls navigation.

**Empty field behaviour:**
- While the field is focused and empty: no error state. Placeholder text shows in `--color-neutral-grey-40` (`https://interconnect.example-health.org/api/FHIR/R4`). Continue is disabled.
- On blur with empty field: error state appears — red border + "This field is mandatory".
- On typing again: error clears as soon as the field is non-empty.

**Connection test flow:**
- Continue is disabled while the URL field is empty.
- First click: **loading overlay** (hex spinner + "Testing connection…") for 1.5 s. If the URL matches the expected value, the user proceeds; otherwise a **warning banner** appears and Continue is disabled.
  - Banner title: "Connection not verified"
  - Banner body: "We couldn't confirm the connection. Check your server settings and try again to continue setup."
- After a failed attempt, Continue remains disabled until the user changes the URL to a value different from the one that was just tested — editing the field to the same string does not re-enable it.
- The banner fades out after 3 seconds. Once the user edits the URL to a new value the banner hides immediately and Continue re-enables.
- Second click with correct URL: overlay again for 1.5 s, then proceeds to the next page.
- There is no Skip button — the footer has a single Continue primary button.

---

### 3 — Enterprise Identifier
**File:** `pages/patient-identifiers.html`  
**Figma:** [node 12246:45735](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-45735)  
**Stepper:** Step 1 success · Step 2 active · Step 3 inactive  
**Breadcrumb:** `ACCOUNT CONFIGURATION › Enterprise identifier › Local identifier`

The user enters the enterprise OID that Imprivata uses to match patients.

- A **success banner** ("Connected to your FHIR server") appears straddling the top edge of the card when the page loads, then fades out after 3 seconds.
- Single field: **Enterprise OID** — pre-filled with `urn:oid: 1.2.36.146.595.217.0.1`.
- Save navigates to the Local Identifiers page.

---

### 4 — Local Identifiers
**File:** `pages/local-identifiers.html`  
**Figma:** [node 12249:45985](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-45985) · [node 12249:46544](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46544) · [node 12249:46687](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46687)  
**Stepper:** Step 1 success · Step 2 active · Step 3 inactive  
**Breadcrumb:** `ACCOUNT CONFIGURATION › Enterprise identifier › Local identifier`

The user can add MRN identifiers for Community Connect sites or affiliates that use a different numbering system. This step is optional — the user can skip ahead.

**Empty state:** The list starts empty. No fields are shown until the user clicks "Add identifier".

**Add flow:** Clicking "Add identifier" switches the page to edit mode: the two inline fields (**Name** and **Patient Identifier OID**) appear, the "Add identifier" button is replaced by a "Cancel" button, and the single primary button in the footer changes from "Next" to "Save identifier". The user edits the fields and clicks "Save identifier". The pair collapses to a summary row and the footer button returns to "Next". Clicking "Cancel" removes the unsaved row and restores the original state.

**Footer — single primary button:** Implemented as a `<button>` element (not an `<a>`) so JS fully controls navigation. There is one primary button in the footer at all times.
- **Static mode** (no row being edited): label is "Next". Clicking it shows the hex-spinner page loader for 1.5 s then navigates to Choose a Path.
- **Edit mode** (a row's fields are visible): label changes to "Save identifier". Disabled when any field is empty, has a validation error, or the values are unchanged from their last-saved state. Clicking it saves the row, collapses it to a summary row, and returns to static mode — it does **not** navigate.

**Input validation — empty field behavior:**
- While the field is **focused and empty**: no error state. The input shows a placeholder in `--color-neutral-grey-40`:
  - Name → `"Unique name"`
  - Patient Identifier OID → `"urn:oid:1.1.111"`
- On **blur** (leaving the field empty): the field transitions to error state — red border + "This field is mandatory" legend below.
- Duplicate name or OID: error shown immediately on input with a specific message ("This name is already in use" / "This OID is already in use").
- Invalid OID format (doesn't start with `urn:oid:`): error shown immediately — "Patient identifier must start with 'urn:oid:'".

**Edit / delete:** Each saved row has an edit icon and a delete icon. Clicking edit expands that row back into fields and switches the footer button to "Save identifier". All other rows' actions are disabled while any row is being edited. There is no minimum — all identifiers can be deleted.

**Limit:** Maximum of 10 local identifiers.

**Scrollable list:** The identifier list has a maximum height of `--size-identifier-list-max-height` (350 px). The scrollbar appears only when the list overflows that height (`overflow-y: auto`). When visible, the scrollbar uses the custom thin style (thumb: `--color-primary-140`, track: `--color-primary-10`).

**Text truncation:** Saved identifier rows truncate long text with an ellipsis (`…`) after one line — both the name (`.summary-row__label`) and the OID (`.summary-row__value`). The row width does not grow to accommodate long content; the `.summary-row__details` container takes remaining space with `flex: 1; min-width: 0` to allow shrinking.

**Tooltip:** Hovering the trash or edit icon shows a small tooltip above the button ("Delete" / "Edit").

**Page transition:** Clicking "Next" in static mode shows the hex-spinner page loader (full-screen, 1.5 s) before navigating.

---

### 5 — Choose a Path
**File:** `pages/select-implementation.html`  
**Figma:** [node 12249:46130](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46130)  
**Stepper:** Steps 1–2 success · Step 3 active  
**Breadcrumb:** `ACCOUNT CONFIGURATION`

The final screen of this flow. The user picks which implementation path to set up next.

Two option cards:
- **Patient Access In Person Workflows** — identifies patients at the front desk and kiosks.
- **Patient Access Remote Workflows** — lets patients verify their identity from home.

Each card has a caret button to continue and two collapsible "SelectWithGlyph" triggers. Only one trigger can be open at a time across both cards.

**In Person card triggers:**
- *"What does 'in person' mean?"* — opens a panel with a text description and tagline. No video/walkthrough element.
- *"Teams you might need"* — opens a chip list: Epic Access Security, Epic Cadence, Epic Client System Admins (ECSA), Epic Prelude, Epic HIM, Epic Interoperability.

**Remote card triggers:**
- *"What does 'remote' mean?"* — opens a panel with a text description and tagline. No video/walkthrough element.
- *"Teams you might need"* — opens the same chip list as the In Person card (Epic Access Security, Epic Cadence, Epic Client System Admins (ECSA), Epic Prelude, Epic HIM, Epic Interoperability).

This is the last page — no further navigation is wired up.

---

## Component States

### Step Indicator

| State | Meaning | Circle | Connecting line | Label |
|---|---|---|---|---|
| Default | Not yet reached | `--color-imp-blue-20` bg | `--color-imp-blue-20` | `--color-neutral-grey-40` |
| Active | Current step | `--color-imp-blue-100` bg | `--color-imp-blue-100` | black |
| Success | Completed | `--color-success-100` bg | `--color-success-100` | `--color-neutral-grey-50` |

---

### Banner Alert (success)

Positioned so it straddles the top edge of the card — half above the card, half below — using `position: absolute; top: 0; transform: translate(-50%, -50%)` inside a 900 px stack wrapper.

- Width: 600 px.
- Visible on page load, fades out after 3 seconds (0.5 s opacity transition).

---

### SelectWithGlyph

Inline trigger that toggles open/closed. Only one can be open at a time.

| State | Text color | Icon | Border | Background |
|---|---|---|---|---|
| Default | `#2C3F57` | `icon-caret-down-blue.svg` | none | none |
| Hover | `#808C9A` | `icon-caret-down-muted.svg` | none | none |
| Active (open) | `#2C3F57` | `icon-caret-up-blue.svg` | 3 px `#00A2C7` | white |
| Disabled | `#808C9A` | `icon-caret-down-muted.svg` | none | none |

The active state adds a 3 px teal border and 3 px inner padding. The element grows from 193×28 px (default) to 205×40 px (active) — a `margin: -6px` compensation keeps the surrounding layout stable.

---

### Tooltip

Appears above the triggering icon on hover or focus. Disappears when the cursor leaves or focus moves away.

- Background: `--color-imp-blue-100` (`#2C3F57`)
- Text: white, `--typography-body-md`
- Arrow pointing downward toward the trigger
- Does not appear while the button is disabled

---

### Local Identifier Row — Edit State

Two inputs side by side (MRN name + Local OID), spanning the full card width to match the Enterprise Identifier summary row above. Gap between fields: `--spacing-4` (16 px).

- The single footer primary button changes its label to "Save identifier" while any row is in edit mode, and reverts to "Next" when edit mode exits.
- "Save identifier" is disabled when a field is empty, has a validation error, or the values match the last-saved state.
- "Cancel" discards edits and collapses the row back to its saved state (or removes it if it was a new unsaved row).

---

## Design Tokens

Defined in `css/tokens.css`. All values in `css/styles.css` and JS files reference these tokens — no hardcoded values except `#00A2C7` (SelectWithGlyph active border, matches `--color-accent-focus`).

### Colors used in this flow

| Token | Hex | Used for |
|---|---|---|
| `--color-imp-blue-100` | `#2C3F57` | Card header bg, primary text, tooltip bg |
| `--color-imp-blue-60` | `#808C9A` | Muted text (hover / disabled states) |
| `--color-imp-blue-20` | `#D5D9DD` | Summary row borders, default step line |
| `--color-imp-blue-10` | `#EAECEE` | Button hover backgrounds |
| `--color-imp-blue-5` | `#F4F5F7` | Page bg, summary row bg, option card bg |
| `--color-primary-100` | `#426DA9` | Primary button |
| `--color-success-100` | `#30961F` | Success step, HIM tag, success banner border |
| `--color-accent-focus` | `#00A2C7` | SelectWithGlyph active border, focus rings |
| `--color-accent-link` | `#1474CE` | Link text, tertiary icon buttons |
| `--color-neutral-white` | `#FFFFFF` | Card body, active select bg |
| `--color-neutral-grey-80` | `#333333` | Body text |
| `--color-neutral-grey-50` | `#808080` | Secondary / muted text |
| `--color-neutral-grey-40` | — | Input placeholder text |
| `--color-error-100` | `#D7324A` | Field validation error state |

### Sizing

| Token | Value | Used for |
|---|---|---|
| `--size-identifier-list-max-height` | 350 px | Max height of the local identifier list before scrolling |

### Spacing

| Token | Value |
|---|---|
| `--spacing-1` | 4 px |
| `--spacing-2` | 8 px |
| `--spacing-3` | 12 px |
| `--spacing-4` | 16 px |
| `--spacing-5` | 20 px |
| `--spacing-6` | 24 px |
| `--spacing-7` | 32 px |
| `--spacing-8` | 40 px |

### Typography

| Token | Size / Weight / Line height |
|---|---|
| `--typography-header-h3` | 24 px · 600 · 32 px |
| `--typography-body-lg` | 18 px · 400 · 28 px |
| `--typography-body-md` | 16 px · 400 · 24 px |
| `--typography-body-md-semibold` | 16 px · 600 · 24 px |
| `--typography-body-sm` | 14 px · 400 · 20 px |
| `--typography-body-sm-semibold` | 14 px · 600 · 20 px |

All type is set in **Noto Sans**.

### Border radius

| Token | Value |
|---|---|
| `--radius-3` | 6 px |
| `--radius-4` | 8 px |
| `--radius-6` | 12 px |
| `--radius-8` | 20 px — wizard card corners |
| `--radius-full` | 9999 px — step circles, scrollbar thumb |

### Shadows

| Token | Value |
|---|---|
| `--shadow-md` | `0 2px 12px rgba(0,0,0,0.3)` — wizard card |
| `--shadow-lg` | `0 4px 16px rgba(0,0,0,0.3)` — loading overlay card |

---

## Assets

### EHR logos

| File | EHR | Dimensions |
|---|---|---|
| `ehr-epic-logo.svg` | Epic | 200×120 px |
| *(text label)* | Generic | `.ehr-logo-display__name` class — no image |

### Icons

| File | Color | Used in |
|---|---|---|
| `icon-caret-down-blue.svg` | `#2C3F57` | SelectWithGlyph — default |
| `icon-caret-down-muted.svg` | `#808C9A` | SelectWithGlyph — hover / disabled |
| `icon-caret-up-blue.svg` | `#2C3F57` | SelectWithGlyph — active (open) |
| `icon-caret-right-square.svg` | — | Option card caret button |
| `icon-plus-blue.svg` | `#1474CE` | "Add a local identifier" button |
| `icon-plus-grey.svg` | grey | "Add" button — disabled state |
| `icon-edit-blue.svg` | `#1474CE` | Identifier row edit action |
| `icon-edit-grey.svg` | grey | Identifier row edit — disabled |
| `icon-trash-blue.svg` | `#1474CE` | Identifier row delete action |
| `icon-trash-grey.svg` | grey | Identifier row delete — disabled |
| `icon-cancel-blue.svg` | `#1474CE` | Cancel button |
| `icon-check-circle-white.svg` | white | Success banner icon |
| `icon-exit.svg` | — | "Exit to dashboard" header link |

---

## Figma References

### IPA — Admin Specs

| Screen | Link |
|---|---|
| EHR selection | [node 12246:1167](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-1167) |
| FHIR R4 URL input | [node 12246:1294](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-1294) |
| Enterprise identifier | [node 12246:45735](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12246-45735) |
| Banner positioning reference | [node 12249:45944](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-45944) |
| Local identifiers — empty state | [node 12249:45985](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-45985) |
| Local identifiers — edit state | [node 12249:46544](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46544) |
| Local identifiers — saved + tooltip | [node 12249:46687](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46687) |
| Choose a path | [node 12249:46130](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12249-46130) |
| Tooltip component | [node 12251:47679](https://www.figma.com/design/lEvEisrL5jjXP4qdgRdx1Z/?node-id=12251-47679) |

### IPA Design System

| Component | Link |
|---|---|
| SelectWithGlyph — all states | [node 2612:719](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/?node-id=2612-719) |
| SelectWithGlyph — default | [node 2612:720](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/?node-id=2612-720) |
| SelectWithGlyph — active | [node 2612:728](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/?node-id=2612-728) |
| SelectWithGlyph — hover | [node 2668:389](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/?node-id=2668-389) |
| SelectWithGlyph — disabled | [node 2612:724](https://www.figma.com/design/nAFbldeA0FY3POKA1VlVrx/?node-id=2612-724) |
