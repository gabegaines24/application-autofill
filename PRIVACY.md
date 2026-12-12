# Privacy policy: Application Autofill

Last updated: 2026-12-11. Applies to the Chrome extension "Application Autofill" when installed from
this repository: https://github.com/gabegaines24/application-autofill.

## Summary

- Profile, API key, resume file, settings and learned answers are stored in extension local storage on your device. The
  extension has no developer-run account or server, no sync, no analytics, no advertising, no crash reporting and no
  telemetry.
- The optional Anthropic API integration is off by default. When you opt in with an API key and use a model feature,
  requests go to Anthropic (api.anthropic.com). The extension also writes selected profile values into application form
  fields; the portal may read, autosave or transmit them before you submit. Supported portals may receive the saved
  resume file during autofill; iCIMS resume uploads remain manual. Final application submission stays manual.
- ChatGPT is a separate manual workflow. The extension does not automate ChatGPT or integrate with ChatGPT/OpenAI APIs.
  A ChatGPT subscription does not cover API usage.
- Your data is never sold, rented, shared or transferred to the developer.
- You can delete everything at any time by removing the extension, or piece by piece in Options.

## What the extension stores, and where

All of it lives in `chrome.storage.local` for this extension, on the device where you installed it. Chrome does not sync
this storage area, and the developer has no access to it.

| Data | What it is | Why |
| --- | --- | --- |
| Profile | Name, email, phone, address, links (LinkedIn, GitHub, website), work experience, education, languages, skills, the answers you set for fixed questions (work authorization, sponsorship, relocation, clearance, travel, government / military history and so on), optional self-identification answers (gender, race, veteran status, disability, orientation, pronouns, birth month and year), resume text, LinkedIn profile text, extra notes, projects to highlight. | To fill application forms. |
| Anthropic API key | The key you paste into Options. | To call Anthropic's API on your behalf. It is sent only to api.anthropic.com, as the `x-api-key` header. Exported backups omit it; importing a backup cannot enable Anthropic requests. Opt in locally and set a key. |
| Backups | JSON export contains profile text/materials, settings and learned answers; it omits the API key, saved resume file, caches and Recently deleted answers. Import cannot restore the key or AI opt-in. | User-controlled local restore; upload the saved resume file again after import. |
| Resume file | The file you choose in Options, stored as a data URL. | To upload it into supported portal resume fields during autofill; iCIMS upload remains manual. |
| Settings | Toggles (optional Anthropic requests, learn, drafts, notification), the confidence threshold, model names and AI consent-version marker. | Behaviour and migration state. |
| Learned answers | Eligible answers you entered on an application page, with company scope where applicable. With Learn enabled, Workday records answers as you enter them; other supported form portals, except YC's note-only flow, sweep eligible edits at submit or pagehide. New entries wait in "Pending review" unless "Reuse learned answers without review" is enabled; deleted entries stay in "Recently deleted" for 30 days. | Reuse your own answer for the same question again. Whole categories are never learned (pay, availability, EEO, attestations, passwords, dates, AI-usage questions; see Options). |
| Caches | The category a question was sorted into (question text only, never your answer); skills a Workday site's list did not have (kept 7 days). | So the same question is handled the same way on a rerun, without another API call. |
| Per-tab notes | In the tab's `sessionStorage`: which fields the extension filled on that page and which drafts it used, so a rerun does not overwrite your edits. | Cleared when the tab closes. |

The extension reads the application page it is filling (field labels, options, the job's title, location and
description) to decide what to fill. It does not record your browsing, and it runs only on the job-portal sites listed
in its manifest.

## What is sent, and where

Nothing is sent to Anthropic unless optional Anthropic requests are enabled and an API key is set. Then, when a model
feature is used, the extension calls `https://api.anthropic.com/v1/messages` directly from your browser with your key.
The integration is off by default. There is no intermediary: the developer runs no server and never sees these requests.

What a request can contain:

- For question classification: question text and input type for unanswered questions that local rules do not resolve.
  The classifier gets no entered form values or answer options. Recognition is pattern-based; unusual wording may follow
  normal answer or draft paths instead.
- For answer requests: selected question text and options, plus page title or company name.
- The answer profile summary may include your name, location, profile links, education, work history and descriptions,
  skills, selected fixed answers, extra notes, and up to 8,000 characters of resume text.
- For drafts and YC founder notes: profile facts (name, location, education, work history, skills and selected fixed
  answers) and GitHub, LinkedIn and website URLs; resume text (up to 8,000 characters), LinkedIn text (up to 12,000),
  extra notes, project highlights, and job description (up to 8,000 characters). Drafts also include selected question
  text, company/page title and location, plus up to 20 earlier project names and 80-character question snippets from
  the same application. YC notes also include the founder's first name, company, job title, job type and location.
- For experience checks: question text, resume text (up to 8,000 characters), LinkedIn text (up to 12,000), extra
  notes, and skills.
- For setup prefill (Options: the setup guide after its Anthropic API-key step, or "Suggest fields from my resume"):
  up to 16,000 characters each of resume and LinkedIn text. Those source texts may contain contact details or skills,
  even though the extension also extracts those fields locally.
- For the learning classifier: question text only, never your answer.
- For profile-rule option matching: the already-decided meaning and detail, question text, and options.
- For preference mapping: preferences checked in Options, question text, and options.

Fields identified as sensitive (passwords, social security numbers, dates of birth, bank and card numbers, licence and
passport numbers) are skipped before classification and model requests; the extension does not fill, learn or send them.
Detection is pattern-based, so unusual labels or markup may not be recognized.

The extension also leaves recognized EEO/demographic, legal attestation/signature, compensation, availability/notice,
relationship/conflict, accommodation and AI-use questions for you rather than answering them automatically. Their
question text and input type may still reach the classifier when local rules do not resolve them. For questions routed
through the classifier, errors or incomplete categories leave them for you and do not trigger an answer request. The
resume file itself is never sent to Anthropic.

Resume file transfer is separate from the model integration: supported portals can receive the saved file during
autofill when a resume field is present; iCIMS upload is manual. The extension does not submit the application.

How Anthropic handles API inputs is governed by Anthropic's own terms and privacy policy for API users
(https://www.anthropic.com/legal/privacy), under the account that owns your key. You can revoke the key at any time in
your Anthropic console.

The extension also reads the job posting from the portal you are on (the posting page, or on Greenhouse and Lever
the portal's public job-board API: boards-api.greenhouse.io, api.lever.co / api.eu.lever.co) to learn the job's
location and description. These requests are made by the page's content script to the portal itself, carry none of
your data, and happen only when a question on the page needs the job's location or when there are drafts to write.

## What the extension does not do

- No analytics, usage statistics, telemetry, error reporting or tracking of any kind.
- No data is sent to the developer. Optional model requests go only to Anthropic, as described above; selected profile
  values are written into portal fields, and supported resume uploads can transfer the saved file during autofill.
- No selling or renting user data, and no use for advertising, credit, lending or any purpose other than filling the application in front of you. Transfers are limited to the cases described above.
- It never clicks final Submit, Next or Continue, and never navigates. Workable may click an in-section "Update" to save
  an education or experience entry. Supported resume uploads do not submit the application. You review and submit
  manually.

## Chrome Web Store user data policy and Limited Use

The extension's use of user data complies with the Chrome Web Store User Data Policy, including its Limited Use
requirements:

- User data is used only to provide the single purpose the extension describes: filling job application forms from
  the profile you maintain.
- User data is transferred to Anthropic only when you enable its optional integration and use a model feature; payloads
  are limited to the information listed above. The extension writes selected profile values into portal form fields,
  which the portal can read, autosave or transmit before manual submission. A saved resume file may also reach a
  supported portal during autofill.
- Other transfers occur only if required for security purposes or to comply with applicable law.
- User data is never used or transferred for advertising, for determining creditworthiness or for lending purposes.
- The developer has no access to your data.

## How to delete everything

- **All of it**: open `chrome://extensions` and remove the extension. Chrome deletes the extension's `chrome.storage.local`
  (profile, key, resume file, learned answers, caches) with it. Export a backup from Options first if you want one.
- **The API key**: clear the "API key" field in Options and Save.
- **The resume file**: choose a different file in Options, or remove the extension.
- **Your profile and materials**: "Clear fields" at the bottom of Options removes the profile, the resume file and the materials; tick its boxes to also remove the API key and the learned answers.
- **Learned answers**: delete single entries, or "Clear all"; both move entries to "Recently deleted", where "Delete
  permanently" removes them at once (otherwise after 30 days).
- **Data held by Anthropic**: subject to Anthropic's retention policy for API usage under your own account; manage it
  from your Anthropic console.

## Changes and contact

Changes to this policy are published in this file in the repository, with the date above. Questions and reports:
open an issue at https://github.com/gabegaines24/application-autofill/issues.
