# Application Autofill

A Chrome extension (Manifest V3) that fills supported job applications from a profile you keep in its Options page. Fixed facts use rules; optional Anthropic requests can answer selected questions and draft open-ended answers. It marks many filled fields for review, marks unanswered fields for you, and never submits; you review and submit manually.

![A test form after a fill: blue outlines (filled, double-check), yellow (needs you), red (an AI-usage question to answer yourself), and the Done toast](docs/screenshot.png)

*Screenshot of a test fixture with fake data.*

- **Blue**: answered by a rule or by the optional Anthropic model; double-check it. Plain profile fields (name, email, phone) are filled without an outline.
- **Yellow**: needs you (no rule or setting answers it, or it's yours by design: pay, start date, EEO you left blank, attestations).
- **Red**: a question about using AI on this application, or a possible AI-detection trap; answer it (or leave it) yourself.

## Supported portals
Workday, Greenhouse, Ashby, Lever, Gem, iCIMS, Rippling, Workable, and YC Work at a Startup (drafts the note to the founder only). Forms embedded on a company's own careers page (an iframe) are filled too. How well each portal works depends on how much real-page testing it has had: Workday, Greenhouse and Ashby have run on many real postings; Lever, Gem and iCIMS on a few; Rippling, Workable and YC Work at a Startup are built from captured markup and haven't been run on a live posting yet.

## Install
1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. **Load unpacked** and pick the repository folder.
4. Pin the extension, then right-click its icon and open **Options**.

There is no build step: after pulling changes, click the reload icon on the extension's card.

## Setup
1. **Optional Anthropic API.** Requests are off by default. To use this feature, enable Anthropic requests in Options or the popup and add your own Anthropic API key. Requests go directly from this browser to Anthropic; without the toggle and key, no provider request is sent.
2. **ChatGPT is manual.** Use your subscription to draft answers, review them, then paste approved text into application
   fields yourself. With **Learn** enabled, Workday can learn eligible answers as you enter them; other supported form
   portals, except YC's note-only flow, can learn eligible edits on submit or page exit. New entries wait for review in
   Options unless "Reuse learned answers without review" is enabled. Options can edit existing learned answers but
   cannot add one directly. This extension has no ChatGPT or OpenAI API integration. A ChatGPT subscription does not
   cover API usage.
3. **Fill your profile in Options**: contact details, work experience, education (with the degree wordings and school aliases portals use), work authorization and other fixed answers, how you heard about jobs, office locations you can commute to, optional EEO answers, and materials for drafts (resume text, LinkedIn text, notes, projects to highlight). Supported portals can receive your resume file during autofill; iCIMS resume upload remains manual.
4. Export a JSON backup from Options. It includes profile text and materials, settings, and learned answers, but omits
   the API key, saved resume file, caches, and Recently deleted answers. Re-upload the resume file after restoring.
   Importing cannot enable Anthropic requests; opt in locally and add a key. Data lives in the browser profile of this
   unpacked extension; moving the extension folder changes its ID and storage.

## Use
On an application page, click the floating **Autofill page** button, the toolbar popup's **Fill this page**, or press **Alt+Shift+F** (change it at `chrome://extensions/shortcuts`). For a form embedded in a company's site there is no floating button: use the popup or the shortcut. The toolbar badge shows progress, then the number of fields that need you. A **Stop** button appears while it runs. On iCIMS, upload your resume manually. Other supported portals can upload the saved resume file during autofill. Review every value, handle page navigation, and submit the application manually.

## How it decides
1. **Profile and rules first.** Contact fields, education, work history, and a long list of fixed-answer rules (work authorization, sponsorship, age, relocation and office attendance from the job's location, clearance, how you heard, graduation dates, ...) answer from your Options. A rule that matches either answers or leaves the field yellow and says why in the console; it never hands the question on silently.
2. **Learned answers.** With **Learn** enabled, Workday records eligible answers as you enter them; other supported
   form portals, except YC's note-only flow, sweep eligible edits on submit or page exit. New entries wait for review
   unless "Reuse learned answers without review" is enabled; approved answers can be reused.
3. **Optional Anthropic answers and classification.** The classifier receives question text and input type for unanswered
   questions that local rules do not resolve; it receives no answer values or options. Complete results may route
   questions to answers or drafts; classifier errors or incomplete results leave questions for you. The toggle is off
   by default.
4. **Optional Anthropic drafts.** Open-ended questions ("Why this company?", "Tell us about a project") can get a short first-person draft written from your materials and the job description, outlined blue for you to edit. Turn drafts off in the popup.

Models are set in Options.

## Guardrails
- **Never submits the application or navigates.** It never clicks final Submit, Next, Save and Continue, Apply or Back.
  Workable may click an in-section **Update** to save new education or experience entries; this does not submit the
  application. Supported portals may upload the saved resume during autofill and replace an existing resume when
  needed; iCIMS upload stays manual. You review every value and submit manually.
- **Questions you answer yourself.** The extension skips fields it recognizes as sensitive (passwords, SSNs, dates of
  birth, bank/card numbers, licence/passport numbers) before any model request. It also leaves recognized legal
  attestations, signatures, EEO/demographic, pay, availability, notice, relationship/conflict, accommodation and AI-use
  questions for you. Pattern-based rules can miss unusual wording. The classifier may receive question text and input
  type for unresolved questions, but no answer values or options. Errors or incomplete categories leave those questions
  yellow and stop before an answer request.
- **Forms that forbid AI-written answers** (an AI-use policy, "your own original writing") get no drafts.
- **Experience claims need a quote.** A "Do you have experience with X?" is answered Yes only when the optional Anthropic model cites a verbatim quote from your resume, LinkedIn text or notes, and the extension checks the quote is really there; anything else stays yellow.
- **Page text is untrusted.** When Anthropic requests are enabled, job content is marked as data; recognized AI-targeted
  or hidden instructions are flagged for review, and replies matching recognized AI-response patterns are discarded.
  This reduces prompt-injection risk but cannot guarantee that every malicious instruction is detected.
- **Learned answers are scoped and reviewed.** Answers that name a company are reused only for that company; new eligible answers wait in Options "Pending review" unless "Reuse learned answers without review" is enabled. Whole categories (pay, availability, EEO, attestations, AI-usage disclosures, ...) are never learned.

## Privacy
Your profile, resume file, settings and learned answers are stored in the browser's extension storage (`chrome.storage.local`) on your machine. The extension writes selected profile values into application forms; the portal can read, autosave or transmit them before you submit. Supported portals may receive your saved resume file during autofill, while iCIMS upload remains manual. Optional Anthropic requests go directly to Anthropic only when you opt in and set a key; see [PRIVACY.md](PRIVACY.md). ChatGPT use remains manual; no ChatGPT or OpenAI API integration exists. There is no telemetry.

## Running the tests
The offline regression runner uses synthetic fixtures and never runs `tests/live-smoke.js`. On macOS, it discovers Chrome or Edge in standard Applications locations; set `BROWSER_PATH` if your browser is elsewhere:

```bash
node tests/run.js
BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/run.js --only icims
```

On Windows:

```powershell
powershell -ExecutionPolicy Bypass -File tests\run.ps1              # every fixture vs the last commit
powershell -ExecutionPolicy Bypass -File tests\run.ps1 -Only ashby  # fixtures starting with "ashby"
```

`tests/bg-request.js` (Node, run by `tests/run.js`; `tests/run.ps1` delegates to it) checks Anthropic request bodies. A privacy check (`tests/privacy-check.js`) refuses personal data listed in your own git-ignored `tests/private-patterns.txt`; after cloning, enable the pre-commit hook that runs it:

```
git config core.hooksPath tests/hooks
```

`CLAUDE.md` holds the detailed design notes: every rule, why it exists, and the fixture that covers it.

## Packaging for the Chrome Web Store
`node tools/build.js` writes `dist/application-autofill-<version>.zip` with only the files the extension needs (the manifest, its scripts, the popup and options pages, the icons), after running the privacy check on them and on `store/`. `powershell -ExecutionPolicy Bypass -File tools\screenshots.ps1` renders the store screenshots, promo tile and icon sizes from the fake-data pages in `store/src/`. The listing text and permission justifications are in `store/listing.md`; the privacy policy is [PRIVACY.md](PRIVACY.md).

## Limitations
- Not affiliated with, endorsed by, or supported by Workday, Greenhouse, Ashby, Lever, Gem, iCIMS, Rippling, Workable, Y Combinator or Anthropic.
- Portals change their markup; a field can be missed or filled wrong. You review every answer before submitting: the outlines show what was filled and what needs you.
- Using the optional Anthropic integration can cost API credits on your Anthropic account; API billing is separate from any ChatGPT subscription.
- Chrome / Chromium only, loaded unpacked.

## License
MIT; see [LICENSE](LICENSE).
