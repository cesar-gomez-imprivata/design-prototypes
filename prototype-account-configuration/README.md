# Account Configuration — Prototype

Interactive HTML prototype for the account configuration onboarding flow.

---

## How to open it

No build step or server required. Open the entry point directly in your browser:

1. In **Finder**, navigate to this folder.
2. Double-click **`index.html`**.

That's it. The prototype runs entirely from the local file system.

> **Recommended browser:** Chrome or Safari. The prototype uses standard HTML/CSS/JS with no dependencies, but Chrome gives the most accurate rendering of the scrollbar styles.

---

## How to walk through the flow

Start from `index.html` and click **Start setup**. The full flow in order:

| Step | Page | What happens |
|---|---|---|
| 0 | `index.html` | Overview screen — click Start setup |
| 1 | `pages/account-configuration.html` | Pick Epic or Cerner |
| 2 | `pages/account-configuration-url.html` | Enter or confirm the FHIR R4 base URL, click Test connection |
| — | *(overlay)* | A 1.5-second loading animation plays |
| 3 | `pages/patient-identifiers.html` | Enter the enterprise OID, click Save |
| 4 | `pages/local-identifiers.html` | Optionally add local MRN identifiers, then click Next |
| 5 | `pages/select-implementation.html` | Choose a path — end of flow |

---

## Resetting the prototype

The EHR selection (Epic or Cerner) is stored in `localStorage`. To reset to a clean state, either:

- Reload `index.html` — the entry point clears stored state automatically on load, or
- Open DevTools → Application → Local Storage → clear the `selected-ehr` key manually.

---

## Further reading

- **[design-spec.md](design-spec.md)** — component states, design tokens, Figma references, and assets inventory.
