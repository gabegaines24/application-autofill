// Options-page tests use a headless Chrome/Edge browser, a chrome.* stub (stub.js), and a scenario driver.
//   node tests/options/run.js [--only clear]
//   BROWSER_PATH=/path/to/chrome node tests/options/run.js
//   node tests/options/run.js --tree <folder>
// The page uses a loopback server because pdf.js is an ES module and cannot load from file://.
// stub.js, driver.js and fake PDFs always come from this folder. Exit 1 on any FAIL.
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const here = __dirname;
const repo = path.resolve(here, "..", "..");
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const tree = path.resolve(arg("--tree") || repo);
const only = arg("--only") || "";
// --dump <pdf under the repo>: print the text pdftext.js extracts from that file (e.g. your own resume saved as
// tests/options/<name>-raw.pdf, git-ignored), nothing else.
const dump = arg("--dump");
const SCENARIOS = dump ? ["dump"] : ["empty", "api-only", "filled", "resume", "skipped", "pdf", "pdf-old", "next", "done", "clear-default", "clear-ticked", "clear-cancel", "clear-export", "reload-setup", "reload-outside", "leave-warns", "prefill-setup", "prefill-nokey", "prefill-existing", "prefill-links", "autofill-outside", "autofill-setup", "import-empty", "import-replace", "import-cancel"].filter((s) => s.startsWith(only));
const query = (s) => `s=${encodeURIComponent(s)}` + (s === "dump" ? `&f=${encodeURIComponent(path.relative(repo, path.resolve(dump)).split(path.sep).join("/"))}` : "");
const browserCandidates = process.platform === "darwin"
  ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", path.join(os.homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome"), path.join(os.homedir(), "Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")]
  : process.platform === "win32"
    ? [path.join(process.env["ProgramFiles(x86)"] || "", "Microsoft/Edge/Application/msedge.exe"), path.join(process.env.ProgramFiles || "", "Microsoft/Edge/Application/msedge.exe"), path.join(process.env["ProgramFiles(x86)"] || "", "Google/Chrome/Application/chrome.exe"), path.join(process.env.ProgramFiles || "", "Google/Chrome/Application/chrome.exe"), path.join(process.env.LOCALAPPDATA || "", "Google/Chrome/Application/chrome.exe")]
    : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"];
const edge = process.env.BROWSER_PATH
  ? (fs.existsSync(process.env.BROWSER_PATH) ? path.resolve(process.env.BROWSER_PATH) : null)
  : browserCandidates.find((p) => fs.existsSync(p));
if (!edge) {
  console.error(process.env.BROWSER_PATH ? `BROWSER_PATH does not exist: ${process.env.BROWSER_PATH}` : "Chrome or Edge not found. Install a browser or set BROWSER_PATH to its executable.");
  process.exit(1);
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".pdf": "application/pdf", ".css": "text/css", ".json": "application/json", ".png": "image/png" };

// The test page: the tree's options.html with the stub before its first script and the driver after its last.
function testPage() {
  let html = fs.readFileSync(path.join(tree, "options.html"), "utf8");
  html = html.replace(/<script/, '<script src="/tests/options/stub.js"></script>\n<script');
  return html.replace(/<\/body>/, '<script src="/tests/options/driver.js"></script>\n</body>');
}
function serve(req, res) {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (req.method !== "GET") return res.writeHead(405).end();
  if (url === "/options.html") return res.writeHead(200, { "content-type": "text/html" }).end(testPage());
  const base = url.startsWith("/tests/options/") ? repo : tree;
  const file = path.resolve(base, "." + url);
  if (!file.startsWith(base + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(data);
  });
}
const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function runEdge(url, profileDir) {
  return new Promise((resolve, reject) => {
    const p = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${profileDir}`, "--virtual-time-budget=180000", "--dump-dom", url]);
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", () => {});
    p.on("error", reject);
    p.on("close", () => resolve(out));
  });
}

(async () => {
  const server = http.createServer(serve);
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "application-autofill-options-"));
  let fail = 0;
  let pass = 0;
  const texts = {}; // the extracted texts (INFO lines) of "pdf" and "pdf-old", compared after the run
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const port = server.address().port;
    console.log(`Options-page tests (${path.relative(repo, tree) || "working tree"}):`);
    for (const s of SCENARIOS) {
      const dom = await runEdge(`http://127.0.0.1:${port}/options.html?${query(s)}`, path.join(outDir, `edge-options-${s}`));
      const m = dom.match(/@@BEGIN\r?\n([\s\S]*?)\r?\n?@@END/);
      const lines = m ? decode(m[1]).split(/\r?\n/).filter(Boolean) : ["FAIL no report (the page never finished; a script error?)"];
      // A dump holds your own data: printed only, never written to tests/.out.
      if (s !== "dump") fs.writeFileSync(path.join(outDir, `options-${s}.txt`), lines.join("\n") + "\n");
      // INFO lines (the extracted texts) are printed for a dump, or when the scenario failed.
      const failed = lines.some((l) => !l.startsWith("PASS") && !l.startsWith("INFO"));
      if (s === "pdf" || s === "pdf-old") texts[s] = lines.filter((l) => l.startsWith("INFO") && !l.startsWith("INFO removed")).join("\n");
      for (const l of lines) {
        if (l.startsWith("PASS")) pass++;
        else if (!l.startsWith("INFO")) fail++;
        if (!l.startsWith("INFO") || failed || s === "dump") console.log(`  ${s}: ${l}`);
      }
    }
    // An older Chrome (the pdf-old scenario, newer built-ins deleted) must extract exactly the same text from both PDFs.
    if (texts.pdf != null && texts["pdf-old"] != null) {
      const same = texts.pdf === texts["pdf-old"] && /resume text/.test(texts.pdf) && /LinkedIn text/.test(texts.pdf);
      if (same) pass++;
      else fail++;
      console.log(`  pdf-old: ${same ? "PASS" : "FAIL"} both PDFs extract identically with the newer built-ins removed (${texts.pdf.length} / ${texts["pdf-old"].length} characters of INFO text)`);
    }
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  console.log(fail ? `Options-page tests: ${fail} failed, ${pass} passed` : `Options-page tests: all ${pass} passed`);
  process.exit(fail ? 1 : 0);
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
