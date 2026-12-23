import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";

const DIST = new URL("../dist", import.meta.url).pathname;
const SHOTS = process.env.VERIFY_SHOTS_DIR || "/tmp/verify-web";
mkdirSync(SHOTS, { recursive: true });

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
    const body = readFileSync(filePath);
    const type = MIME[extname(filePath)] || "application/octet-stream";
    // Seeking in <audio> needs range requests.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Number(range[2]) : body.length - 1;
      res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${body.length}` });
      res.end(body.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes" });
    res.end(body);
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

async function introDone(page) {
  await page.getByTestId("crt-intro").waitFor({ state: "detached", timeout: 5000 });
}

/** Times the power-on intro from inside the page: the frame it starts until it leaves the DOM. */
const WATCH_INTRO = () => {
  window.__intro = { seen: false, started: null, ended: null };
  new MutationObserver(() => {
    const intro = document.querySelector("[data-testid='crt-intro']");
    if (intro) window.__intro.seen = true;
    if (document.querySelector("[data-testid='crt-intro-running']")) window.__intro.started ??= performance.now();
    if (window.__intro.seen && !intro) window.__intro.ended ??= performance.now();
  }).observe(document, { childList: true, subtree: true });
};

async function assertIntro(browser, viewport, label) {
  const result = {};
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({ viewport, reducedMotion });
    const page = await context.newPage();
    await page.addInitScript(WATCH_INTRO);
    await page.goto("http://127.0.0.1:4173/", { waitUntil: "commit" });
    if (reducedMotion === "reduce") {
      await page.waitForSelector("[data-testid='focus-room']");
      if (await page.getByTestId("crt-intro").isVisible()) throw new Error(`${label}: intro is visible under reduced motion`);
      await introDone(page);
      if ((await page.evaluate(() => window.__intro.started)) != null) throw new Error(`${label}: intro animated under reduced motion`);
      await page.waitForTimeout(300);
      if (await page.getByTestId("ambient-particle").count()) throw new Error(`${label}: particles render under reduced motion`);
    } else {
      await page.waitForFunction(() => window.__intro.ended != null, null, { timeout: 8000 });
      const intro = await page.evaluate(() => window.__intro);
      const ms = Math.round(intro.ended - intro.started);
      if (intro.started == null || ms < 450 || ms > 750) throw new Error(`${label}: intro ran ${ms}ms`);
      result.introMs = ms;
      // Client navigation must not replay it.
      await page.waitForTimeout(700);
      if (await page.getByTestId("crt-intro").count()) throw new Error(`${label}: intro came back`);
    }
    await context.close();
  }
  return result.introMs;
}

async function assertScenesGrid(page, label, viewport, activeWord) {
  const report = await page.getByTestId("popover-scenes").evaluate((sheet) => {
    const box = sheet.getBoundingClientRect();
    const scrollers = [sheet, ...sheet.querySelectorAll("*")].filter((el) => {
      const overflow = getComputedStyle(el).overflowY;
      return (overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight;
    });
    const tiles = [...sheet.querySelectorAll("[role='button'][aria-pressed]")].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        id: el.dataset.testid,
        pressed: el.getAttribute("aria-pressed") === "true",
        border: getComputedStyle(el).borderTopWidth,
        badge: Boolean(el.querySelector("[data-testid='scene-active-check']")),
        text: el.innerText,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        inside: rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1 && rect.left >= box.left - 1 && rect.right <= box.right + 1,
      };
    });
    return { scroll: sheet.scrollHeight, client: sheet.clientHeight, scrollers: scrollers.length, bottom: box.bottom, tiles };
  });
  const { tiles } = report;
  const fail = (why) => {
    throw new Error(`${label}: scenes grid ${why} ${JSON.stringify(report)}`);
  };
  if (tiles.length !== 6) fail("does not have 6 tiles");
  if (report.scroll > report.client || report.scrollers) fail("scrolls");
  if (tiles.some((tile) => !tile.inside || tile.top + tile.height > viewport.height)) fail("has a clipped tile");
  if (new Set(tiles.map((tile) => Math.round(tile.left))).size !== 2) fail("is not 2 columns");
  const active = tiles.filter((tile) => tile.pressed);
  if (active.length !== 1 || tiles.filter((tile) => tile.badge).length !== 1 || !active[0].badge) fail("does not mark exactly one tile");
  if (active[0].border !== "3px" || !active[0].text.includes(activeWord)) fail("active marker is weak");
  return Math.round(tiles[0].height);
}

async function assertMotion(page, label) {
  const particles = () => page.getByTestId("ambient-particle");
  const transforms = () => particles().evaluateAll((nodes) => nodes.slice(0, 4).map((node) => getComputedStyle(node).transform).join("|"));
  const counts = {};
  await page.getByTestId("dock-scenes").click();
  for (const [index, id] of [...SCENES.slice(1), SCENES[0]].entries()) {
    await page.getByTestId(`scene-${id}`).click();
    await page.waitForTimeout(60);
    const during = await particles().count();
    if (during > 40) throw new Error(`${label}: ${during} particles during the fade to ${id}`);
    await page.waitForTimeout(520);
    const overlays = page.locator("[data-testid^='ambient-overlay-']");
    if ((await overlays.count()) !== 1) throw new Error(`${label}: ${await overlays.count()} overlays after selecting ${id}`);
    const overlay = page.getByTestId(`ambient-overlay-${id}`);
    const style = await overlay.evaluate((el) => ({ events: getComputedStyle(el).pointerEvents, hidden: el.getAttribute("aria-hidden") }));
    if (style.events !== "none" || style.hidden !== "true") throw new Error(`${label}: overlay ${id} is ${JSON.stringify(style)}`);
    counts[id] = await particles().count();
    if (counts[id] < 1 || counts[id] > 40) throw new Error(`${label}: ${id} has ${counts[id]} particles`);
    const before = await transforms();
    await page.waitForTimeout(250);
    if ((await transforms()) === before) throw new Error(`${label}: ${id} particles do not move`);
    await assertScenesGrid(page, `${label} ${index}`, page.viewportSize(), "Active");
  }
  await page.getByTestId("popover-close").click();

  const setVisibility = (state) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await setVisibility("hidden");
  await page.waitForTimeout(200);
  const paused = await transforms();
  await page.waitForTimeout(500);
  if ((await transforms()) !== paused) throw new Error(`${label}: particles keep moving in the background`);
  await setVisibility("visible");
  await page.waitForTimeout(300);
  if ((await transforms()) === paused) throw new Error(`${label}: particles did not resume`);
  return counts;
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

const TRACK_TITLES = [
  "Warm Fuzz",
  "Projector Screen",
  "Wave Maker",
  "A Little Shade",
  "Still Life",
  "Bubbles",
  "One Night in France",
  "Tokyo Sunset",
  "Snow Drift",
];
const TRACK_IDS = TRACK_TITLES.map((title) => title.toLowerCase().replaceAll(" ", "-"));

/** Keeps a handle on the detached <audio> elements the app creates. */
const CAPTURE_AUDIO = () => {
  const Original = window.Audio;
  window.__audios = [];
  window.Audio = function Audio(...args) {
    const audio = new Original(...args);
    window.__audios.push(audio);
    return audio;
  };
};

async function assertNoOverlap(page, label, sheetId, viewport) {
  const card = await rect(page, "pomodoro-card");
  const sheet = await rect(page, sheetId);
  const top = await rect(page, "top-bar");
  if (!card || !sheet) throw new Error(`${label}: missing card or ${sheetId}`);
  const intersects =
    sheet.x < card.x + card.width && sheet.x + sheet.width > card.x && sheet.y < card.y + card.height && sheet.y + sheet.height > card.y;
  if (intersects) throw new Error(`${label}: ${sheetId} intersects the Pomodoro card ${JSON.stringify({ card, sheet })}`);
  if (sheet.y < top.y + top.height) throw new Error(`${label}: ${sheetId} covers the top bar`);
  if (viewport.width < 768) {
    const gap = sheet.y - (card.y + card.height);
    if (gap < 8) throw new Error(`${label}: ${sheetId} is only ${gap}px below the Pomodoro card`);
    if (!(await page.getByTestId("pomodoro-collapsed").count())) throw new Error(`${label}: timer did not collapse for ${sheetId}`);
    return gap;
  }
  return null;
}

const toSeconds = (text) => text.split(":").reduce((total, part) => total * 60 + Number(part), 0);

async function assertOverlap(page, label, viewport) {
  const mobile = viewport.width < 768;
  const gaps = [];
  for (const prior of ["pomodoro-expanded", "pomodoro-collapsed"]) {
    if (prior === "pomodoro-collapsed") await page.getByTestId("timer-collapse").click();
    for (const running of [false, true]) {
      if (running) await page.getByTestId("timer-start").click();
      for (const name of ["mixer", "scenes", "tasks"]) {
        const before = await page.getByTestId("timer-display").innerText();
        await page.getByTestId(`dock-${name}`).click();
        await page.waitForSelector(`[data-testid='popover-${name}']`);
        await page.waitForTimeout(250);
        const gap = await assertNoOverlap(page, label, `popover-${name}`, viewport);
        if (gap != null) gaps.push(gap);
        if (!running && prior === "pomodoro-expanded") await page.screenshot({ path: `${SHOTS}/${label}_open_${name}.png` });
        await page.getByTestId("popover-close").click();
        await page.waitForSelector(`[data-testid='popover-${name}']`, { state: "detached" });
        if (!(await page.getByTestId(prior).count())) throw new Error(`${label}: ${prior} not restored after ${name}`);
        const after = await page.getByTestId("timer-display").innerText();
        const drift = toSeconds(before) - toSeconds(after);
        if (running ? drift < 0 || drift > 3 : drift !== 0) throw new Error(`${label}: ${name} changed the timer ${before} -> ${after}`);
        if (running && !(await page.getByTestId("timer-pause").count())) throw new Error(`${label}: ${name} stopped the timer`);
        if (!running && !(await page.getByTestId("timer-start").count())) throw new Error(`${label}: ${name} started the timer`);
      }
      if (running) {
        await page.getByTestId("timer-pause").click();
        if (prior === "pomodoro-expanded") await page.getByTestId("timer-reset").click();
      }
    }
  }
  await page.getByTestId("timer-expand").click();
  await page.getByTestId("timer-reset").click();

  // Expanding the timer over an open sheet closes the sheet instead of covering it.
  if (mobile) {
    await page.getByTestId("dock-mixer").click();
    await page.getByTestId("timer-expand").click();
    await page.waitForSelector("[data-testid='popover-mixer']", { state: "detached" });
    await page.waitForSelector("[data-testid='pomodoro-expanded']");
  }
  return gaps.length ? Math.min(...gaps) : null;
}

async function assertFraming(page, label, viewport) {
  const tall = viewport.width < 768 && viewport.width / viewport.height < 9 / 16 - 0.005;
  const art = page.locator("[data-testid^='scene-art-']").last();
  const info = await art.evaluate((img) => {
    const box = img.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height, natural: img.naturalWidth / img.naturalHeight, loaded: img.complete && img.naturalWidth > 0 };
  });
  if (!info.loaded) throw new Error(`${label}: wallpaper did not load`);
  if (!tall) {
    if (Math.abs(info.width - viewport.width) > 1 || Math.abs(info.height - viewport.height) > 1) {
      throw new Error(`${label}: wallpaper is not full bleed ${JSON.stringify(info)}`);
    }
    return;
  }
  const croppedX = 1 - viewport.width / info.width;
  if (Math.abs(info.x) > 1 || Math.abs(croppedX) > 0.005 || Math.abs(info.width / info.height - info.natural) > 0.005) {
    throw new Error(`${label}: tall framing crops the art ${JSON.stringify(info)}`);
  }
}

/** Samples the bands above and below the art with the UI hidden: neither may be a black or flat bar. */
async function assertNoBars(page, label, viewport) {
  const art = await page.locator("[data-testid^='scene-art-']").last().boundingBox();
  const hide = await page.addStyleTag({
    content: "[data-testid='focus-room'] * { visibility: hidden } [data-testid='scene-stage'], [data-testid='scene-stage'] * { visibility: visible } [data-testid='crt-glow'], [data-testid='crt-glow'] * { visibility: hidden }",
  });
  const png = (await page.screenshot()).toString("base64");
  await hide.evaluate((node) => node.remove());
  const bands = [
    { y: 0, height: Math.floor(art.y) },
    { y: Math.ceil(art.y + art.height), height: Math.floor(viewport.height - art.y - art.height) },
  ].filter((band) => band.height >= 4);
  const stats = await page.evaluate(
    async ({ png, bands }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return bands.map((band) => {
        const data = context.getImageData(0, band.y, image.width, band.height).data;
        const luma = [];
        for (let i = 0; i < data.length; i += 4) luma.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        const mean = luma.reduce((a, b) => a + b, 0) / luma.length;
        const deviation = Math.sqrt(luma.reduce((a, b) => a + (b - mean) ** 2, 0) / luma.length);
        return { mean, deviation };
      });
    },
    { png, bands },
  );
  for (const [index, band] of stats.entries()) {
    // A solid bar has no variation at all; some scenes are legitimately very dark at the edges.
    if (band.mean < 4 || band.deviation < 1.5) {
      throw new Error(`${label}: letterbox band ${index} is flat or black ${JSON.stringify(band)}`);
    }
  }
}

async function assertScenes(page, label, viewport) {
  await page.getByTestId("dock-scenes").click();
  await page.waitForSelector("[data-testid='popover-scenes']");
  const text = await page.getByTestId("popover-scenes").innerText();
  if (/STILL|FIJA/.test(text)) throw new Error(`${label}: STILL badge rendered`);
  const timings = [];
  for (const id of [...SCENES.slice(1), SCENES[0]]) {
    await page.getByTestId(`scene-${id}`).scrollIntoViewIfNeeded();
    await page.getByTestId(`scene-${id}`).click();
    const started = Date.now();
    await page.waitForFunction(
      (scene) => {
        const node = document.querySelector(`[data-testid='scene-wallpaper-${scene}']`);
        return node && getComputedStyle(node).opacity === "1";
      },
      id,
      { timeout: 500, polling: "raf" },
    );
    timings.push(Date.now() - started);
    await page.waitForTimeout(Math.max(0, 500 - (Date.now() - started)));
    const layers = await page.locator("[data-testid^='scene-wallpaper-']").count();
    if (layers !== 1) throw new Error(`${label}: ${layers} wallpaper layers remain 500ms after selecting ${id}`);
    await assertFraming(page, `${label} ${id}`, viewport);
    if (viewport.width < 768) await assertNoBars(page, `${label} ${id}`, viewport);
  }
  await page.getByTestId("popover-close").click();
  return Math.max(...timings);
}

async function assertAmbient(page, label) {
  await page.getByTestId("dock-mixer").click();
  await page.waitForSelector("[data-testid='popover-mixer']");
  const read = async (id) => ({
    percent: await page.getByTestId(`track-${id}-volume-label`).innerText(),
    value: Number(await page.getByTestId(`track-${id}-volume`).inputValue()),
    checked: await page.getByTestId(`track-${id}-toggle`).getAttribute("aria-checked"),
  });
  const drag = async (id, to) => {
    const slider = page.getByTestId(`track-${id}-volume`);
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * to, y, { steps: 8 });
    await page.mouse.up();
  };
  for (const id of ["rain", "fireplace", "vinyl", "cafe"]) {
    const start = await read(id);
    if (start.percent !== "0%" || start.value !== 0 || start.checked !== "false") {
      throw new Error(`${label}: disabled ${id} reads ${JSON.stringify(start)}`);
    }
    await drag(id, 0.6);
    const dragged = await read(id);
    const percent = parseInt(dragged.percent, 10);
    if (percent < 45 || percent > 75 || dragged.checked !== "true") {
      throw new Error(`${label}: dragging ${id} from zero gave ${JSON.stringify(dragged)}`);
    }
    await page.getByTestId(`track-${id}-toggle`).click();
    const off = await read(id);
    if (off.percent !== "0%" || off.value !== 0 || off.checked !== "false") {
      throw new Error(`${label}: toggling ${id} off gave ${JSON.stringify(off)}`);
    }
    await page.getByTestId(`track-${id}-toggle`).click();
    const on = await read(id);
    if (on.percent !== dragged.percent || on.checked !== "true") {
      throw new Error(`${label}: toggling ${id} on gave ${JSON.stringify(on)}, expected ${dragged.percent}`);
    }
    await drag(id, 0);
    await page.mouse.move(0, 0);
    const zero = await read(id);
    if (zero.percent !== "0%" || zero.checked !== "false") throw new Error(`${label}: dragging ${id} to zero gave ${JSON.stringify(zero)}`);
  }
  await page.getByTestId("popover-close").click();
}

async function assertPlaylist(browser) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  await page.addInitScript(CAPTURE_AUDIO);
  const bucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(page, bucket);
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await introDone(page);
  await setLocale(page, "en");
  await page.getByTestId("dock-mixer").click();
  await page.getByTestId("track-lofi-toggle").click();
  const title = () => page.getByTestId("now-playing-title").innerText();
  const audio = (fn) => page.evaluate(`(${fn})(window.__audios[window.__audios.length - 1])`);
  const durations = [];
  const order = [];
  for (let i = 0; i <= TRACK_TITLES.length; i += 1) {
    await page.waitForFunction(() => {
      const a = window.__audios.at(-1);
      return a && !a.paused && a.duration > 0 && a.currentTime > 0.2;
    });
    order.push(await title());
    const state = await audio("(a) => ({ loop: a.loop, duration: a.duration })");
    if (state.loop) throw new Error("playlist: a music track is set to loop");
    durations.push(Math.round(state.duration * 10) / 10);
    if (i === TRACK_TITLES.length) break;
    await audio("(a) => { a.currentTime = a.duration - 0.6; }");
    await page.waitForFunction((previous) => document.querySelector("[data-testid='now-playing-title']").textContent !== previous, order[i], {
      timeout: 8000,
    });
  }
  const expected = [...TRACK_TITLES, TRACK_TITLES[0]];
  if (order.join() !== expected.join()) throw new Error(`playlist: auto-advance order ${order.join(" > ")}`);
  if (durations.some((seconds) => seconds < 60)) throw new Error(`playlist: short track ${durations}`);

  await page.getByTestId("music-play").click();
  const paused = await title();
  await audio("(a) => { a.currentTime = a.duration - 0.3; }");
  await page.waitForTimeout(1500);
  if ((await title()) !== paused || !(await audio("(a) => a.paused"))) throw new Error("playlist: advanced while paused");
  if (bucket.consoleErrors.length || bucket.pageErrors.length) throw new Error(`playlist errors: ${JSON.stringify(bucket)}`);
  await context.close();
  return { order, durations };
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
    if (metrics.width < 60 || metrics.height < 50) {
      throw new Error(`${label}: thumbnail ${id} is too small (${metrics.width}x${metrics.height})`);
    }
  }

  const scenesBox = await rect(page, "popover-scenes");
  if (!scenesBox) throw new Error(`${label}: scenes sheet missing`);
  if (scenesBox.y < topBarBox.y + topBarBox.height - 1) throw new Error(`${label}: scenes sheet overlaps top bar`);
  if (scenesBox.y + scenesBox.height > dockBox.y + 1) throw new Error(`${label}: scenes sheet overlaps dock`);
  const tileHeight = await assertScenesGrid(page, label, viewport, "Active");
  await page.screenshot({ path: `${SHOTS}/${label}_scenes.png` });

  for (const [index, id] of SCENES.entries()) {
    await page.getByTestId(`scene-${id}`).click();
    await page.waitForTimeout(520);
    const src = await page.getByTestId(`scene-art-${id}`).getAttribute("src");
    if (!src.includes(`/scenes/mobile/${id}.webp`)) throw new Error(`${label}: wallpaper ${id} used ${src}`);
    const accent = await page.getByTestId("timer-start").evaluate((el) => getComputedStyle(el).backgroundColor);
    if (accent !== SCENE_ACCENTS[index]) throw new Error(`${label}: accent for ${id} was ${accent}, expected ${SCENE_ACCENTS[index]}`);
    const dot = await page.getByTestId("brand-dot").evaluate((el) => getComputedStyle(el).backgroundColor);
    if (dot !== accent) throw new Error(`${label}: brand dot ${dot} differs from accent ${accent} for ${id}`);
  }
  await page.getByTestId("scene-atlantean-archive").click();
  await page.waitForTimeout(520);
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
  await page.screenshot({ path: `${SHOTS}/${label}_mixer.png` });

  for (const id of TRACK_IDS) {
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

  await page.getByTestId("track-chip-a-little-shade").click();
  await page.waitForTimeout(600);
  const chipTitle = await page.getByTestId("now-playing-title").innerText();
  if (!chipTitle.includes("A Little Shade")) throw new Error(`${label}: chip played ${chipTitle}`);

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
    throw new Error(`${label}: mixer sheet overflows ${mixerMetrics.scrollHeight} > ${mixerMetrics.clientHeight}`);
  }
  await page.getByTestId("track-cafe-row").scrollIntoViewIfNeeded();
  const lastRow = await rect(page, "track-cafe-row");
  const bounded = await rect(page, "popover-mixer");
  if (lastRow.y + lastRow.height > bounded.y + bounded.height + 1) throw new Error(`${label}: last mixer row is unreachable`);
  for (const id of ["rain", "vinyl", "cafe"]) await page.getByTestId(`track-${id}-toggle`).click();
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
  await page.screenshot({ path: `${SHOTS}/${label}_tasks.png` });
  await page.getByTestId("popover-close").click();
  await page.waitForSelector("[data-testid='popover-tasks']", { state: "detached" });
  return tileHeight;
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
  await introDone(page);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await introDone(page);
  await page.evaluate(() => {
    localStorage.removeItem("focus-lofi:tracks-manifest");
    localStorage.removeItem("focus-lofi:music");
  });
  await page.reload({ waitUntil: "networkidle" });
  await introDone(page);
  await page.waitForSelector("[data-testid='focus-room']");
  await setLocale(page, "en");
  await page.waitForTimeout(200);

  const topBarBox = await rect(page, "top-bar");
  const dockBox = await rect(page, "bottom-dock");
  await assertShell(page, label, viewport);
  await page.screenshot({ path: `${SHOTS}/${label}_home.png` });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error(`${label}: horizontal overflow`);

  const wordmark = await page.getByTestId("wordmark").innerText();
  if (wordmark.trim() !== "Focus Lofi Room") throw new Error(`${label}: wordmark is ${wordmark}`);

  await assertFraming(page, label, viewport);
  const minGap = await assertOverlap(page, label, viewport);
  const slowestSceneMs = await assertScenes(page, label, viewport);
  await assertAmbient(page, label);
  await assertTimer(page, label);
  const tileHeight = await assertSheets(page, label, dockBox, topBarBox, viewport);
  const particles = await assertMotion(page, label);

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
  await assertScenesGrid(page, `${label} es`, viewport, "Activa");
  for (const word of ["Atlántida", "Kioto", "Tren", "Invernadero", "Azotea", "Cabaña"]) {
    if (!scenesEs.includes(word)) throw new Error(`${label}: scenes sheet missing ${word}`);
  }
  await page.getByTestId("popover-close").click();
  await page.getByTestId("dock-mixer").click();
  const mixerEs = await page.getByTestId("popover-mixer").innerText();
  for (const word of ["Mezclador de sonido", "Lluvia", "Chimenea", "Vinilo", "Café", "CANALES AMBIENTALES"]) {
    if (!mixerEs.includes(word)) throw new Error(`${label}: mixer missing ${word}`);
  }
  await page.screenshot({ path: `${SHOTS}/${label}_es.png` });
  await page.getByTestId("popover-close").click();

  await page.reload({ waitUntil: "networkidle" });

  await introDone(page);
  const persisted = (await page.getByTestId("locale-toggle").innerText()).trim();
  if (persisted !== "ES") throw new Error(`${label}: Spanish locale did not persist (${persisted})`);
  const persistedScene = await page.evaluate(() => localStorage.getItem("focus-lofi:scene"));
  if (persistedScene && persistedScene !== "atlantean-archive") {
    throw new Error(`${label}: unexpected persisted scene ${persistedScene}`);
  }
  await setLocale(page, "en");

  await page.evaluate(() => localStorage.setItem("focus-lofi:scene", "rainy-night-desk"));
  await page.reload({ waitUntil: "networkidle" });
  await introDone(page);
  await page.waitForSelector("[data-testid='scene-art-atlantean-archive']");
  const fallbackWallpaper = await page.getByTestId("scene-art-atlantean-archive").getAttribute("src");
  if (!fallbackWallpaper?.includes("atlantean-archive")) {
    throw new Error(`${label}: legacy stored scene did not fall back (${fallbackWallpaper})`);
  }

  await context.close();
  return { label, bucket, overflow, minGap, slowestSceneMs, tileHeight, particles };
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
  const views = [];
  for (const [width, height, kind] of [
    [1280, 800, "desktop"],
    [360, 780, "mobile"],
    [412, 915, "mobile"],
    [390, 844, "mobile"],
    [360, 800, "mobile"],
  ]) {
    const introMs = await assertIntro(browser, { width, height }, `${kind}_${width}x${height}`);
    views.push({ ...(await runViewport(browser, { width, height }, `${kind}_${width}x${height}`)), introMs });
    console.log(`passed ${kind}_${width}x${height}`);
  }
  const playlist = await assertPlaylist(browser);

  const fallbackContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const fallbackPage = await fallbackContext.newPage();
  const fallbackBucket = { consoleErrors: [], pageErrors: [], networkErrors: [] };
  attachMonitors(fallbackPage, fallbackBucket);
  testState.manifest = null;
  await fallbackPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await introDone(fallbackPage);
  await fallbackPage.evaluate(() => localStorage.clear());
  await fallbackPage.reload({ waitUntil: "networkidle" });
  await introDone(fallbackPage);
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
  await introDone(page);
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

  for (const view of views) {
    const unexpectedNetwork = view.bucket.networkErrors.filter((item) => !item.includes("/test-audio/missing.wav"));
    if (view.bucket.consoleErrors.length || view.bucket.pageErrors.length || unexpectedNetwork.length) {
      throw new Error(`${view.label} errors: ${JSON.stringify(view.bucket)}`);
    }
  }
  const summary = views.map(({ bucket, overflow, ...rest }) => rest);
  console.log(JSON.stringify({ ok: true, views: summary, playlist }, null, 2));
} finally {
  await browser.close();
  server.close();
}
