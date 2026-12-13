// Application Autofill: Oracle Cloud HCM Candidate Experience adapter.
// Oracle tenants vary, so host/path detection stays narrow while field handling stays portal-specific.
// The adapter never advances pages or submits; it fills the visible page after the user opens it.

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
    const box = input.closest(
      "resume-upload-button, cover-letter-upload-button, fieldset, .input-row, [data-automation-id*='file'], [class*='file']",
    ) || input.parentElement;
    return `${input.id || ""} ${input.name || ""} ${input.getAttribute("data-testid") || ""} ${box?.innerText || box?.textContent || ""}`;
  };
  const isPill = (f) => f?.ctrl?.matches?.(".cx-select-pill-section");
  const pillButtons = (f) => [...f.c.querySelectorAll(".cx-select-pill-section")];
  const optionText = (el) => (el?.innerText || el?.textContent || "").replace(/\s+/g, " ").trim();

  // Oracle's Candidate Experience uses input[role=combobox] controls with role=grid menus,
  // plus pill buttons that have no native input. Keep both behind the shared custom-select contract.
  const customSelect = {
    controls: (form) => {
      const rows = new Set(
        [...form.querySelectorAll(".cx-select-pill-section")]
          .map((button) => button.closest(".input-row"))
          .filter(Boolean),
      );
      return [...rows]
        .map((row) => row.querySelector(".cx-select-pill-section"))
        .filter(Boolean);
    },
    match: (el) => el.matches?.('input[role="combobox"], .cx-select-pill-section'),
    open: async (f) => {
      if (isPill(f)) return f.c;
      AAF.click(f.ctrl);
      return AAF.waitFor(() => {
        const menu = customSelect.menu(f);
        return menu && AAF.visible(menu) ? menu : null;
      }, 1200);
    },
    menu: (f) => {
      if (isPill(f)) return f.c;
      const id = f.ctrl.getAttribute("aria-controls") || f.ctrl.getAttribute("aria-owns");
      const menu = id && document.getElementById(id);
      return menu && AAF.visible(menu) ? menu : null;
    },
    options: (f) => {
      const els = isPill(f)
        ? pillButtons(f)
        : [...(customSelect.menu(f)?.querySelectorAll('[role="gridcell"]') || [])].filter(AAF.visible);
      return els.map((el) => ({ el, text: optionText(el) })).filter((o) => o.text);
    },
    search: async (f, term) => {
      if (isPill(f)) return;
      await AAF.typeInto(f.ctrl, term, { blur: false });
    },
    value: (f) => {
      if (isPill(f)) {
        const selected = pillButtons(f).find((button) => button.getAttribute("aria-checked") === "true" || button.classList.contains("cx-select-pill-section--selected"));
        return optionText(selected);
      }
      return (f.ctrl.value || "").trim();
    },
    close: (f) => {
      if (!isPill(f)) AAF.key(f.ctrl, "Escape");
    },
    searchable: (f) => !isPill(f) && !f.ctrl.dataset.options,
  };

  AAF.adapters.oracle = AAF.makeFormAdapter({
    name: "oracle",
    detect: () => isCandidateExperience(),
    formSel: FORM_SEL,
    hasForm,
    customSelect,
    labelSel: ".input-row__label",
    fileBoxSel: "resume-upload-button, .attachment-upload-button, .input-row, [data-automation-id*='resume'], [data-automation-id*='file'], fieldset",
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
