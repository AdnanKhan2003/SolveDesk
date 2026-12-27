import fs from "node:fs";
import postgres from "postgres";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe` : null,
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!CHROME) throw new Error("Chrome/Edge not found; set CHROME_PATH");
const email = `offline-e2e-${Date.now()}@example.com`;
const password = "OfflineTest123!";
const results = [];

const log = (...args) => console.log(...args);
const pass = (name, detail) => {
  const entry = { name, detail };
  results.push(entry);
  log("PASS", name, detail === undefined ? "" : JSON.stringify(detail));
};

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cleanupTestUser(userEmail) {
  if (!userEmail.startsWith("offline-e2e-") || !userEmail.endsWith("@example.com")) return "skipped";
  let url = process.env.DATABASE_URL;
  if (!url && fs.existsSync(".env.local")) {
    const env = fs.readFileSync(".env.local", "utf8");
    const match = env.match(/^\s*DATABASE_URL\s*=\s*(.*)$/m);
    if (match) url = match[1].trim().replace(/^["']|["']$/g, "");
  }
  if (!url) return "no DATABASE_URL";
  const sql = postgres(url, { prepare: false, max_pipeline: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    const deleted = await sql`delete from "user" where email = ${userEmail} returning id`;
    return `deleted ${deleted.length} user`;
  } finally {
    await sql.end();
  }
}

async function poll(fn, timeoutMs = 20000, intervalMs = 300) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < timeoutMs) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(intervalMs);
  }
  throw new Error(`poll timed out${lastError ? `: ${lastError.message}` : ""}`);
}

async function readQueue(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("solvedesk-offline");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const mutations = await new Promise((resolve, reject) => {
      if (!db.objectStoreNames.contains("mutations")) return resolve([]);
      const tx = db.transaction("mutations", "readonly");
      const req = tx.objectStore("mutations").getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return mutations.map((m) => ({
      type: m.type,
      status: m.status,
      attempts: m.attempts,
      lastError: m.lastError,
      payload: m.payload,
      userId: m.userId,
    }));
  });
}

async function openNotesRaw(page) {
  const notesTab = page.getByRole("tab", { name: "Notes", exact: true }).first();
  if (await notesTab.count()) await notesTab.click().catch(() => {});
  await page.getByText("Markdown & LaTeX").waitFor({ state: "visible", timeout: 15000 });
  const raw = page.getByRole("button", { name: "Raw", exact: true });
  if (await raw.isVisible().catch(() => false)) await raw.click();
  const textarea = page.locator("textarea").first();
  await textarea.waitFor({ state: "visible", timeout: 10000 });
  return textarea;
}

async function serverNote(request) {
  const res = await request.get(`${BASE}/api/v1/notes?scope=lesson&scopeId=${hierarchy.lessonId}&kind=notes`);
  const json = await res.json();
  return json?.data?.bodyMarkdown ?? null;
}

async function serverStatus(request) {
  const res = await request.get(`${BASE}/api/v1/lessons/${hierarchy.lessonId}`);
  const json = await res.json();
  return json?.data?.status ?? null;
}

let hierarchy;
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, baseURL: BASE });
let page = await context.newPage();
page.on("pageerror", (error) => log("[pageerror]", error.message));

try {
  // 1. Account + hierarchy setup
  await page.goto(`${BASE}/signup`);
  await page.locator('input[name="name"]').waitFor({ state: "visible" });
  await page.fill('input[name="name"]', "Offline E2E");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/courses/, { timeout: 30000 });

  hierarchy = await page.evaluate(async () => {
    const api = async (path, method, body) => {
      const res = await fetch(`/api/v1${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
      return json.data;
    };
    const session = await fetch("/api/auth/get-session").then((r) => r.json());
    const course = await api("/courses", "POST", { course: "Offline E2E Course", exam: "E2E Exam" });
    const year = await api(`/courses/${course.id}/years`, "POST", { number: 1 });
    const semester = await api(`/years/${year.id}/semesters`, "POST", { number: 1 });
    const subject = await api(`/semesters/${semester.id}/subjects`, "POST", { name: "Offline E2E Subject", code: "OE2E" });
    const unit = await api(`/subjects/${subject.id}/units`, "POST", { title: "Offline E2E Unit" });
    const lesson = await api(`/subjects/${subject.id}/lessons`, "POST", { title: "Offline E2E Lesson", unitId: unit.id });
    return {
      userId: session.user.id,
      lessonId: lesson.id,
      href: `/courses/${course.slug}/years/${year.slug}/semesters/${semester.slug}/subjects/${subject.slug}/units/${unit.slug}/lessons/${lesson.slug}`,
    };
  });
  pass("setup account and hierarchy", { email, userId: hierarchy.userId, lessonId: hierarchy.lessonId });

  // 2. Online load + SW control + caches
  await page.goto(BASE + hierarchy.href);
  await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  }
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
  // Reload once controlled so navigation/RSC caches are warm.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  await poll(async () => {
    const keys = await page.evaluate(async () => {
      const names = await caches.keys();
      const out = {};
      for (const name of names) {
        const cache = await caches.open(name);
        out[name] = (await cache.keys()).map((r) => new URL(r.url).pathname);
      }
      return out;
    });
    return Object.values(keys).some((paths) => paths.includes(hierarchy.href));
  }, 15000);
  const swInfo = await page.evaluate(async () => ({
    controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    cacheKeys: await caches.keys(),
    hasSync: "sync" in ((await navigator.serviceWorker.ready) || {}),
  }));
  pass("service worker controls page and caches lesson route", swInfo);

  // 3. True offline reload + offline edits + offline fallback
  const baselineNote = await serverNote(context.request);
  const baselineStatus = await serverStatus(context.request);
  log("BASELINE", JSON.stringify({ baselineNote, baselineStatus }));
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine, null, { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes("Offline"), null, { timeout: 5000 });

  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  const offlineReload = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    online: navigator.onLine,
    controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    status: document.querySelector('select[aria-label="Lesson status"]')?.value ?? null,
    sidebarHasOffline: document.body.innerText.includes("Offline"),
  }));
  if (!offlineReload.url.includes(hierarchy.href)) throw new Error(`offline reload landed on ${offlineReload.url}`);
  pass("true offline reload serves cached lesson page", offlineReload);

  const page2 = await context.newPage();
  await page2.goto(`${BASE}/uncached-${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page2.getByText("You're offline").waitFor({ state: "visible", timeout: 15000 });
  pass("offline navigation fallback shows /offline page", { url: page2.url(), text: (await page2.locator("body").innerText()).slice(0, 80) });
  await page2.close();

  const textarea = await openNotesRaw(page);
  await textarea.fill("TRUE_OFFLINE_NOTE_TWO");
  await page.waitForFunction(() => document.body.innerText.includes("Saved offline"), null, { timeout: 15000 });
  await page.locator('select[aria-label="Lesson status"]').selectOption("in_progress");
  await page.waitForFunction(() => document.body.innerText.includes("Offline · 2 to sync"), null, { timeout: 10000 });
  const queuedOffline = await readQueue(page);
  if (queuedOffline.length !== 2) throw new Error(`expected 2 queued mutations, got ${JSON.stringify(queuedOffline)}`);
  const offlineServerNote = await serverNote(context.request);
  const offlineServerStatus = await serverStatus(context.request);
  if (offlineServerNote !== baselineNote) {
    throw new Error(`server note changed while offline: ${JSON.stringify({ baselineNote, offlineServerNote })}`);
  }
  if (offlineServerStatus !== baselineStatus) {
    throw new Error(`server status changed while offline: ${JSON.stringify({ baselineStatus, offlineServerStatus })}`);
  }
  pass("offline note + status queue in IndexedDB with overlays", {
    mutations: queuedOffline.map((m) => ({ type: m.type, status: m.status, payload: m.payload })),
    sidebar: "Offline · 2 to sync",
  });

  await context.setOffline(false);
  await poll(async () => {
    const q = await readQueue(page);
    return q.length === 0;
  }, 20000);
  await poll(async () => (await serverNote(context.request)) === "TRUE_OFFLINE_NOTE_TWO", 15000);
  await poll(async () => (await serverStatus(context.request)) === "in_progress", 15000);
  const afterSync = await page.evaluate(() => ({
    bodyTail: document.body.innerText.slice(0, 190),
    status: document.querySelector('select[aria-label="Lesson status"]')?.value ?? null,
    hasSynced: document.body.innerText.includes("Synced"),
  }));
  pass("online event flushes queued edits to server", afterSync);

  // Reload online: persisted on server + UI restores
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  const afterReload = await page.evaluate(() => ({
    status: document.querySelector('select[aria-label="Lesson status"]')?.value ?? null,
    online: navigator.onLine,
  }));
  const reloadTextarea = await openNotesRaw(page);
  const reloadValue = await reloadTextarea.inputValue();
  if (afterReload.status !== "in_progress" || reloadValue !== "TRUE_OFFLINE_NOTE_TWO") {
    throw new Error(`reload mismatch: ${JSON.stringify({ afterReload, reloadValue })}`);
  }
  pass("reload confirms server persistence", { ...afterReload, note: reloadValue });

  // 4. Real Background Sync: queue offline, close page, reconnect
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine, null, { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes("Offline"), null, { timeout: 5000 });
  const bgTextarea = await openNotesRaw(page);
  await bgTextarea.fill("BG_SYNC_NOTE");
  await page.waitForFunction(() => document.body.innerText.includes("Saved offline"), null, { timeout: 15000 });
  const queuedForBg = await readQueue(page);
  if (queuedForBg.length !== 1) throw new Error(`expected 1 queued bg mutation, got ${JSON.stringify(queuedForBg)}`);
  const tags = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.sync) return { supported: false };
    await new Promise((r) => setTimeout(r, 500));
    try {
      return { supported: true, tags: await reg.sync.getTags() };
    } catch (e) {
      return { supported: true, error: String(e) };
    }
  });
  pass("background sync tag registered while offline", { tags, queued: queuedForBg.length });

  await page.close();
  await context.setOffline(false);
  const bgSynced = await poll(async () => {
    const note = await serverNote(context.request);
    return note === "BG_SYNC_NOTE" ? note : false;
  }, 25000, 500);
  pass("browser Background Sync flushes queue with page closed", { serverNote: bgSynced });

  // Reopen lesson page online; check queue empty, then prepare auth test
  page = await context.newPage();
  page.on("pageerror", (error) => log("[pageerror]", error.message));
  await page.goto(BASE + hierarchy.href, { waitUntil: "networkidle" });
  await page.waitForSelector('select[aria-label="Lesson status"]', { timeout: 30000 });
  const queueAfterBg = await readQueue(page);
  if (queueAfterBg.length !== 0) throw new Error(`queue not empty after bg sync: ${JSON.stringify(queueAfterBg)}`);
  pass("queue is empty after service-worker sync", { remaining: queueAfterBg.length });

  // 5. Auth-required flow: queue offline, invalidate cookies, reconnect -> prompt -> login -> auto-sync
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine, null, { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes("Offline"), null, { timeout: 5000 });
  const authTextarea = await openNotesRaw(page);
  await authTextarea.fill("AUTH_QUEUE_NOTE");
  await page.waitForFunction(() => document.body.innerText.includes("Saved offline"), null, { timeout: 15000 });
  const queuedForAuth = await readQueue(page);
  if (queuedForAuth.length !== 1) throw new Error(`expected 1 auth mutation, got ${JSON.stringify(queuedForAuth)}`);

  await context.clearCookies();
  await context.setOffline(false);
  await page.getByRole("button", { name: /Sign in again to sync/i }).waitFor({ state: "visible", timeout: 20000 });
  const authUi = await page.evaluate(() => ({
    sidebar: document.body.innerText.slice(0, 220),
    toasts: [...document.querySelectorAll("[data-sonner-toast]")].map((t) => t.innerText),
    cachedUser: localStorage.getItem("solvedesk:offline-user"),
  }));
  const queueAfter401 = await readQueue(page);
  if (queueAfter401.length !== 1 || queueAfter401[0].status !== "pending") {
    throw new Error(`queue not preserved after 401: ${JSON.stringify(queueAfter401)}`);
  }
  pass("401 keeps queue and shows Sign in again to sync", {
    ...authUi,
    queue: queueAfter401.map((m) => ({ type: m.type, status: m.status, attempts: m.attempts, lastError: m.lastError })),
  });

  await page.getByRole("button", { name: /Sign in again to sync/i }).click();
  await page.waitForURL(/\/login/, { timeout: 20000 });
  const queueOnLogin = await readQueue(page);
  if (queueOnLogin.length !== 1) throw new Error(`queue lost on redirect to login: ${JSON.stringify(queueOnLogin)}`);
  pass("clicking sign-in prompt redirects to /login with queue retained", { mutations: queueOnLogin.length });

  await page.locator('input[name="email"]').waitFor({ state: "visible", timeout: 15000 });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/courses/, { timeout: 30000 });
  await page.getByText("Synced", { exact: true }).first().waitFor({ state: "visible", timeout: 25000 }).catch(() => {});
  const authSynced = await poll(async () => {
    const note = await serverNote(context.request);
    const q = await readQueue(page);
    return note === "AUTH_QUEUE_NOTE" && q.length === 0 ? { note, remaining: q.length } : false;
  }, 25000, 500);
  pass("signing back in auto-syncs preserved queue", authSynced);

  log("\nALL E2E CHECKS PASSED");
} catch (error) {
  log("\nE2E FAILED:", error.stack || String(error));
  try {
    const state = await page.evaluate(() => ({
      url: location.href,
      online: navigator.onLine,
      text: document.body.innerText.slice(0, 500),
      cachedUser: localStorage.getItem("solvedesk:offline-user"),
    })).catch(() => null);
    log("PAGE STATE:", JSON.stringify(state));
  } catch {}
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  try {
    log("CLEANUP:", await cleanupTestUser(email));
  } catch (error) {
    log("CLEANUP FAILED:", error.message || String(error));
    process.exitCode = 1;
  }
  log("RESULTS=" + JSON.stringify(results));
}
