// Application Autofill: SmartRecruiters One Click adapter.
// SmartRecruiters renders profile controls in custom elements and screening controls in open shadow roots.
// This adapter fills the visible page only; the user advances and submits.

(() => {
  const AAF = globalThis.AAF;
  if (!AAF.once("adapter:smartrecruiters")) return;

  const HOST = /^(jobs\.smartrecruiters\.com|www\.smartr\.me)$/i;
  const JOB_PATH = /^\/[^/]+\/\d+(?:[-/].*)?$/i;
  const ONECLICK_PATH = /^\/oneclick-ui\/company\/[^/]+\/publication\/[^/]+/i;
  const plain = (value) => String(value || "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = (el) => plain(el?.innerText || el?.textContent || "");
  const visible = (el) => !!el && AAF.visible(el);

  // Walk open shadow roots without changing page DOM. Closed roots remain manual by design.
  const rootsFrom = (start = document) => {
    const roots = [];
    const queue = [start];
    const seen = new Set();
    while (queue.length) {
      const root = queue.shift();
      if (!root || seen.has(root)) continue;
      seen.add(root);
      roots.push(root);
      for (const el of root.querySelectorAll?.("*") || []) if (el.shadowRoot) queue.push(el.shadowRoot);
    }
    return roots;
  };
  const all = (selector, start = document) => {
    const out = [];
    const seen = new Set();
    for (const root of rootsFrom(start)) {
      for (const el of root.querySelectorAll?.(selector) || []) {
        if (!seen.has(el)) {
          seen.add(el);
          out.push(el);
        }
      }
    }
    return out;
  };
  const one = (selector, start = document) => all(selector, start)[0] || null;
  const inner = (host, selector) => one(selector, host?.shadowRoot || host) || (host?.matches?.(selector) ? host : null);
  const isScreening = () => {
    const section = document.querySelector("#screening");
    return !!section && !section.classList.contains("hidden") && visible(section);
  };
  const isProfile = () => !isScreening() && !!one("oc-personal-information, oc-resume-upload");
  const formPresent = () => isProfile() || isScreening();
  const currentContext = () => {
    if (globalThis.__OC_CONTEXT__ && typeof globalThis.__OC_CONTEXT__ === "object") return globalThis.__OC_CONTEXT__;
    const script = [...document.scripts].find((s) => s.textContent.includes("__OC_CONTEXT__"));
    if (!script) return {};
    try {
      const source = script.textContent;
      return JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1));
    } catch {
      return {};
    }
  };

  const profileSpecs = [
    ["first_name", "spl-input#first-name-input", "input", "First name", "text"],
    ["last_name", "spl-input#last-name-input", "input", "Last name", "text"],
    ["email", "spl-input#email-input", "input", "Email", "text"],
    ["confirm_email", "spl-input#confirm-email-input", "input", "Confirm your email", "text"],
    ["location", "oc-location-autocomplete", 'input[role="combobox"], input', "City", "text"],
    ["phone", "oc-phone-number", 'input[type="tel"], input', "Phone number", "text"],
    ["message", "spl-textarea#hiring-manager-message-input", "textarea", "Message to the Hiring Team", "textarea"],
    ["resume", "oc-resume-upload", 'input[type="file"]', "Resume", "file"],
  ];

  const profileFields = () => {
    if (!isProfile()) return [];
    const fields = [];
    for (const [id, hostSel, controlSel, label, type] of profileSpecs) {
      const host = one(hostSel);
      const ctrl = inner(host, controlSel);
      if (!ctrl || !visible(host || ctrl)) continue;
      fields.push({ id, label, nl: AAF.norm(label), type, kind: id === "location" ? "location" : id === "phone" ? "phone" : "smart", ctrl, c: host || ctrl, group: [ctrl], required: id !== "message", section: "profile", host });
    }
    return fields;
  };

  const screeningRoot = () => one("sr-screening-questions-form")?.shadowRoot || null;
  const questionBoxes = () => [...(screeningRoot()?.querySelectorAll("[data-test=question-container]") || [])].filter(visible);
  const questionType = (box) => [...box.querySelectorAll("*")].map((el) => el.tagName.toLowerCase()).find((tag) => tag.startsWith("sr-question-field-"))?.slice("sr-question-field-".length) || "";
  const questionMarker = (box) => {
    const marked = box.querySelector("[id^=question_], [name^=question_]");
    return String(marked?.id || marked?.getAttribute("name") || "").replace(/^question_/, "");
  };
  const matchingBox = (question, boxes, used) => {
    const exact = boxes.find((box) => !used.has(box) && questionMarker(box).startsWith(question.id));
    if (exact) return exact;
    const wanted = question.type.replace(/_/g, "");
    return boxes.find((box) => !used.has(box) && questionType(box).replace(/_/g, "") === wanted) || null;
  };
  const choiceOptions = (question, entry, type) => {
    if (type === "checkbox") return ["Yes", "No"];
    if (type === "radio" || type === "select" || type === "eeo" || type === "work_shifts") return (entry.values || []).map((v) => v.label);
    return null;
  };
  const controlsFor = (box, type, index) => {
    if (type === "radio") return [...box.querySelectorAll('[role="radio"]')];
    if (type === "checkbox") return [box.querySelector('input[type="checkbox"]')].filter(Boolean);
    if (type === "select" || type === "work_shifts" || type === "eeo") return [...box.querySelectorAll('input[role="combobox"]')][index];
    if (type === "currency") return box.querySelector('input[type="number"], input');
    return box.querySelector("textarea, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([role=combobox])");
  };
  const screeningFields = () => {
    if (!isScreening()) return [];
    const context = currentContext();
    const boxes = questionBoxes();
    const used = new Set();
    const fields = [];
    for (const question of context.screeningConfiguration?.questions || []) {
      if (question.type === "info" || question.type === "files" || question.type === "languages") continue;
      const box = matchingBox(question, boxes, used);
      if (!box) continue;
      used.add(box);
      const entries = question.fields || [];
      const many = entries.length > 1;
      for (const [index, entry] of entries.entries()) {
        const ctrl = controlsFor(box, question.type, index);
        if (!ctrl) continue;
        const type = question.type === "currency" ? "text" : entry.multipleChoice ? "checkgroup" : question.type === "textarea" ? "textarea" : question.type === "select" || question.type === "eeo" || question.type === "work_shifts" ? "dropdown" : question.type === "radio" ? "radio" : question.type === "checkbox" ? "checkbox" : "text";
        const label = plain(many ? `${question.label}: ${entry.label}` : question.label);
        const host = ctrl.closest?.("spl-autocomplete, spl-multiselect-autocomplete") || null;
        fields.push({
          id: many ? `${question.id}.${entry.id}` : question.id,
          label,
          nl: AAF.norm(label),
          type,
          kind: type === "dropdown" ? "smart" : type === "radio" ? "smart-radio" : "smart",
          ctrl: type === "radio" ? box : ctrl,
          group: type === "radio" ? [...box.querySelectorAll('[role="radio"]')] : [ctrl],
          c: box,
          host,
          options: choiceOptions(question, entry, question.type),
          required: !!question.required && entry.required !== false,
          section: "screening",
          question,
          entry,
        });
      }
    }
    const scopes = (context.consent?.consentScopeConfigs || []).filter((scope) => scope.checkboxRequired !== false);
    const boxesForConsent = all("oc-consent [data-test=consent-box]").filter(visible);
    for (const [index, scope] of scopes.entries()) {
      const box = boxesForConsent[index];
      const ctrl = box?.querySelector('input[type="checkbox"]');
      if (!box || !ctrl) continue;
      fields.push({ id: `consent.${scope.scope}`, label: plain(scope.label), nl: AAF.norm(scope.label), type: "checkbox", kind: "smart", ctrl, group: [ctrl], c: box, required: !!scope.required, section: "screening" });
    }
    return fields;
  };
  const fields = () => (isScreening() ? screeningFields() : profileFields());
  const asText = (value) => {
    if (value && typeof value === "object") {
      if (value.literal) return String(value.text || "");
      if (Array.isArray(value.steps)) return value.steps.flat().find(Boolean) || "";
      if (Array.isArray(value.checkAll)) return value.checkAll;
      if (value.text != null) return value.text;
    }
    return value;
  };
  const same = (a, b) => AAF.norm(a) === AAF.norm(b);
  const selectedRadio = (f) => f.group.find((el) => el.getAttribute?.("aria-checked") === "true" || el.checked);
  const hostMenu = (f) => f.host?.querySelector?.(".menu") || f.ctrl?.closest?.("spl-autocomplete, spl-multiselect-autocomplete")?.querySelector?.(".menu");
  const optionElements = (f) => [...(hostMenu(f)?.querySelectorAll("spl-select-option") || [])].filter(visible);
  const chooseOption = async (f, wanted) => {
    const desired = (Array.isArray(wanted) ? wanted : [wanted]).filter(Boolean).map(String);
    AAF.click(f.ctrl);
    f.ctrl.focus?.();
    const opts = await AAF.waitFor(() => {
      const current = optionElements(f);
      return current.length ? current : null;
    }, 1200) || [];
    const pick = opts.find((el) => desired.some((value) => same(text(el), value))) || opts.find((el) => desired.some((value) => AAF.norm(text(el)).includes(AAF.norm(value))));
    if (!pick) return false;
    AAF.click(pick);
    return !!(await AAF.waitFor(() => same(f.ctrl.value, text(pick)) || same(f.host?.dataset?.picked, text(pick)), 1000));
  };
  const chooseLocation = async (f, wanted) => {
    const desired = String(Array.isArray(wanted) ? wanted[0] : wanted || "");
    await AAF.typeInto(f.ctrl, desired, { blur: false });
    const options = await AAF.waitFor(() => {
      const list = [...(f.host?.querySelectorAll?.("spl-select-option") || [])].filter(visible);
      return list.length ? list : null;
    }, 1500) || [];
    const pick = options.find((el) => AAF.norm(text(el)).startsWith(AAF.norm(desired))) || options[0];
    if (!pick) return false;
    AAF.click(pick);
    return !!(await AAF.waitFor(() => !!f.ctrl.value && AAF.norm(f.ctrl.value).includes(AAF.norm(desired)), 1000));
  };
  const setField = async (f, value) => {
    const v = asText(value);
    if (v == null || v === "") return false;
    if (f.type === "file") return false;
    if (f.kind === "location") return chooseLocation(f, v);
    if (f.type === "text" || f.type === "textarea") {
      const s = String(Array.isArray(v) ? v[0] : v).split("|")[0];
      await AAF.typeInto(f.ctrl, s);
      return f.ctrl.value === s;
    }
    if (f.type === "radio") {
      const desired = Array.isArray(v) ? v : [v];
      const pick = f.group.find((el) => desired.some((x) => same(el.getAttribute("label") || text(el), x)));
      if (!pick) return false;
      AAF.click(pick);
      return !!(await AAF.waitFor(() => selectedRadio(f) === pick, 1000));
    }
    if (f.type === "checkbox") {
      const want = typeof v === "boolean" ? v : AAF.checkboxOn?.(v) ?? AAF.norm(v) === "yes";
      if (!!f.ctrl.checked !== want) AAF.click(f.ctrl);
      return f.ctrl.checked === want;
    }
    if (f.type === "checkgroup") {
      const wanted = Array.isArray(v) ? v : [v];
      for (const el of f.group) if (wanted.some((x) => same(text(el), x)) && !el.checked) AAF.click(el);
      return wanted.every((x) => f.group.some((el) => el.checked && same(text(el), x)));
    }
    if (f.type === "dropdown") {
      const wanted = Array.isArray(v) ? v : [v];
      if (f.entry?.multipleChoice) {
        for (const item of wanted) if (!(await chooseOption(f, item))) return false;
        return true;
      }
      return chooseOption(f, wanted);
    }
    return false;
  };
  const uploadResume = async () => {
    if (!isProfile()) return false;
    const { resumeFile } = await chrome.storage.local.get("resumeFile");
    const input = inner(one("oc-resume-upload"), 'input[type="file"]');
    if (!resumeFile?.dataUrl || !input) return false;
    if (input.files?.[0]?.name === resumeFile.name) return false;
    const data = new DataTransfer();
    data.items.add(AAF.dataUrlToFile(resumeFile));
    input.files = data.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    const ok = await AAF.waitFor(() => (one("oc-resume-upload")?.innerText || "").includes(resumeFile.name), 5000);
    AAF.dbg(`resume: ${ok ? "uploaded via file input" : "set the file input, but the file name never appeared"}`);
    return ok;
  };
  const isFilled = (f) => {
    if (f.type === "file") return !!f.ctrl.files?.length;
    if (f.type === "radio") return !!selectedRadio(f);
    if (f.type === "checkbox") return !!f.ctrl.checked;
    if (f.type === "checkgroup") return f.group.some((el) => el.checked);
    return !!String(currentValue(f) || "").trim();
  };
  const currentValue = (f) => {
    if (f.type === "radio") return text(selectedRadio(f));
    if (f.type === "checkbox") return f.ctrl.checked ? "Yes" : "No";
    if (f.type === "checkgroup") return f.group.filter((el) => el.checked).map(text).join(", ");
    if (f.type === "file") return f.ctrl.files?.[0]?.name || "";
    return f.ctrl?.value || f.host?.dataset?.picked || "";
  };
  const isDisabled = (f) => (f.group || [f.ctrl]).every((el) => el.disabled || el.readOnly);
  const readOptions = (f) => f.options || optionElements(f).map(text);
  const registered = (f) => f.type === "radio" || f.type === "checkbox" ? isFilled(f) : null;

  const adapter = {
    name: "smartrecruiters",
    detect: () => HOST.test(location.hostname) && (/^\/[^/]+\/\d+(?:[-/].*)?$/i.test(location.pathname) || /^\/oneclick-ui\/company\/[^/]+\/publication\/[^/]+/i.test(location.pathname)),
    hasForm: formPresent,
    isFormPage: formPresent,
    isApplicationFlow: formPresent,
    isApplicationQuestionsPage: isScreening,
    isSectionField: (f) => f.type === "file",
    discoverFields: fields,
    isFilled,
    currentValue,
    setField,
    readOptions,
    registered,
    isDisabled,
    fillSections: uploadResume,
    fillLate: async () => {},
    watchUserAnswers: () => {},
    closePopups: () => all('input[role="combobox"]').forEach((el) => AAF.key(el, "Escape")),
    rootInfo: () => `<smartrecruiters ${isScreening() ? "screening" : "profile"}>`,
    formText: () => [document.querySelector("#profile")?.innerText || "", screeningRoot()?.textContent || ""].join(" ").slice(0, 60000),
    jobInfo: () => ({
      location: text(one("h1, h2, [data-test=job-location]")),
      description: text(one("main, article")).slice(0, 12000),
    }),
    stepKey: () => `${location.pathname}|${isScreening() ? "screening" : "profile"}`,
    learnOnSubmit: true,
  };
  AAF.adapters.smartrecruiters = adapter;
})();
