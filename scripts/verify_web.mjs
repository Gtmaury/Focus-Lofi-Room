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
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".json": "application/json",
};

const testState = { manifest: null, files: new Map() };

function startServer() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    if (url === "/test-tracks.json") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-cache" });
      res.end(JSON.stringify(testState.manifest));
      return;
    }
    if (url.startsWith("/test-audio/")) {
      const file = testState.files.get(url);
      if (!file) {
        res.writeHead(404);
        res.end("missing");
        return;
      }
      res.writeHead(200, { "Content-Type": "audio/wav" });
      res.end(file);
      return;
    }
    let filePath = join(DIST, url === "/" ? "index.html" : url);
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = join(DIST, "index.html");
    res.writeHead(200, { "Content-Type": MIME[extname(filePath)] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  return new Promise((resolve) => server.listen(4173, "127.0.0.1", () => resolve(server)));
}

function makeToneWav(seconds = 1.2, freq = 440) {
  const sampleRate = 8000;
  const samples = Math.floor(sampleRate * seconds);
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i += 1) {
    const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.2;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buffer;
}

function track(id, title, file) {
  return {
    id,
    title,
    artist: "Test Artist",
    durationSec: 1.2,
    url: `http://127.0.0.1:4173/test-audio/${file}`,
    mood: "chill",
    tier: "free",
  };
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

async function setLocale(page, code) {
  const toggle = page.getByTestId("locale-toggle");
  const current = (await toggle.innerText()).trim().toLowerCase();
  if (current !== code) await toggle.click();
}

async function assertShell(page, label, viewport) {
  const topBarBox = await rect(page, "top-bar");
  const dockBox = await rect(page, "bottom-dock");
  if (!topBarBox || !dockBox) throw new Error(`${label}: missing top bar or dock`);
  if (topBarBox.x < 0 || topBarBox.x + topBarBox.width > viewport.width + 1) {
    throw new Error(`${label}: top bar clips horizontally`);
  }

  if (await page.getByTestId("crt-toggle").count()) throw new Error(`${label}: CRT toggle still rendered`);
  if (await page.getByTestId("scanlines-toggle").count()) throw new Error(`${label}: scanlines toggle still rendered`);

  const stage = await page.getByTestId("scene-stage").boundingBox();
  if (!stage || stage.width < viewport.width - 2 || stage.height < viewport.height - 2) {
    throw new Error(`${label}: scene is not full bleed`);
  }
  const vignette = await page.getByTestId("crt-vignette").boundingBox();
  if (!vignette || vignette.width < viewport.width - 1 || vignette.height < viewport.height - 1) {
    throw new Error(`${label}: CRT vignette is not edge-to-edge (${JSON.stringify(vignette)})`);
  }
  const overlayNodes = await page.evaluate(() => {
    const root = document.querySelector("[data-testid='crt-glow']");
    return root ? root.querySelectorAll("div").length : -1;
  });
  if (overlayNodes < 0 || overlayNodes > 4) {
    throw new Error(`${label}: CRT overlay renders ${overlayNodes} view nodes, expected a lightweight overlay`);
  }
  if (await page.getByTestId("crt-scanlines").count()) {
    throw new Error(`${label}: heavy scanline stack is still rendered`);
  }
  const frameWidth = await page.getByTestId("crt-vignette").evaluate((el) => getComputedStyle(el).borderWidth);
  if (parseFloat(frameWidth) > 0) throw new Error(`${label}: CRT overlay still draws a ${frameWidth} dark frame`);

  const activeTab = await page.evaluate(() => {
    const dock = document.querySelector("[data-testid='bottom-dock']");
    const dot = document.querySelector("[data-testid='brand-dot']");
    if (!dock || !dot) return [];
    const accent = getComputedStyle(dot).backgroundColor;
    return [...dock.querySelectorAll("svg")].filter((svg) => getComputedStyle(svg).color === accent).length;
  });
  if (activeTab !== 0) throw new Error(`${label}: ${activeTab} dock tab(s) look active with no sheet open`);

  const locale = await page.getByTestId("locale-toggle").boundingBox();
  if (!locale || locale.width < 44 || locale.height < 44) throw new Error(`${label}: locale toggle below 44px`);
  if (topBarBox.x + topBarBox.width > viewport.width - 11) {
    throw new Error(`${label}: top bar right edge overflows`);
  }

  for (const id of ["dock-scenes", "dock-mixer", "dock-tasks", "master-mute"]) {
    const box = await rect(page, id);
    if (!box || box.height < 44 || box.width < 44) {
      throw new Error(`${label}: ${id} tap target is ${box ? `${box.width}x${box.height}` : "missing"}`);
    }
  }

  const dockRadius = await page.getByTestId("bottom-dock").evaluate((el) => getComputedStyle(el).borderRadius);
  if (parseFloat(dockRadius) < 20) throw new Error(`${label}: dock is not a unified pill (${dockRadius})`);
}

const SCENES = [
  "atlantean-archive",
  "rainy-kyoto-alley",
  "midnight-night-train",
  "greenhouse-observatory",
  "sunset-rooftop-cafe",
  "snowy-alpine-hearth",
];
const SCENE_ACCENTS = ["rgb(56, 217, 217)", "rgb(255, 107, 74)", "rgb(242, 184, 102)", "rgb(110, 231, 160)", "rgb(255, 142, 110)", "rgb(245, 166, 75)"];

async function assertSheets(page, label, dockBox, topBarBox, viewport) {
  await page.getByTestId("dock-scenes").click();
  await page.waitForSelector("[data-testid='popover-scenes']");
  for (const id of SCENES) {
    if (!(await page.getByTestId(`scene-${id}`).count())) throw new Error(`${label}: missing scene card ${id}`);
  }
  if (await page.locator("[data-testid^='lock']").count()) throw new Error(`${label}: a scene lock badge is rendered`);
  for (const id of SCENES) {
    const thumb = page.getByTestId(`scene-thumb-${id}`);
    const metrics = await thumb.evaluate((el) => ({
      tag: el.tagName,
      loaded: el.tagName === "IMG" ? el.complete && el.naturalWidth > 0 : true,
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      src: el.getAttribute("src") || "",
    }));
    if (!metrics.loaded) throw new Error(`${label}: thumbnail ${id} did not load`);
    if (!metrics.src.includes(`/scenes/mobile/${id}.webp`)) throw new Error(`${label}: thumbnail ${id} src is ${metrics.src}`);
    if (metrics.width < 60 || metrics.height < 60) {
      throw new Error(`${label}: thumbnail ${id} is too small (${metrics.width}x${metrics.height})`);
    }
    if (viewport.width < 768 && metrics.height <= metrics.width) {
      throw new Error(`${label}: mobile thumbnail ${id} is not portrait (${metrics.width}x${metrics.height})`);
    }
  }

  const scenesBox = await rect(page, "popover-scenes");
  if (!scenesBox) throw new Error(`${label}: scenes sheet missing`);
  if (scenesBox.y < topBarBox.y + topBarBox.height - 1) throw new Error(`${label}: scenes sheet overlaps top bar`);
  if (scenesBox.y + scenesBox.height > dockBox.y + 1) throw new Error(`${label}: scenes sheet overlaps dock`);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_scenes.png` });

  for (const [index, id] of SCENES.entries()) {
    await page.getByTestId(`scene-${id}`).click();
    await page.waitForTimeout(260);
    const wallpaper = page.getByTestId(`scene-wallpaper-${id}`);
    const info = await wallpaper.evaluate((img) => ({ loaded: img.complete && img.naturalWidth > 0, src: img.getAttribute("src") || "" }));
    if (!info.loaded) throw new Error(`${label}: wallpaper ${id} failed`);
    if (!info.src.includes(`/scenes/mobile/${id}.webp`)) throw new Error(`${label}: wallpaper ${id} used ${info.src}`);
    const accent = await page.getByTestId("timer-start").evaluate((el) => getComputedStyle(el).backgroundColor);
    if (accent !== SCENE_ACCENTS[index]) throw new Error(`${label}: accent for ${id} was ${accent}, expected ${SCENE_ACCENTS[index]}`);
    const dot = await page.getByTestId("brand-dot").evaluate((el) => getComputedStyle(el).backgroundColor);
    if (dot !== accent) throw new Error(`${label}: brand dot ${dot} differs from accent ${accent} for ${id}`);
  }
  await page.getByTestId("scene-atlantean-archive").click();
  await page.waitForTimeout(200);
  await page.getByTestId("popover-close").click();
  await page.waitForSelector("[data-testid='popover-scenes']", { state: "detached" });

  await page.getByTestId("dock-mixer").click();
  await page.waitForSelector("[data-testid='popover-mixer']");
  const mixerText = await page.getByTestId("popover-mixer").innerText();
  for (const word of ["Music", "Rain", "Fireplace", "Vinyl Crackle", "Café"]) {
    if (!mixerText.includes(word)) throw new Error(`${label}: mixer missing ${word}`);
  }
  if (!mixerText.includes("AMBIENT CHANNELS")) throw new Error(`${label}: ambient channels label missing`);
  for (const id of ["lofi", "rain", "fireplace", "vinyl", "cafe"]) {
    if (!(await page.getByTestId(`track-${id}-volume-label`).count())) throw new Error(`${label}: missing ${id} percent`);
  }
  const mixerBox = await rect(page, "popover-mixer");
  if (mixerBox.y + mixerBox.height > dockBox.y + 1) throw new Error(`${label}: mixer sheet overlaps dock`);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_mixer.png` });

  // The catalog has four real bundled tracks; chips must render them.
  for (const id of ["midnight-study", "rainy-kyoto", "starlight-drift", "sunday-espresso"]) {
    if (!(await page.getByTestId(`track-chip-${id}`).count())) throw new Error(`${label}: missing track chip ${id}`);
  }

  await page.getByTestId("track-lofi-toggle").click();
  await page.waitForTimeout(700);
  const firstTitle = await page.getByTestId("now-playing-title").innerText();
  if (!firstTitle || firstTitle.includes("Built-in")) throw new Error(`${label}: now playing read ${firstTitle}`);

  await page.getByTestId("music-next").click();
  await page.waitForTimeout(600);
  const nextTitle = await page.getByTestId("now-playing-title").innerText();
  if (nextTitle === firstTitle) throw new Error(`${label}: Next did not switch tracks`);
  await page.getByTestId("music-prev").click();
  await page.waitForTimeout(600);
  const prevTitle = await page.getByTestId("now-playing-title").innerText();
  if (prevTitle === nextTitle) throw new Error(`${label}: Previous did not switch tracks`);

  await page.getByTestId("track-chip-sunday-espresso").click();
  await page.waitForTimeout(600);
  const chipTitle = await page.getByTestId("now-playing-title").innerText();
  if (!chipTitle.includes("Sunday Espresso")) throw new Error(`${label}: chip played ${chipTitle}`);

  const shuffleBefore = await page.getByTestId("music-shuffle").evaluate((el) => getComputedStyle(el).borderTopWidth);
  await page.getByTestId("music-shuffle").click();
  await page.waitForTimeout(200);
  const shuffleAfter = await page.getByTestId("music-shuffle").evaluate((el) => getComputedStyle(el).borderTopWidth);
  if (shuffleBefore === shuffleAfter) throw new Error(`${label}: Shuffle did not toggle (${shuffleBefore})`);
  await page.getByTestId("music-shuffle").click();
  await page.waitForTimeout(200);

  // Pause must stop playback and stay stopped.
  await page.waitForTimeout(400);
  await page.getByTestId("music-play").click();
  await page.waitForTimeout(400);
  const pauseLabel = await page.getByTestId("music-play").getAttribute("aria-label");
  if (pauseLabel !== "Start" && pauseLabel !== "Iniciar") throw new Error(`${label}: pause button read ${pauseLabel}`);
  await page.waitForTimeout(5200);
  const stillPaused = await page.getByTestId("music-play").getAttribute("aria-label");
  if (stillPaused !== pauseLabel) {
    throw new Error(`${label}: music restarted itself after pause (${stillPaused})`);
  }

  await page.getByTestId("track-rain-toggle").click();
  await page.getByTestId("track-vinyl-toggle").click();
  await page.getByTestId("track-cafe-toggle").click();
  const mixerMetrics = await page.getByTestId("popover-mixer").evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  if (mixerMetrics.scrollHeight > mixerMetrics.clientHeight + 1) {
    throw new Error(`${label}: mixer sheet scrolls ${mixerMetrics.scrollHeight} > ${mixerMetrics.clientHeight}`);
  }
  await page.getByTestId("popover-close").click();
  await page.waitForSelector("[data-testid='popover-mixer']", { state: "detached" });

  await page.getByTestId("dock-tasks").click();
  await page.waitForSelector("[data-testid='popover-tasks']");
  for (const text of ["Write outline", "Review notes", "Ship MVP"]) {
    await page.getByTestId("task-input").fill(text);
    await page.getByTestId("task-add").click();
  }
  const toggles = page.locator("[data-testid^='task-toggle-']");
  await toggles.nth(0).click();
  const progress = await page.getByTestId("task-progress").innerText();
  if (!progress.includes("1 / 3")) throw new Error(`${label}: task progress read ${progress}`);
  const badge = await page.getByTestId("dock-tasks").innerText();
  if (!badge.includes("2")) throw new Error(`${label}: dock badge should count 2 open tasks, read ${badge}`);
  const editButtons = page.locator("[data-testid^='task-edit-btn-']");
  await editButtons.nth(1).click();
  await page.locator("input[data-testid^='task-edit-task-']").fill("Review chapter notes");
  await page.getByTestId("timer-display").click();
  const deletes = page.locator("[data-testid^='task-delete-']");
  await deletes.nth(2).click();
  const tasksBox = await rect(page, "popover-tasks");
  if (tasksBox.y + tasksBox.height > dockBox.y + 1) throw new Error(`${label}: tasks sheet overlaps dock`);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_tasks.png` });
  await page.getByTestId("popover-close").click();
  await page.waitForSelector("[data-testid='popover-tasks']", { state: "detached" });
}

async function assertTimer(page, label) {
  for (const mode of ["mode-focus", "mode-short", "mode-long"]) {
    if (!(await page.getByTestId(mode).count())) throw new Error(`${label}: missing ${mode}`);
  }
  await page.getByTestId("mode-long").click();
  await page.waitForTimeout(150);
  const longDisplay = await page.getByTestId("timer-display").innerText();
  if (longDisplay !== "50:00") throw new Error(`${label}: long mode showed ${longDisplay}`);
  await page.getByTestId("mode-focus").click();
  await page.waitForTimeout(150);

  const before = { top: await rect(page, "top-bar"), timer: await rect(page, "pomodoro-card"), dock: await rect(page, "bottom-dock") };
  await page.getByTestId("timer-start").click();
  await page.waitForTimeout(4000);
  const after = { top: await rect(page, "top-bar"), timer: await rect(page, "pomodoro-card"), dock: await rect(page, "bottom-dock") };
  for (const key of ["top", "timer", "dock"]) {
    if (shift(before[key], after[key]) > 0.5) throw new Error(`${label}: ${key} shifted during ticks`);
  }
  const started = await page.getByTestId("timer-display").innerText();
  if (started === "25:00") throw new Error(`${label}: timer did not start`);
  await page.getByTestId("timer-collapse").click();
  await page.waitForSelector("[data-testid='pomodoro-collapsed']");
  await page.getByTestId("timer-expand").click();
  await page.waitForSelector("[data-testid='pomodoro-expanded']");
  await page.getByTestId("timer-pause").click();
  await page.getByTestId("timer-reset").click();
  await page.waitForTimeout(200);
  const reset = await page.getByTestId("timer-display").innerText();
  if (reset !== "25:00") throw new Error(`${label}: reset showed ${reset}`);

  // Short mode is a distinct 15/3 preset.
  await page.getByTestId("mode-short").click();
  await page.waitForTimeout(150);
  const shortDisplay = await page.getByTestId("timer-display").innerText();
  if (shortDisplay !== "15:00") throw new Error(`${label}: Short showed ${shortDisplay}`);
  const shortBorder = await page.getByTestId("mode-short").evaluate((el) => getComputedStyle(el).borderColor);
  const mutedBorder = await page.getByTestId("mode-long").evaluate((el) => getComputedStyle(el).borderColor);
  if (shortBorder === mutedBorder) throw new Error(`${label}: Short did not highlight`);
  await page.getByTestId("mode-focus").click();
  await page.waitForTimeout(150);

  // Opening Custom must not disturb a running timer.
  await page.getByTestId("timer-start").click();
  await page.waitForTimeout(1200);
  await page.getByTestId("preset-custom").click();
  await page.waitForTimeout(1400);
  if (!(await page.getByTestId("timer-pause").count())) {
    throw new Error(`${label}: opening Custom stopped the running timer`);
  }
  const customDisplay = await page.getByTestId("timer-display").innerText();
  if (customDisplay === "25:00") throw new Error(`${label}: opening Custom reset the running timer`);
  await page.getByTestId("preset-custom").click();
  await page.getByTestId("timer-pause").click();

  // Skip advances the phase.
  await page.getByTestId("timer-skip").click();
  await page.waitForTimeout(200);
  const skipped = await page.getByTestId("timer-display").innerText();
  if (skipped !== "05:00") throw new Error(`${label}: Skip showed ${skipped}`);
  await page.getByTestId("timer-reset").click();
}

async function runViewport(browser, viewport, label) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const bucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(page, bucket);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("focus-lofi:tracks-manifest");
    localStorage.removeItem("focus-lofi:music");
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='focus-room']");
  await setLocale(page, "en");
  await page.waitForTimeout(200);

  const topBarBox = await rect(page, "top-bar");
  const dockBox = await rect(page, "bottom-dock");
  await assertShell(page, label, viewport);
  await page.screenshot({ path: `${ARTIFACTS}/${label}_home.png` });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error(`${label}: horizontal overflow`);

  const wordmark = await page.getByTestId("wordmark").innerText();
  if (wordmark.trim() !== "Focus Lofi Room") throw new Error(`${label}: wordmark is ${wordmark}`);

  await assertTimer(page, label);
  await assertSheets(page, label, dockBox, topBarBox, viewport);

  await page.getByTestId("master-mute").click();
  await page.waitForTimeout(150);
  const muteLabel = await page.getByTestId("master-mute").getAttribute("aria-label");
  if (!muteLabel) throw new Error(`${label}: mute lost its label`);
  await page.getByTestId("master-mute").click();

  await setLocale(page, "es");
  await page.waitForTimeout(200);
  const esText = await page.locator("body").innerText();
  for (const word of ["Escenas", "Mezcla", "Tareas", "Silencio", "Enfoque", "Corto", "Largo"]) {
    if (!esText.includes(word)) throw new Error(`${label}: missing Spanish label ${word}`);
  }
  await page.getByTestId("dock-scenes").click();
  const scenesEs = await page.getByTestId("popover-scenes").innerText();
  for (const word of ["Archivo Atlante", "Callejón de Kioto", "Tren Nocturno", "Invernadero Estelar", "Azotea al Atardecer", "Cabaña Alpina"]) {
    if (!scenesEs.includes(word)) throw new Error(`${label}: scenes sheet missing ${word}`);
  }
  await page.getByTestId("popover-close").click();
  await page.getByTestId("dock-mixer").click();
  const mixerEs = await page.getByTestId("popover-mixer").innerText();
  for (const word of ["Mezclador de sonido", "Lluvia", "Chimenea", "Vinilo", "Café", "CANALES AMBIENTALES"]) {
    if (!mixerEs.includes(word)) throw new Error(`${label}: mixer missing ${word}`);
  }
  await page.screenshot({ path: `${ARTIFACTS}/${label}_es.png` });
  await page.getByTestId("popover-close").click();

  await page.reload({ waitUntil: "networkidle" });
  const persisted = (await page.getByTestId("locale-toggle").innerText()).trim();
  if (persisted !== "ES") throw new Error(`${label}: Spanish locale did not persist (${persisted})`);
  const persistedScene = await page.evaluate(() => localStorage.getItem("focus-lofi:scene"));
  if (persistedScene && persistedScene !== "atlantean-archive") {
    throw new Error(`${label}: unexpected persisted scene ${persistedScene}`);
  }
  await setLocale(page, "en");

  await page.evaluate(() => localStorage.setItem("focus-lofi:scene", "rainy-night-desk"));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-testid='scene-wallpaper-atlantean-archive']");
  const fallbackWallpaper = await page.getByTestId("scene-wallpaper-atlantean-archive").evaluate((img) => img.getAttribute("src"));
  if (!fallbackWallpaper?.includes("atlantean-archive")) {
    throw new Error(`${label}: legacy stored scene did not fall back (${fallbackWallpaper})`);
  }

  await context.close();
  return { label, bucket, overflow };
}

for (const [name, freq] of [
  ["one.wav", 330],
  ["two.wav", 392],
  ["three.wav", 440],
  ["four.wav", 494],
]) {
  testState.files.set(`/test-audio/${name}`, makeToneWav(1.4, freq));
}
testState.manifest = {
  version: 2,
  updatedAt: "2026-12-22T11:00:00.000Z",
  tracks: [
    track("t1", "Midnight Rain", "one.wav"),
    track("t2", "Warm Tape", "two.wav"),
    track("t3", "3AM Study", "three.wav"),
    track("t4", "Fourth Added", "four.wav"),
  ],
};

const server = await startServer();
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});

try {
  const desktop = await runViewport(browser, { width: 1280, height: 800 }, "desktop_1280x800");
  const mobile = await runViewport(browser, { width: 390, height: 844 }, "mobile_390x844");
  const mobileWide = await runViewport(browser, { width: 412, height: 915 }, "mobile_412x915");
  const mobileNarrow = await runViewport(browser, { width: 360, height: 800 }, "mobile_360x800");

  const fallbackContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const fallbackPage = await fallbackContext.newPage();
  const fallbackBucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(fallbackPage, fallbackBucket);
  testState.manifest = null;
  await fallbackPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await fallbackPage.evaluate(() => localStorage.clear());
  await fallbackPage.reload({ waitUntil: "networkidle" });
  await setLocale(fallbackPage, "en");
  await fallbackPage.getByTestId("dock-mixer").click();
  await fallbackPage.getByTestId("track-lofi-toggle").click();
  await fallbackPage.waitForTimeout(900);
  const fallbackTitle = await fallbackPage.getByTestId("now-playing-title").innerText();
  if (fallbackTitle.includes("Built-in synth")) {
    throw new Error(`bundled catalog fell back to the synth: ${fallbackTitle}`);
  }
  const unexpectedFallbackConsole = fallbackBucket.consoleErrors.filter(
    (item) => !item.includes("404") && !item.includes("missing.wav"),
  );
  if (fallbackBucket.pageErrors.length || unexpectedFallbackConsole.length) {
    throw new Error(`fallback errors: ${JSON.stringify(fallbackBucket)}`);
  }
  await fallbackContext.close();

  const reduced = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const page = await reduced.newPage();
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.getByTestId("dock-mixer").click();
  const reducedTransition = await page.evaluate(() => {
    const el = document.querySelector("[data-testid='popover-mixer']");
    return el ? getComputedStyle(el).transitionDuration : "";
  });
  if (reducedTransition && reducedTransition !== "0s") {
    throw new Error(`reduced motion still animates: ${reducedTransition}`);
  }
  if (await page.getByTestId("crt-roll").count()) throw new Error("reduced motion still animates the CRT roll");
  await reduced.close();

  for (const view of [desktop, mobile, mobileWide, mobileNarrow]) {
    const unexpectedNetwork = view.bucket.networkErrors.filter((item) => !item.includes("/test-audio/missing.wav"));
    if (view.bucket.consoleErrors.length || view.bucket.pageErrors.length || unexpectedNetwork.length) {
      throw new Error(`${view.label} errors: ${JSON.stringify(view.bucket)}`);
    }
  }
  console.log(JSON.stringify({ desktop: desktop.label, mobile: mobile.label, ok: true }, null, 2));
} finally {
  await browser.close();
  server.close();
}
