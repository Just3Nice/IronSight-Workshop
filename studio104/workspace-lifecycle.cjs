// Real-Chrome lifecycle QA for Workshop 0.104.
// Covers dirty-tab close confirmation and an explicitly saved IndexedDB checkpoint
// surviving an abrupt Chrome termination. Post-checkpoint unsaved edits are not expected to recover.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const html = path.resolve(__dirname, "../Workshop_104.html");
const profileRoot = fs.mkdtempSync(path.join(os.tmpdir(), "workshop104-lifecycle-"));
const userDataDir = path.join(profileRoot, "chrome-profile");
const resultPath = path.join(__dirname, "workspace-lifecycle-results.json");
const result = {
  status: "RUNNING",
  baseRuntime: "feature/studio-104",
  checks: {},
  notes: [
    "Recovery scope is the last explicitly saved IndexedDB tab checkpoint.",
    "Edits made after that checkpoint are intentionally not expected to recover.",
    "Real Chrome and native IndexedDB are used; rendering uses SwiftShader."
  ]
};
let context = null;
let restartedContext = null;

async function readyPage(ctx) {
  const page = ctx.pages()[0] || await ctx.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(pathToFileURL(html).href);
  await page.waitForSelector("#projects:not([inert])", { timeout: 30000 });
  await page.waitForSelector("#glLoading", { state: "hidden", timeout: 30000 });
  await page.waitForSelector("#desk104 [data-act=copy]", { timeout: 15000 });
  return { page, errors };
}

async function tabCount(page) {
  return page.locator("#desk104 [data-doc]").count();
}

async function waitForTabCount(page, expected) {
  await page.waitForFunction(
    count => document.querySelectorAll("#desk104 [data-doc]").length === count,
    expected,
    { timeout: 15000 }
  );
}

async function renameCurrent(page, title) {
  let observed = null;
  page.once("dialog", async dialog => {
    observed = { type: dialog.type(), message: dialog.message() };
    await dialog.accept(title);
  });
  await page.locator("#desk104 [data-act=rename]").click();
  assert.equal(observed?.type, "prompt", "Rename must use the expected title prompt.");
  await page.waitForFunction(expected => {
    const tab = document.querySelector("#desk104 [aria-selected=true]");
    return !!tab && tab.textContent.includes(expected) && tab.textContent.includes("●");
  }, title, { timeout: 10000 });
}

async function closeCurrent(page, accept) {
  let observed = null;
  page.once("dialog", async dialog => {
    observed = { type: dialog.type(), message: dialog.message() };
    if (accept) await dialog.accept();
    else await dialog.dismiss();
  });
  await page.locator("#desk104 [data-act=close]").click();
  assert.equal(observed?.type, "confirm", "Closing a dirty tab must show a confirmation.");
  assert.match(observed.message, /discard|потерять|verwerfen|sans enregistrer|저장하지|버리고/i);
}

function profileChromeProcesses() {
  if (!fs.existsSync("/proc")) throw new Error("Crash-injection test requires Linux /proc.");
  const needle = "--user-data-dir=" + userDataDir;
  const found = [];
  for (const entry of fs.readdirSync("/proc")) {
    if (!/^[0-9]+$/.test(entry)) continue;
    try {
      const argv = fs.readFileSync(path.join("/proc", entry, "cmdline"), "utf8")
        .split("\0").filter(Boolean);
      if (!argv.length) continue;
      const usesProfile = argv.some(arg => arg === needle) ||
        argv.some((arg, i) => arg === "--user-data-dir" && argv[i + 1] === userDataDir);
      if (usesProfile && /chrome|chromium/i.test(argv[0])) {
        found.push({ pid: Number(entry), argv });
      }
    } catch (_) {}
  }
  return found;
}

async function killChromeAbruptly() {
  const processes = profileChromeProcesses();
  assert(processes.length > 0, "Could not find Chrome processes for the isolated profile.");
  const ordered = processes.sort((a, b) => {
    const aChild = a.argv.some(arg => arg.startsWith("--type=")) ? 1 : 0;
    const bChild = b.argv.some(arg => arg.startsWith("--type=")) ? 1 : 0;
    return aChild - bChild;
  });
  let killed = 0;
  for (const item of ordered) {
    try {
      process.kill(item.pid, "SIGKILL");
      killed++;
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }
  assert(killed > 0, "No Chrome process accepted SIGKILL.");
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline && profileChromeProcesses().length) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(profileChromeProcesses().length, 0, "Chrome processes remained after crash injection.");
  for (const name of ["SingletonLock", "SingletonCookie", "SingletonSocket"]) {
    try { fs.rmSync(path.join(userDataDir, name), { force: true, recursive: true }); } catch (_) {}
  }
  return { processesFound: processes.length, processesKilled: killed };
}

async function main() {
  assert(fs.existsSync(html), "Workshop_104.html is missing; run python3 prepare.py first.");

  // Dirty close: Cancel preserves the selected tab and its dirty marker.
  context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chrome",
    headless: true,
    viewport: { width: 1366, height: 850 },
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
  });
  let opened = await readyPage(context);
  let page = opened.page;
  const browserErrors = opened.errors;

  await page.locator("#desk104 [data-act=copy]").click();
  await waitForTabCount(page, 2);
  await renameCurrent(page, "discard-cancel-check");

  await closeCurrent(page, false);
  assert.equal(await tabCount(page), 2, "Cancel must not close the dirty document.");
  let selectedText = await page.locator("#desk104 [aria-selected=true]").textContent();
  assert.match(selectedText, /discard-cancel-check/);
  assert.match(selectedText, /●/, "The dirty marker must remain after Cancel.");

  // Confirmed discard closes exactly the active dirty document.
  await closeCurrent(page, true);
  await waitForTabCount(page, 1);
  selectedText = await page.locator("#desk104 [aria-selected=true]").textContent();
  assert.doesNotMatch(selectedText, /discard-cancel-check/);
  result.checks.dirtyCloseCancelPreservesDocument = "PASS";
  result.checks.dirtyCloseAcceptDiscardsOnlyActiveDocument = "PASS";

  // Save two tabs to native IndexedDB, mutate one afterward, then kill Chrome.
  await page.locator("#desk104 [data-act=copy]").click();
  await waitForTabCount(page, 2);
  await renameCurrent(page, "persisted-checkpoint-tab");

  await page.locator("#desk104 [data-act=save]").click();
  await page.waitForFunction(() => {
    const restore = document.querySelector("#desk104 [data-act=restore]");
    return !!restore && !restore.hidden;
  }, null, { timeout: 15000 });
  const dirtyAfterSave = await page.locator("#desk104 [data-doc]").evaluateAll(
    tabs => tabs.filter(tab => tab.textContent.includes("●")).length
  );
  assert.equal(dirtyAfterSave, 0, "Successful checkpoint save must clear tab dirty markers.");

  await renameCurrent(page, "unsaved-after-checkpoint");
  assert.match(
    await page.locator("#desk104 [aria-selected=true]").textContent(),
    /unsaved-after-checkpoint/
  );

  // The save action awaited the IDB transaction. SIGKILL avoids unload handlers and
  // normal browser shutdown participating in the recovery check.
  result.crashInjection = await killChromeAbruptly();
  context = null;
  result.checks.chromeAbruptTerminationAfterCommittedCheckpoint = "PASS";

  // Reopen the same persistent profile and restore the committed tab set.
  restartedContext = await chromium.launchPersistentContext(userDataDir, {
    channel: "chrome",
    headless: true,
    viewport: { width: 1366, height: 850 },
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
  });
  opened = await readyPage(restartedContext);
  page = opened.page;
  browserErrors.push(...opened.errors);

  const restoreButton = page.locator("#desk104 [data-act=restore]");
  await restoreButton.waitFor({ state: "visible", timeout: 15000 });
  await restoreButton.click();
  await waitForTabCount(page, 3); // fresh tab + two checkpoint records

  const tabs = await page.locator("#desk104 [data-doc]").allTextContents();
  assert(tabs.some(text => text.includes("persisted-checkpoint-tab")),
    "The explicitly saved tab was not restored.");
  assert(!tabs.some(text => text.includes("unsaved-after-checkpoint")),
    "An edit made after the checkpoint must not appear as restored data.");
  assert.match(
    await page.locator("#desk104 [aria-selected=true]").textContent(),
    /persisted-checkpoint-tab/,
    "The saved active-document selection must be restored."
  );
  assert.deepEqual(browserErrors, [], "Uncaught browser errors occurred during lifecycle QA.");

  result.checks.indexedDbCheckpointSurvivesAbruptChromeTermination = "PASS";
  result.checks.restoreRecreatesSavedTabsAndActiveSelection = "PASS";
  result.checks.postCheckpointEditIsNotMisreportedAsRecovered = "PASS";
  result.browserErrors = browserErrors;
  result.restoredTabs = tabs;
  result.status = "PASS";
  console.log("PASS: dirty close confirmation, cancel, confirmed discard, abrupt Chrome termination and checkpoint recovery.");
}

main().catch(error => {
  result.status = "FAIL";
  result.error = error && error.stack ? error.stack : String(error);
  console.error(result.error);
  process.exitCode = 1;
}).finally(async () => {
  try { if (restartedContext) await restartedContext.close(); } catch (_) {}
  try { if (context) await context.close(); } catch (_) {}
  try {
    fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
    console.log("Wrote " + resultPath);
  } catch (error) {
    console.error("Could not write results: " + error.message);
  }
  try { fs.rmSync(profileRoot, { recursive: true, force: true }); } catch (_) {}
});
