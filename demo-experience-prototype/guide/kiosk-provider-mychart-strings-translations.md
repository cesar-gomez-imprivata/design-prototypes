# PSA-10551 — Strings That Still Need Work (MyChart Account Creation/Recovery, Spanish)

Scope: [PSA-10551](https://jira.imprivata.com/browse/PSA-10551). This is **not** a full reference of all MyChart strings — only the ones confirmed to be missing, wrong, or not yet surfaced. Source for translations: [Kiosk, Provider & MyChart Strings & UI Design (PatientAccess)](https://intranet.imprivata.com/pages/viewpage.action?pageId=220706836).

## 1. Missing from `es-MX.json` entirely

Confirmed by diffing `en.json` vs `es-MX.json` in `pa-patient-ui`. Not present on the wiki reference page either — needs new translation.

| Key | English | Spanish |
|---|---|---|
| `patientConsentPage.declineTitle` | "Are you sure?" | *(needs translation)* |
| `patientConsentPage.declineText` | "Your place of residence has required terms you must accept to use face for authentication. Go back to accept the terms, or return to MyChart." | *(needs translation)* |
| `patientConsentPage.goBackButton` | "Go back" | *(needs translation)* |
| `patientConsentPage.returnToMyChartButton` | "Return to MyChart" | *(needs translation)* |
| `patientConsentPage.closeWindow` | "You may close this window." | *(needs translation)* |

## 2. Translation exists on the wiki but is wrong/unclear — needs correction before use

| Key | English | Spanish translation listed on wiki | Issue |
|---|---|---|---|
| `identifyPage.identification-successful` | "Identification successful." | "Identificando al paciente..." | This is a duplicate of `identifying-patient`'s translation, not a translation of "successful." Get the correct string before using it. |

## 3. Not a string gap — a code/logic fix required

These are called out in the ticket as defects, not missing copy:

- **Capture coaching never displayed.** `identifyPage.*` strings (`look-at-camera`, `center-face-instruction`, etc.) are calculated but never rendered for returning-patient verification. Both English and Spanish values already exist — the fix is to display them, not translate them.
- **Camera errors show raw English text.** These error strings are not wired through i18n at all. They need to be identified in the camera-error code path, externalized into i18n keys, and then translated — exact strings not yet located.
- **"Link expired" screen never appears in Spanish.** The check compares against the already-translated English message instead of a stable code/key, so the Spanish string can never match. Fix the comparison; the existing Spanish string for this screen does not need to change.
- **Persona (ID-document vendor) never receives a language parameter.** Confirmed in code (`InquiryRequest.Attributes` has no `language`/`locale` field). Needs a code change to pass patient language to Persona — not a string to translate here.
- **Custom Persona wording has no Spanish version.** This copy is configured in Persona's hosted Portal (template IDs like `itmpl_...`), not in any Imprivata repo — cannot be listed here; must be authored directly in Persona's template editor.

## Open item that may change any of the above

Ticket flags an unresolved *tú* vs. *usted* register decision (current Spanish copy uses *tú*; US healthcare convention favors *usted*). Any strings translated under item 1 should wait on that decision, or be revised afterward.
