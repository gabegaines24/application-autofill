// Application Autofill: Oracle Cloud HCM Candidate Experience adapter.
// Oracle tenants vary, so host/path detection stays narrow while field handling starts with shared native controls.
// Add JET-specific hooks only when a fixture proves the native path cannot register a value.

(() => {
  const AAF = globalThis.AAF;
  if (!AAF.once("adapter:oracle")) return;

  const FORM_SEL = [
    "form.standard-apply-flow",
    "form.apply-flow__content",
    ".standard-apply-flow form",
    ".standard-apply-flow",
    'form[data-automation-id*="application"]',
    'form[data-qa*="application"]',
    'form[action*="CandidateExperience"]',
  ].join(", ");
  const ORACLE_HOST = /(^|\.)oraclecloud\.com$/i;
  const CANDIDATE_PATH = /\/hcmUI\/CandidateExperience\//i;

  const root = () => document.querySelector(FORM_SEL);
  const hasForm = () => {
    const r = root();
    return !!r && !!r.querySelector("input, select, textarea, [role=combobox], button");
  };
  const isCandidateExperience = () => ORACLE_HOST.test(location.hostname) && CANDIDATE_PATH.test(location.pathname);
  const fileText = (input) => {
    let el = input;
    let text = `${input.id || ""} ${input.name || ""} ${input.getAttribute("data-testid") || ""}`;
    for (let i = 0; el && el !== document.body && i < 6; i++, el = el.parentElement) {
      text += ` ${el.innerText || el.textContent || ""}`;
    }
    return text;
  };

  AAF.adapters.oracle = AAF.makeFormAdapter({
    name: "oracle",
    detect: () => isCandidateExperience(),
    formSel: FORM_SEL,
    hasForm,
    fileBoxSel: ".input-row, [data-automation-id*='resume'], [data-automation-id*='file'], fieldset",
    skipFile: (input) => /cover letter|transcript|portfolio|writing sample|additional document/i.test(fileText(input)),
    jobInfo: () => {
      const location = [...document.querySelectorAll("h1, h2, h3, [class*='location' i], [data-automation-id*='location']")]
        .map((el) => (el.innerText || el.textContent || "").trim())
        .find((text) => text && text.length < 200) || "";
      const description = [...document.querySelectorAll("main, article, [class*='description' i], [data-automation-id*='description']")]
        .map((el) => (el.innerText || el.textContent || "").trim())
        .sort((a, b) => b.length - a.length)[0] || "";
      return { location, description: description.slice(0, 12000) };
    },
  });
})();
