import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";

const DIST = new URL("../dist", import.meta.url).pathname;
const ARTIFACTS = "/opt/cursor/artifacts";
mkdirSync(ARTIFACTS, { recursive: true });

const MIME = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
};

function startServer() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    let filePath = join(DIST, url === "/" ? "index.html" : url);
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      filePath = join(DIST, "index.html");
    }
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  return new Promise((resolve) => {
    server.listen(4173, "127.0.0.1", () => resolve(server));
  });
}

function attachMonitors(page, bucket) {
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => bucket.pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    bucket.networkErrors.push(`${req.failure()?.errorText || "failed"} ${req.url()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) bucket.networkErrors.push(`${res.status()} ${res.url()}`);
  });
}

async function overflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      overflow: doc.scrollWidth > doc.clientWidth + 1,
    };
  });
}

async function runViewport(browser, viewport, label) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const bucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(page, bucket);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='focus-room']", { timeout: 15000 });
  await page.waitForTimeout(800);

  const bodyText = await page.locator("body").innerText();
  if (/sign in|log in|create account/i.test(bodyText)) {
    throw new Error(`${label}: unexpected auth wall`);
  }

  for (const id of ["rainy-night-desk", "cozy-fireplace-study", "late-night-city-window"]) {
    await page.getByTestId(`scene-${id}`).click();
    await page.waitForTimeout(250);
    const wallpaper = page.getByTestId(`scene-wallpaper-${id}`);
    await wallpaper.waitFor({ timeout: 8000 });
    const loaded = await wallpaper.evaluate((img) => img.complete && img.naturalWidth > 0);
    if (!loaded) throw new Error(`${label}: wallpaper ${id} failed to load`);
  }

  await page.screenshot({ path: `${ARTIFACTS}/${label}_lofi_crt.png` });
  await page.getByTestId("display-mode-toggle").click();
  await page.waitForTimeout(200);
  const terminalLabel = await page.getByTestId("display-mode-toggle").innerText();
  if (!terminalLabel.includes("CRT Terminal")) {
    throw new Error(`${label}: expected CRT Terminal mode, got ${terminalLabel}`);
  }
  if (await page.locator("[data-testid^='scene-wallpaper-']").count()) {
    throw new Error(`${label}: wallpaper still visible in CRT Terminal mode`);
  }
  await page.screenshot({ path: `${ARTIFACTS}/${label}_crt_terminal.png` });
  await page.getByTestId("scanlines-toggle").click();
  if (await page.getByTestId("crt-scanlines").count()) {
    throw new Error(`${label}: scanlines stayed on after toggle`);
  }
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='focus-room']");
  const persistedMode = await page.getByTestId("display-mode-toggle").innerText();
  const persistedScan = await page.getByTestId("scanlines-toggle").innerText();
  if (!persistedMode.includes("CRT Terminal") || !persistedScan.includes("Off")) {
    throw new Error(`${label}: display prefs did not persist: ${persistedMode} / ${persistedScan}`);
  }
  await page.getByTestId("display-mode-toggle").click();
  await page.getByTestId("scanlines-toggle").click();
  await page.waitForSelector("[data-testid='crt-scanlines']");
  await page.getByTestId("scene-starlit-rooftop").click();
  await page.waitForSelector("[data-testid='locked-scene-message']");

  await page.getByTestId("preset-25-5").click();
  await page.getByTestId("timer-start").click();
  await page.waitForTimeout(1200);
  await page.getByTestId("timer-pause").click();
  const paused = await page.getByTestId("timer-display").innerText();
  await page.getByTestId("timer-start").click();
  await page.waitForTimeout(400);
  await page.getByTestId("timer-reset").click();
  await page.getByTestId("preset-50-10").click();
  await page.getByTestId("preset-custom").click();
  await page.getByTestId("custom-focus").fill("1");
  await page.getByTestId("custom-break").fill("1");
  await page.getByTestId("apply-custom").click();
  await page.getByTestId("timer-skip").click();

  await page.getByTestId("track-lofi-toggle").click();
  await page.getByTestId("track-rain-toggle").click();
  const lofiSlider = page.getByTestId("track-lofi-volume");
  await lofiSlider.evaluate((el) => {
    const input = el.querySelector("input") || el;
    if (input && "value" in input) {
      input.value = "0.8";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await page.getByTestId("master-mute").click();
  await page.getByTestId("master-mute").click();

  await page.getByTestId("task-input").fill("Write outline");
  await page.getByTestId("task-add").click();
  await page.getByTestId("task-input").fill("Review notes");
  await page.getByTestId("task-add").click();
  await page.getByTestId("task-input").fill("Ship MVP");
  await page.getByTestId("task-add").click();
  const toggles = page.locator("[data-testid^='task-toggle-']");
  await toggles.nth(0).click();
  const editButtons = page.locator("[data-testid^='task-edit-btn-']");
  await editButtons.nth(1).click();
  const edit = page.locator("input[data-testid^='task-edit-task-']");
  await edit.fill("Review chapter notes");
  await page.getByTestId("timer-display").click();
  await page.waitForTimeout(200);
  const deletes = page.locator("[data-testid^='task-delete-']");
  await deletes.nth(2).click();

  const tipVisible = await page.getByTestId("tip-button").count();
  if (tipVisible) {
    await page.getByTestId("tip-button").click();
    await page.waitForSelector("[data-testid='tip-modal']");
    const kofi = await page.getByTestId("tip-kofi").count();
    const bmc = await page.getByTestId("tip-bmc").count();
    const sol = await page.getByTestId("tip-sol-copy").count();
    if (!kofi || !bmc || sol) {
      throw new Error(`${label}: tip modal options mismatch kofi=${kofi} bmc=${bmc} sol=${sol}`);
    }
    await page.screenshot({ path: `${ARTIFACTS}/${label}_tip_modal.png`, fullPage: true });
    await page.getByTestId("tip-close").click();
    await page.waitForSelector("[data-testid='tip-modal']", { state: "detached" });
  }

  await page.getByTestId("scene-cozy-fireplace-study").click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_fireplace_lofi_crt.png` });
  await page.getByTestId("scene-rainy-night-desk").click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_rainy_lofi_crt.png` });
  await page.getByTestId("scene-late-night-city-window").click();
  await page.screenshot({ path: `${ARTIFACTS}/${label}_focus_room.png`, fullPage: true });

  const mixerBox = await page.getByText("Sound mixer").locator("xpath=ancestor::*[@class][1]").count();
  void mixerBox;
  const mixerOverflow = await page.evaluate(() => {
    const labels = [...document.querySelectorAll("*")].filter((el) => el.textContent === "Mechanical Keyboard" || el.textContent?.includes("Mechanical Keyboard"));
    return labels.length > 0;
  });
  if (!mixerOverflow) throw new Error(`${label}: mixer tracks missing`);

  const beforeReload = await overflow(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='focus-room']");
  await page.waitForTimeout(600);
  const sceneName = await page.getByTestId("active-scene-name").innerText();
  if (!sceneName.toLowerCase().includes("late-night city window")) {
    throw new Error(`${label}: scene did not persist, got ${sceneName}`);
  }
  const remainingTasks = await page.locator("[data-testid^='task-text-']").allInnerTexts();
  if (!remainingTasks.includes("Review chapter notes") || remainingTasks.includes("Ship MVP")) {
    throw new Error(`${label}: tasks did not persist correctly: ${remainingTasks.join(" | ")}`);
  }
  await page.getByTestId("clear-completed").click();
  const afterClear = await page.locator("[data-testid^='task-text-']").allInnerTexts();
  if (afterClear.includes("Write outline") || !afterClear.includes("Review chapter notes")) {
    throw new Error(`${label}: clear completed failed: ${afterClear.join(" | ")}`);
  }

  const afterReload = await overflow(page);
  const result = {
    label,
    paused,
    overflowBefore: beforeReload,
    overflowAfter: afterReload,
    consoleErrors: bucket.consoleErrors,
    pageErrors: bucket.pageErrors,
    networkErrors: bucket.networkErrors,
    sceneName,
    tasksAfterClear: afterClear,
  };
  await context.close();
  return result;
}

const server = await startServer();
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const desktop = await runViewport(browser, { width: 1280, height: 800 }, "desktop_1280x800");
  const laptop = await runViewport(browser, { width: 1366, height: 768 }, "laptop_1366x768");
  const mobile = await runViewport(browser, { width: 375, height: 812 }, "mobile_375x812");
  const report = { desktop, laptop, mobile };
  console.log(JSON.stringify(report, null, 2));
  const failures = [];
  for (const view of [desktop, laptop, mobile]) {
    if (view.overflowBefore.overflow || view.overflowAfter.overflow) failures.push(`${view.label} horizontal overflow`);
    if (view.consoleErrors.length) failures.push(`${view.label} console errors: ${view.consoleErrors.join(" || ")}`);
    if (view.pageErrors.length) failures.push(`${view.label} page errors: ${view.pageErrors.join(" || ")}`);
    if (view.networkErrors.length) failures.push(`${view.label} network errors: ${view.networkErrors.join(" || ")}`);
  }
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
} finally {
  await browser.close();
  server.close();
}
