# First Slice: Safe Local Autofill

## Decision

Use the fork for fast, local form filling. Use the ChatGPT subscription manually for custom drafts, then paste reviewed answers into application fields. With Learn enabled, Workday captures eligible answers as entered; other supported forms, excluding YC's note-only flow, capture eligible edits on submit or page exit. New entries wait for review unless the explicit no-review setting is enabled. Options cannot add answers directly. Do not automate ChatGPT's web UI. Defer OpenAI API integration until a pilot proves it is needed and the user approves separate API billing.

The inherited Anthropic integration is not the ChatGPT workflow. Keep it off by default, clearly label its provider and data transfer, and block every request path when its setting is off.

## Goal

Fill supported application fields from user-confirmed local profile data in the current Chrome tab. Preserve review markings and stop before the user submits.

## User flow

1. Set up the local profile, résumé, and reusable answers with synthetic tests first.
2. For tailored narrative answers, the user may draft with ChatGPT separately, review the draft, and paste approved text into the application field. With Learn enabled, Workday answers can be learned as entered; other supported forms, excluding YC's note-only flow, learn eligible edits on submit or page exit. New entries wait in Options for review unless the no-review setting is enabled.
3. On a supported ATS application page, the user starts a fill. The extension fills deterministic matches and clearly marks unknown or review-required fields.
4. On iCIMS, the user uploads the résumé manually. After any portal reload, the user starts a fresh fill. Other supported ATS résumé-upload behavior stays unchanged.
5. The user handles page navigation, resolves unknown fields, reviews every value, and submits manually.

## Scope

- Default `useAI` to `false` for new installations. Before the service worker handles any fill or model request, run a one-time migration: if the consent-version marker is absent, force `useAI=false` and persist the marker. Run the same migration from Options and the popup so their controls show migrated state. Preserve deliberate opt-in after migration.
- Enforce the migrated AI setting at the shared Anthropic request boundary and at callers. When AI is off, no model request may reach `fetch`, even if an API key remains in local storage.
- Cover every model path: question answers, drafts, YC notes, résumé prefill, experience checks, question classification, preference mapping, meaning mapping, and learning classification.
- Keep local rule filling, profile data, learned answers, deterministic résumé extraction, field outlines, stop controls, and manual review behavior.
- Skip automated résumé upload and automatic resume-parse continuation on iCIMS. Keep other iCIMS fields fillable.
- Make the offline browser fixture suite runnable on macOS Chrome without personal data, real API keys, or live ATS pages.
- Update README, privacy, setup, and UI copy to distinguish manual ChatGPT use from the optional Anthropic API path.

## Out of scope

- ChatGPT web-UI automation or automatic copying of résumé/job data to ChatGPT.
- OpenAI API bridge or any other model integration in this slice.
- Automatic next-page navigation, final submission, job discovery, bulk applications, CAPTCHA handling, or an application tracker.
- Automatic iCIMS résumé upload.

## Acceptance criteria

1. Fresh settings show AI off. If the first post-upgrade event is a fill with persisted `useAI=true` and a fake API key, migration runs before filling and provider requests; it persists AI off. Later deliberate opt-in persists.
2. With AI off and a fake API key present, all listed model paths make zero provider `fetch` calls. Local rules and profile fills still work.
3. With AI on but no API key, no provider request occurs. With AI on and a fake key, stubbed request tests still cover request parsing and error handling without network access.
4. The iCIMS regression fixture proves autofill does not set a résumé file or dispatch its submit-triggering change event. Seed the stale `aaf-icims-continue` session marker and prove reload does not start another fill. Manual upload remains available. Other ATS résumé-upload tests remain unchanged.
5. A documented Node command runs the offline regression suite on macOS using a configurable Chrome executable and isolated temporary profiles. Tests use synthetic profiles and never run `tests/live-smoke.js`.
6. User-facing copy states ChatGPT subscription use is manual; optional model requests go to Anthropic, not ChatGPT. Copy distinguishes supported résumé uploads during autofill (iCIMS upload stays manual) from final application submission.

## Parallel implementation boundaries

- **AI privacy gate:** settings migration, request guard, all model callers, UI/privacy wording, and `tests/bg-request.js`.
- **iCIMS upload safety:** shared résumé-upload helper, iCIMS adapter, and an iCIMS-only synthetic regression fixture.
- **Portable tests:** Node regression runner with configurable browser paths. Keep live API tests out of the runner.

The integrator owns the shared contract, reviews each slice, merges only after targeted tests pass, and runs the final focused checks.

## Evidence

- Upstream AI default: `options.js` (`DEFAULT_SETTINGS`).
- Secondary mapper calls can reach the Anthropic request path unless the shared request boundary checks the setting: `shared/prefmap.js`, `shared/learning.js`, `background.js`.
- iCIMS uploads submit on file change: `adapters/icims.js`; shared automation dispatches `change` in `shared/form.js`.
- Before the portable runner, browser tests were tied to Windows PowerShell and Edge paths; the Node runner now supports Chrome or Edge discovery and `BROWSER_PATH`.
- ChatGPT and API billing are separate: [OpenAI billing](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform).
- OpenAI API key guidance: [API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety).
- Chrome request and permission requirements: [network requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions).
