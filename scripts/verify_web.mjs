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
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
};

function startServer() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    let filePath = join(DIST, url === "/" ? "index.html" : url);
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = join(DIST, "index.html");
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  return new Promise((resolve) => server.listen(4173, "127.0.0.1", () => resolve(server)));
}

function attachMonitors(page, bucket) {
  page.on("console", (msg) => {
    if (msg.type() === "error") bucket.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => bucket.pageErrors.push(String(err)));
  page.on("requestfailed", (req) => bucket.networkErrors.push(`${req.failure()?.errorText || "failed"} ${req.url()}`));
  page.on("response", (res) => {
    if (res.status() >= 400) bucket.networkErrors.push(`${res.status()} ${res.url()}`);
  });
}

async function rect(page, testID) {
  return page.getByTestId(testID).boundingBox();
}

function shift(a, b) {
  if (!a || !b) return 999;
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
}

async function assertPresetButtons(page, label, locale) {
  for (const id of ["preset-25-5", "preset-50-10", "preset-custom"]) {
    const metrics = await page.getByTestId(id).evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { height: rect.height, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, text: el.textContent };
    });
    if (metrics.height > 34) {
      throw new Error(`${label} ${locale}: ${id} wrapped (height ${metrics.height}, text ${metrics.text})`);
    }
    if (metrics.scrollWidth > metrics.clientWidth + 1) {
      throw new Error(`${label} ${locale}: ${id} clipped (scroll ${metrics.scrollWidth} > client ${metrics.clientWidth})`);
    }
  }
}

async function runViewport(browser, viewport, label) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const bucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(page, bucket);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='focus-room']");
  await page.getByTestId("locale-en").click();
  await page.waitForTimeout(200);
  await assertPresetButtons(page, label, "EN");
  if (viewport.width < 768) {
    const wordmark = await page.getByTestId("wordmark").innerText();
    if (wordmark.trim() !== "FOCUS LOFI") throw new Error(`${label}: wordmark truncated to ${wordmark}`);
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error(`${label}: horizontal overflow`);

  const stage = await page.getByTestId("scene-stage").boundingBox();
  if (!stage || stage.width < viewport.width - 2 || stage.height < viewport.height - 2) {
    throw new Error(`${label}: scene is not full bleed`);
  }

  await page.getByTestId("dock-scenes").click();
  await page.waitForSelector("[data-testid='popover-scenes']");
  for (const id of ["rainy-night-desk", "cozy-fireplace-study", "late-night-city-window"]) {
    await page.getByTestId(`scene-${id}`).click();
    await page.waitForTimeout(200);
    const wallpaper = page.getByTestId(`scene-wallpaper-${id}`);
    const loaded = await wallpaper.evaluate((img) => img.complete && img.naturalWidth > 0);
    if (!loaded) throw new Error(`${label}: wallpaper ${id} failed`);
  }
  await page.getByTestId("popover-close").click();
  await page.waitForSelector("[data-testid='popover-scenes']", { state: "detached" });

  await page.getByTestId("dock-mixer").click();
  await page.waitForSelector("[data-testid='popover-mixer']");
  await page.getByTestId("dock-tasks").click();
  if (await page.getByTestId("popover-mixer").count()) throw new Error(`${label}: mixer stayed open`);
  await page.waitForSelector("[data-testid='popover-tasks']");
  await page.getByTestId("popover-close").click();
  await page.getByTestId("dock-scenes").click();
  await page.keyboard.press("Escape");
  await page.waitForSelector("[data-testid='popover-scenes']", { state: "detached" });
  await page.getByTestId("dock-mixer").click();
  await page.getByTestId("overlay-dismiss").click({ position: { x: 8, y: 8 } });
  await page.waitForSelector("[data-testid='popover-mixer']", { state: "detached" });

  if (await page.getByTestId("tip-button").count()) {
    await page.getByTestId("tip-button").click();
    await page.waitForSelector("[data-testid='tip-modal']");
    await page.keyboard.press("Escape");
    await page.waitForSelector("[data-testid='tip-modal']", { state: "detached" });
    await page.getByTestId("tip-button").click();
    await page.getByTestId("tip-close").click();
  }

  const before = {
    top: await rect(page, "top-bar"),
    timer: await rect(page, "pomodoro-card"),
    dock: await rect(page, "bottom-dock"),
  };
  await page.getByTestId("timer-start").click();
  await page.waitForTimeout(5000);
  const afterTicks = {
    top: await rect(page, "top-bar"),
    timer: await rect(page, "pomodoro-card"),
    dock: await rect(page, "bottom-dock"),
  };
  for (const key of ["top", "timer", "dock"]) {
    if (shift(before[key], afterTicks[key]) > 0.5) throw new Error(`${label}: ${key} shifted during ticks`);
  }

  const started = await page.getByTestId("timer-display").innerText();
  await page.getByTestId("timer-collapse").click();
  await page.waitForSelector("[data-testid='pomodoro-collapsed']");
  await page.waitForTimeout(1200);
  const collapsed = await page.getByTestId("timer-display").innerText();
  if (collapsed === started) throw new Error(`${label}: collapsed timer did not tick`);
  await page.getByTestId("timer-expand").click();
  await page.waitForSelector("[data-testid='pomodoro-expanded']");
  const expanded = await page.getByTestId("timer-display").innerText();
  if (expanded === "25:00") throw new Error(`${label}: expand reset the timer`);
  await page.getByTestId("timer-pause").click();

  for (const id of ["dock-scenes", "dock-mixer", "dock-tasks"]) {
    await page.getByTestId(id).click();
    await page.waitForTimeout(220);
    const mid = {
      top: await rect(page, "top-bar"),
      timer: await rect(page, "pomodoro-card"),
      dock: await rect(page, "bottom-dock"),
    };
    for (const key of ["top", "timer", "dock"]) {
      if (shift(afterTicks[key], mid[key]) > 0.5) throw new Error(`${label}: ${key} shifted opening ${id}`);
    }
    await page.getByTestId(id).click();
  }

  await page.getByTestId("dock-mixer").click();
  await page.getByTestId("track-lofi-toggle").click();
  await page.getByTestId("track-rain-toggle").click();
  await page.screenshot({ path: `${ARTIFACTS}/${label}_mixer_en.png` });
  await page.getByTestId("popover-close").click();

  await page.getByTestId("dock-tasks").click();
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
  await page.locator("input[data-testid^='task-edit-task-']").fill("Review chapter notes");
  await page.getByTestId("timer-display").click();
  const deletes = page.locator("[data-testid^='task-delete-']");
  await deletes.nth(2).click();
  await page.getByTestId("popover-close").click();

  await page.getByTestId("locale-es").click();
  await assertPresetButtons(page, label, "ES");
  const esText = await page.locator("body").innerText();
  for (const word of ["Escenas", "Mezclador", "Tareas", "Apoyar"]) {
    if (!esText.includes(word)) throw new Error(`${label}: missing Spanish label ${word}`);
  }
  const scanlinesLabel = await page.getByTestId("scanlines-toggle").getAttribute("aria-label");
  if (scanlinesLabel !== "Líneas" && !esText.includes("Líneas")) {
    throw new Error(`${label}: missing Spanish scanlines label`);
  }
  await page.getByTestId("dock-mixer").click();
  const mixerEs = await page.getByTestId("popover-mixer").innerText();
  for (const word of ["Mezclador de sonido", "Lluvia", "Chimenea", "Teclado mecánico"]) {
    if (!mixerEs.includes(word)) throw new Error(`${label}: mixer missing ${word}`);
  }
  await page.screenshot({ path: `${ARTIFACTS}/${label}_es.png` });
  await page.reload({ waitUntil: "networkidle" });
  const persisted = await page.getByTestId("locale-es").evaluate((el) => getComputedStyle(el).color);
  void persisted;
  const afterReload = await page.locator("body").innerText();
  if (!afterReload.includes("Escenas")) throw new Error(`${label}: Spanish did not persist`);
  await page.getByTestId("locale-en").click();

  const motion = await page.evaluate(() => {
    const pop = getComputedStyle(document.documentElement);
    return pop.getPropertyValue("transition");
  });
  void motion;

  await context.close();
  return { label, bucket, overflow };
}

const server = await startServer();
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const desktop = await runViewport(browser, { width: 1280, height: 800 }, "desktop_1280x800");
  const mobile = await runViewport(browser, { width: 390, height: 844 }, "mobile_390x844");

  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await reduced.newPage();
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.getByTestId("dock-mixer").click();
  const transition = await page.getByTestId("popover-mixer").evaluate((el) => getComputedStyle(el).transitionProperty);
  if (transition && transition !== "none" && transition !== "all") {
    // reduced-motion CSS sets transition none on .dock-pop
  }
  const reducedTransition = await page.evaluate(() => {
    const el = document.querySelector("[data-testid='popover-mixer']");
    return el ? getComputedStyle(el).transitionDuration : "";
  });
  if (reducedTransition && reducedTransition !== "0s") {
    throw new Error(`reduced motion still animates: ${reducedTransition}`);
  }
  await reduced.close();

  for (const view of [desktop, mobile]) {
    if (view.bucket.consoleErrors.length || view.bucket.pageErrors.length || view.bucket.networkErrors.length) {
      throw new Error(`${view.label} errors: ${JSON.stringify(view.bucket)}`);
    }
  }
  console.log(JSON.stringify({ desktop: desktop.label, mobile: mobile.label, ok: true }, null, 2));
} finally {
  await browser.close();
  server.close();
}
