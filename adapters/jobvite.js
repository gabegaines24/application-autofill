// Application Autofill: Jobvite hosted career-site adapter.
// Jobvite uses ordinary Angular form controls and opens resume uploads from a custom picker.
// This adapter never opens the full form, advances, or submits; those actions stay with the user.

(() => {
  const AAF = globalThis.AAF;
  if (!AAF.once("adapter:jobvite")) return;

  const JOBVITE_HOST = /(^|\.)jobs\.jobvite\.com$/i;
  const JOB_PATH = /^\/[^/]+\/job\/[^/]+(?:\/apply(?:confirm)?)?\/?$/i;
  const FORM_SEL = 'form[name="scopeData.applyForm"]';
  const formRoot = () => document.querySelector(FORM_SEL);
  const hasForm = () => !!formRoot() && !!document.querySelector(".jv-apply-form, #attachResume");
  const fileInput = () => document.querySelector('#attachResume input[type="file"][id="file-input-0"]');
  const resumeName = () => document.querySelector("#attachResume .jv-file-list")?.innerText || "";

  const base = AAF.makeFormAdapter({
    name: "jobvite",
    detect: () => JOBVITE_HOST.test(location.hostname) && JOB_PATH.test(location.pathname),
    formSel: FORM_SEL,
    formRoot,
    hasForm,
    entrySel: ".jv-form-field",
    labelSel: ".jv-form-field-label",
    requiredSel: ".jv-required-label, [aria-required=true], [required]",
    fileBoxSel: "#attachResume, .jv-file-list",
    skipResumeUpload: true,
    skipFile: (input) => input.id !== "file-input-0",
    plainLocationFallback: true,
  });

  base.fillSections = async () => {
    if (!hasForm()) return false;
    const { resumeFile } = await chrome.storage.local.get("resumeFile");
    if (!resumeFile?.dataUrl) return false;
    let input = fileInput();
    if (!input) {
      const picker = document.querySelector('#attachResume button[jv-add-attachment], #attachResume button[attachment-label="Resume"]');
      if (!picker) {
        AAF.dbg("resume: Jobvite picker not found");
        return false;
      }
      AAF.click(picker);
      input = await AAF.waitFor(fileInput, 1200);
    }
    if (!input) {
      AAF.dbg("resume: Jobvite file option did not open");
      return false;
    }
    if (resumeName().includes(resumeFile.name)) return false;
    const data = new DataTransfer();
    data.items.add(AAF.dataUrlToFile(resumeFile));
    input.files = data.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    const ok = await AAF.waitFor(() => resumeName().includes(resumeFile.name), 5000);
    AAF.dbg(`resume: ${ok ? "uploaded via Jobvite file picker" : "set the Jobvite file input, but the file name never appeared"}`);
    if (ok) {
      AAF.countFill("resume");
      AAF.toast("Uploaded resume…");
    }
    return ok;
  };

  base.isFormPage = hasForm;
  base.isApplicationFlow = hasForm;
  base.isApplicationQuestionsPage = () => false;
  base.rootInfo = () => `<form.${(formRoot()?.className || "").trim().split(/\s+/).filter(Boolean).join(".") || "scopeData.applyForm"}>`;
  base.learnOnSubmit = true;
  AAF.adapters.jobvite = base;
})();
