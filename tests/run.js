#!/usr/bin/env node
// Usage: node tests/run.js [--only prefix] [--before ref] [--budget-ms milliseconds]
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const tests = __dirname;
const repo = path.resolve(tests, "..");
const args = process.argv.slice(2);
function option(name, fallback = null) {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`${name} requires a value`);
  return args[i + 1];
}
const before = option("--before", "HEAD");
const only = option("--only", "");
const budgetMs = Number(option("--budget-ms", "1800000"));
if (!Number.isSafeInteger(budgetMs) || budgetMs < 1) throw new Error("--budget-ms must be a positive integer");
for (let i = 0; i < args.length; i++) {
  if (!["--before", "--only", "--budget-ms"].includes(args[i])) throw new Error(`Unknown option: ${args[i]}`);
  i++;
}

function browserPath() {
  if (process.env.BROWSER_PATH) {
    const p = path.resolve(process.env.BROWSER_PATH);
    if (fs.existsSync(p)) return p;
    throw new Error(`BROWSER_PATH does not exist: ${process.env.BROWSER_PATH}`);
  }
  const candidates = process.platform === "darwin"
    ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", path.join(os.homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome"), path.join(os.homedir(), "Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")]
    : process.platform === "win32"
      ? [path.join(process.env["ProgramFiles(x86)"] || "", "Microsoft/Edge/Application/msedge.exe"), path.join(process.env.ProgramFiles || "", "Microsoft/Edge/Application/msedge.exe"), path.join(process.env["ProgramFiles(x86)"] || "", "Google/Chrome/Application/chrome.exe"), path.join(process.env.ProgramFiles || "", "Google/Chrome/Application/chrome.exe"), path.join(process.env.LOCALAPPDATA || "", "Google/Chrome/Application/chrome.exe")]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}
function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28, ...options });
  if (result.error) throw result.error;
  return result;
}
function fileUrl(file) { return pathToFileURL(file).href; }
function buildPage(fixture, tree, adapter, dest) {
  const manifestPath = path.join(tree, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const entry = (manifest.content_scripts || []).find((s) => s.js && s.js.includes(`adapters/${adapter}.js`));
  if (!entry) return false;
  const tags = entry.js.map((js) => `${js === "shared/main.js" ? '<script>for (const a of Object.values(AAF.adapters)) a.detect = () => true;</script>\n' : ""}<script src="${fileUrl(path.join(tree, js))}"></script>`);
  const html = fs.readFileSync(fixture, "utf8").replace("<!--SCRIPTS-->", tags.join("\n"));
  fs.writeFileSync(dest, html);
  return true;
}
function runPage(browser, page, profileDir) {
  fs.mkdirSync(profileDir, { recursive: true });
  const result = run(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", `--user-data-dir=${profileDir}`, `--virtual-time-budget=${budgetMs}`, "--dump-dom", fileUrl(page)], { timeout: budgetMs + 30000 });
  if (result.error) throw result.error;
  const match = (result.stdout || "").match(/@@BEGIN\r?\n([\s\S]*?)\r?\n@@END/);
  if (!match) return "NO OUTPUT (page never reported; check for a script error)";
  return match[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}
function runNode(script, scriptArgs = [], env = process.env) {
  const result = run(process.execPath, [script, ...scriptArgs], { env });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  return result.status === 0;
}
function checkExpected(outcomes) {
  const file = path.join(tests, "expected.txt");
  if (!fs.existsSync(file)) return true;
  let checked = 0;
  let failed = 0;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const m = line.match(/^\s*(\S+)\s*::\s*(.+?)\s*=>\s*(.+?)\s*$/);
    if (!m) { console.warn(`expected.txt: can't read "${line}"`); continue; }
    const [, fixture, start, want] = m;
    if (only && !fixture.startsWith(only)) continue;
    checked++;
    const text = outcomes.get(fixture);
    if (text == null) { failed++; console.error(`EXPECT FAIL ${fixture} : the fixture didn't run`); continue; }
    const lines = text.split(/\r?\n/);
    if (start === "!LOG" || start === "LOG") {
      const hit = lines.find((l) => l.startsWith("LOG ") && l.includes(want));
      if ((start === "!LOG" && hit) || (start === "LOG" && !hit)) {
        failed++;
        console.error(`EXPECT FAIL ${fixture} :: ${start === "!LOG" ? "no " : ""}log line with "${want}"${hit ? `\n   got: ${hit}` : ""}`);
      }
      continue;
    }
    const hit = lines.find((l) => l.startsWith(`FIELD ${start}`));
    if (!hit || !hit.includes(want)) { failed++; console.error(`EXPECT FAIL ${fixture} :: ${start} => ${want}\n   got: ${hit || "(no such field)"}`); }
  }
  if (failed) console.error(`regression corpus: ${failed} of ${checked} expected answers wrong`);
  else console.log(`regression corpus: all ${checked} expected answers OK`);
  return failed === 0;
}

function main() {
  const browser = browserPath();
  if (!browser) throw new Error("Chrome or Edge not found. Install a browser or set BROWSER_PATH to its executable.");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "application-autofill-tests-"));
  try {
    console.log(`Browser: ${browser}`);
    if (!runNode(path.join(tests, "privacy-check.js"))) return 1;
    const beforeTree = path.join(temp, "before");
    fs.mkdirSync(beforeTree);
    const archive = spawnSync("git", ["archive", "--format=tar", before], { cwd: repo, maxBuffer: 1 << 30 });
    if (archive.error) throw archive.error;
    if (archive.status !== 0) throw new Error(`git archive ${before} failed: ${(archive.stderr || "").toString().trim()}`);
    const extracted = run("tar", ["-xf", "-", "-C", beforeTree], { input: archive.stdout, maxBuffer: 1 << 28 });
    if (extracted.status !== 0) throw new Error(`could not extract ${before} tree: ${(extracted.stderr || "").trim()}`);

    let failed = 0;
    const outcomes = new Map();
    const fixtures = fs.readdirSync(path.join(tests, "fixtures"))
      .filter((name) => name.endsWith(".html") && !name.endsWith("-raw.html") && name.startsWith(only)).sort();
    for (const name of fixtures) {
      const fixture = path.join(tests, "fixtures", name);
      const baseName = path.basename(name, ".html");
      const adapter = baseName.split("-")[0];
      const baselineFixture = path.join(beforeTree, "tests", "fixtures", name);
      const results = {};
      for (const side of ["before", "after"]) {
        const tree = side === "before" ? beforeTree : repo;
        const page = path.join(temp, `${baseName}.${side}.html`);
        if (side === "before" && !fs.existsSync(baselineFixture)) continue;
        if (buildPage(fixture, tree, adapter, page)) {
          results[side] = runPage(browser, page, path.join(temp, `profile-${baseName}-${side}`));
          if (side === "after") outcomes.set(baseName, results.after);
        }
      }
      const errors = (results.after || "").split(/\r?\n/).filter((line) => /^(ERR|NO OUTPUT)/.test(line));
      if (!Object.hasOwn(results, "before")) console.log(`===== ${baseName} : new (fixture or '${adapter}' adapter absent in ${before}), working tree output:\n${results.after}`);
      else {
        const mask = (text) => text.replace(/\d+ ms/g, "N ms").split(/\r?\n/);
        const oldLines = mask(results.before), newLines = mask(results.after);
        const diff = oldLines.length !== newLines.length || oldLines.some((line, i) => line !== newLines[i]);
        if (diff) {
          failed++;
          console.log(`===== ${baseName} : DIFFERS from ${before}`);
          console.log(`  before: ${oldLines.length} lines; after: ${newLines.length} lines`);
          for (let i = 0; i < Math.max(oldLines.length, newLines.length); i++) if (oldLines[i] !== newLines[i]) console.log(`  - ${oldLines[i] || ""}\n  + ${newLines[i] || ""}`);
        } else console.log(`===== ${baseName} : identical to ${before} (${newLines.length} lines)`);
      }
      if (errors.length) { failed++; console.error(`  script errors:\n${errors.join("\n")}`); }
    }
    console.log(failed ? `${failed} fixture(s) differ or errored` : "all fixtures OK");
    if (!runNode(path.join(tests, "bg-request.js"))) { console.error("background request check failed"); return 1; }
    if (!only) {
      const env = { ...process.env, BROWSER_PATH: browser };
      if (!runNode(path.join(tests, "options", "run.js"), [], env)) { console.error("Options-page tests failed"); return 1; }
    }
    if (!checkExpected(outcomes)) return 1;
    return failed ? 1 : 0;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

try { process.exitCode = main(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
