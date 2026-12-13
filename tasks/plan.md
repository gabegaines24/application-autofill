# Implementation Plan: Multi-Portal Application Support

## Overview

Extend Application Autofill across more ATS families without weakening existing portal behavior. Keep the shared profile/rules/learning engine, add one adapter per portal, and prove each adapter with captured fixtures before live testing. Oracle Cloud HCM is the first new portal because the current failure occurs on an Oracle Candidate Experience page.

Expansion order: Oracle Candidate Experience first, SmartRecruiters second, then Jobvite. Add other ATS variants only when real markup or a minimal reproducible fixture exposes a concrete gap.

## Implementation loop

For each portal, repeat this bounded loop:

1. Add explicit host and page guards.
2. Add a fake-data fixture that reproduces one portal surface.
3. Run the fixture on current code and record the failure.
4. Implement the smallest adapter or shared primitive that fixes it.
5. Run the focused fixture, build/package validation, and the existing regression slice.
6. Commit the slice before starting the next portal.

The loop stops at each checkpoint when a fixture still errors, a control remains incorrectly filled, or an existing portal changes unexpectedly.

## Architecture Decisions

- Keep portal-specific adapters behind the existing `AAF` adapter contract.
- Reuse `shared/form.js` for label-driven forms when native controls and stable wrappers exist.
- Add portal-specific discovery and setters only for controls the shared factory cannot safely handle.
- Match hosts explicitly in `manifest.json`; adapter detection must reject unrelated pages on the same vendor host.
- Prefer yellow/manual state over guessing when a control or question is unknown.
- Never add submit, navigation, or account-creation automation.
- Add one fixture per portal variant and compare against the existing regression corpus.

## Prioritized portal queue

| Order | Portal | Initial scope | Evidence gate |
|---|---|---|---|
| 1 | Oracle Candidate Experience | Native controls, Oracle JET controls, resume upload, section transitions | User's failing Oracle page or a faithful fixture |
| 2 | SmartRecruiters | Hosted application form, custom questions, resume upload | Captured application markup |
| 3 | Jobvite | Hosted application form, custom questions, resume upload | Captured application markup |
| 4 | Custom company forms | Only reusable patterns proven across multiple pages | Two fixtures with the same control pattern |

Do not promise portal support from host matching alone. Mark fixture-only support until live smoke testing passes.

## Task List


### Phase 1: Oracle foundation

- [x] **Task 1: Add Oracle Candidate Experience detection.**
  - Acceptance: the content script loads on Oracle Candidate Experience application routes; it does not activate on unrelated Oracle pages; existing portal entries remain unchanged.
  - Verification: manifest/build validation and a fixture that reports the detected adapter.
  - Dependencies: None.
  - Files likely touched: `manifest.json`, `adapters/oracle.js`, `tests/fixtures/oracle-detect.html`, `tests/expected.txt`.
  - Estimated scope: Small.

- [x] **Task 2: Discover Oracle application fields.**
  - Acceptance: fixture discovery returns labels, required state, field type, and current value for native text, email, phone, textarea, radio, checkbox, select, and resume controls; unrelated job-page controls are excluded.
  - Verification: focused Oracle fixture regression test.
  - Dependencies: Task 1.
  - Files likely touched: `adapters/oracle.js`, `tests/fixtures/oracle-application.html`, `tests/expected.txt`.
  - Estimated scope: Medium.

### Checkpoint: Oracle discovery

- [x] Existing portal fixtures remain unchanged.
- [x] Oracle fixture reports nonzero fields without script errors.
- [x] Unknown Oracle controls remain yellow instead of receiving guessed values.

### Phase 2: Oracle filling

- [x] **Task 3: Fill Oracle controls and resume upload.**
  - Acceptance: profile contact fields, fixed answers, textareas, native choices, Oracle JET/custom choices, and the resume file fill through the existing `AAF.setField` path; cover-letter and unrelated file controls are skipped.
  - Verification: fixture assertions cover values, selected options, file name, and no submit/navigation events.
  - Dependencies: Task 2.
  - Files likely touched: `adapters/oracle.js`, `shared/form.js` only if a reusable missing primitive is proven necessary, `tests/fixtures/oracle-application.html`.
  - Estimated scope: Medium.

- [ ] **Task 4: Support Oracle multi-step application pages.**
  - Acceptance: the adapter detects each application section after page transitions and preserves profile behavior; it does not click Next or Submit.
  - Verification: two captured section fixtures and a manual smoke test on the user’s Oracle page.
  - Dependencies: Task 3.
  - Files likely touched: `adapters/oracle.js`, `tests/fixtures/oracle-section-2.html`, `tests/expected.txt`.
  - Estimated scope: Medium.

### Checkpoint: Cross-portal regression

- [ ] Ashby, Workday, Greenhouse, Lever, Gem, iCIMS, Rippling, Workable, and YC fixtures pass unchanged.
- [ ] Oracle fixtures pass with no console errors.
- [ ] Build package includes the Oracle adapter and manifest entry.

### Phase 3: Maintainable expansion

- [x] **Task 5: Document the adapter contract and support matrix.**
  - Acceptance: README lists Oracle support status and clearly distinguishes tested versus fixture-only portals; new adapter steps are documented for future ATS additions.
  - Verification: README review and package listing check.
  - Dependencies: Task 4.
  - Files likely touched: `README.md`, `CLAUDE.md`.
  - Estimated scope: Small.

### Phase 4: Additional ATS slices

- [x] **Task 6: Add SmartRecruiters support.**
  - Acceptance: hosted SmartRecruiters application pages are detected only on application routes; native fields, custom questions, and resume upload use the shared contract; unknown controls stay yellow.
  - Verification: fixture-first red/green run, build validation, and the focused regression slice.
  - Dependencies: Tasks 1–5 and captured SmartRecruiters markup.
  - Files touched: `manifest.json`, `adapters/smartrecruiters.js`, `tests/fixtures/smartrecruiters-shadow.html`, `tests/expected.txt`.
  - Commit: `63f43e4e82dc043abf17d7a67f9c08ba77708d71`.
  - Estimated scope: Medium.

- [x] **Task 7: Add Jobvite support.**
  - Acceptance: hosted Jobvite application pages are detected only on application routes; native fields, custom questions, and resume upload use the shared contract; unknown controls stay yellow.
  - Verification: fixture-first red/green run, build validation, and the focused regression slice.
  - Dependencies: Task 6 and captured Jobvite markup.
  - Files touched: `manifest.json`, `adapters/jobvite.js`, `tests/fixtures/jobvite-basic.html`, `tests/expected.txt`.
  - Commits: `4b0191d2fee47cd171704f86fc2e2ebb01b16ca9`, `01cb71367f57b0c06b15e724384f10b02eda7ebd`.
  - Estimated scope: Medium.

### Checkpoint: ATS expansion

- [x] Each added portal has an explicit host/page guard.
- [x] Each added portal has a fixture covering detection, profile fields, one unknown field, and resume behavior.
- [ ] Full regression is clean; two pre-existing corpus misses remain in `greenhouse-aiusage` and `rippling-apply`.
- [x] Documentation distinguishes fixture-only, live-smoke-tested, and unsupported surfaces.

### Phase 5: Reusable custom-form patterns

- [ ] Add shared primitives only after two unrelated portals show the same markup pattern.
- [ ] Keep company-specific selectors in a portal adapter or fixture, never in global heuristics.
- [ ] Add live smoke evidence before listing a portal as tested.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Oracle vendors different tenant markup or custom themes | High | Detect stable Candidate Experience markers; keep selectors layered; add captured variants. |
| Oracle JET controls hide native inputs or render menus outside the form | High | Add explicit custom-control hooks only after fixture evidence; verify selected state, not clicks. |
| Broad Oracle host match runs on unrelated pages | Medium | Require Candidate Experience application markers in `detect()` and avoid filling without a form marker. |
| Portals change markup | High | Fixture regression tests plus live smoke checks; unknown fields stay yellow. |
| Generic fallback fills the wrong control | High | Do not use blind global heuristics; add adapters per portal and require label/section evidence. |

## Open Questions

- Which Oracle Candidate Experience section variants appear on the user’s target applications?
- Does the user’s current Oracle tenant render resume upload as a native file input, Oracle JET file picker, or an iframe?
- Which Oracle section variants, SmartRecruiters routes, and Jobvite routes appear on the user's target applications?
