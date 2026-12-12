# Capability Map: Current-Tab Job Autofill

## Objective

Fork Nusy's extension to fill application forms in the user's current Chrome tab, draft truthful answers from confirmed career facts, and stop before submission.

## Safety and data contract

- Never automate final submission or navigation. Keep iCIMS résumé upload manual because its file-change handler can submit the form.
- Keep model calls off by default and gate every provider path, including secondary mappers and classifiers.
- The default workflow uses the local profile and learned answers. Keep inherited Anthropic requests off until explicit opt-in. Use ChatGPT manually, review drafts, and paste approved text into application fields. With Learn enabled, Workday records eligible answers as entered; other supported form portals, except YC's note-only flow, capture edits on submit/pagehide. New entries wait for review unless the explicit no-review setting is enabled. Options cannot add answers directly.
- Defer API-based drafting. If the user later approves it, keep `OPENAI_API_KEY` on a local companion service, never in extension storage, page code, or Git. Request optional access to `http://127.0.0.1/*` only when the user enables AI. Only the extension service worker may call a fixed loopback route; validate messages and require a separate local bearer token.
- An approved OpenAI API integration sends selected prompt context to OpenAI. API content is not used for training by default, but abuse-monitoring logs may retain content for up to 30 days. Responses `store: false` prevents application-state retention; it does not remove abuse-monitoring retention.
- Validate future model output before filling. Draft only from user-confirmed facts; leave unsupported claims blank. Respect application rules that prohibit AI-generated answers.
- Exclude job discovery, mass applications, CAPTCHA handling, and automated submission from the first release.

## Capability modules

| Module ID | Responsibility | Depends on |
|---|---|---|
| `form-safety` | Disable model calls by default; gate every model path; keep iCIMS résumé upload manual; preserve manual final submission | Existing extension |
| `manual-answer-bank` | Use local profile and learned answers; paste reviewed ChatGPT drafts into application fields; learn eligible Workday edits at answer time and other supported-form edits on submit/pagehide, excluding YC's note-only flow; review new answers by default unless no-review setting is enabled | `form-safety` |
| `portable-tests` | Verify synthetic profiles and fake ATS pages with the portable browser runner | `form-safety` |
| `optional-openai-bridge` | Future only: local service holds the API key and forwards approved requests through a fixed route, optional loopback permission, and separate local token | `form-safety`; explicit API approval |
| `truthful-drafts` | Future only: add career-neutral OpenAI drafts with factual limits, policy checks, and review markings | `optional-openai-bridge` |

Build order: `form-safety` → `portable-tests` → one supported ATS pilot using the local answer bank. Defer the OpenAI bridge until the user approves separate API billing.

## Known risks

- Upstream enables AI by default, calls Anthropic directly, and has an iCIMS résumé-upload path that can send a résumé before final application submission. Keep model calls off until the user explicitly opts in; the initial ChatGPT workflow is manual.
- ChatGPT subscriptions do not include API usage. Do not automate the consumer ChatGPT web UI; use it manually, then paste reviewed answers.
- If API drafting is later approved, OpenAI's guidance requires API keys to stay behind a backend. OpenAI API billing is separate from ChatGPT subscriptions.
- Before the portable runner, browser tests were tied to Windows PowerShell and Edge paths. The Node runner now discovers Chrome or Edge or accepts `BROWSER_PATH`; only macOS Chrome was exercised here.
- The upstream project is young. Its README reports live testing on Workday, Greenhouse, and Ashby; several other adapters rely on captured fixtures.

## Open decisions

- Choose a supported ATS for the first real-form pilot after synthetic tests pass.
- After the pilot, decide whether integrated drafting justifies separate OpenAI API billing.

## Sources

- [Nusy README](https://github.com/nusyislam/application-autofill/blob/main/README.md)
- [Nusy manifest](https://github.com/nusyislam/application-autofill/blob/main/manifest.json)
- [Nusy iCIMS upload flow](https://github.com/nusyislam/application-autofill/blob/main/shared/form.js)
- [Nusy AI defaults](https://github.com/nusyislam/application-autofill/blob/main/options.js)
- [OpenAI API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)
- [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data)
- [OpenAI billing separation](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform)
- [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

- [Chrome optional host permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Chrome extension network requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)
