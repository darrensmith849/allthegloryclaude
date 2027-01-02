// Keeping the study on the device so it opens with no internet. The work is
// done by the service worker (public/offline-sw.js); this turns it on, asks
// it to keep the pages, and clears them on logout.
//
// Two registrations each: reminders already live on "/study/" and
// "/dashboard/" (their push subscriptions belong to those, so they stay as
// they are), and the front pages "/study" and "/dashboard" - what the Home
// Screen icons open - sit just outside those.

import type { StudyClient } from "./client";

const APPS = {
  study: {
    workers: [
      { url: "/study/sw.js", scope: "/study/" },
      { url: "/study-home-sw.js", scope: "/study" },
    ],
    pages: ["/study", "/study/journal", "/study/words", "/study/names"],
  },
  dashboard: {
    workers: [
      { url: "/dashboard-sw.js", scope: "/dashboard/" },
      { url: "/dashboard-sw.js", scope: "/dashboard" },
    ],
    pages: ["/dashboard", "/dashboard/notes", "/dashboard/word-study", "/dashboard/names"],
  },
} as const;
export type OfflineApp = keyof typeof APPS;

const KEPT_KEY = (app: OfflineApp) => `atg:offline:${app}:kept3`; // 2: with the library; 3: with modern.json
const KEEP_EVERY = 6 * 3_600_000;

const running = (reg: ServiceWorkerRegistration) =>
  new Promise<ServiceWorker | null>((resolve) => {
    if (reg.active) return resolve(reg.active);
    const w = reg.installing ?? reg.waiting;
    if (!w) return resolve(null);
    w.addEventListener("statechange", () => w.state === "activated" && resolve(w));
    window.setTimeout(() => resolve(reg.active), 15_000);
  });

// Once signed in: quietly, in the background, a few times a day at most.
export async function keepOffline(app: OfflineApp): Promise<void> {
  if (!("serviceWorker" in navigator) || !("caches" in window) || !navigator.onLine) return;
  try {
    const regs = await Promise.all(
      APPS[app].workers.map((w) => navigator.serviceWorker.register(w.url, { scope: w.scope, updateViaCache: "none" })),
    );
    const last = Number(window.localStorage.getItem(KEPT_KEY(app)) ?? 0);
    if (Date.now() - last < KEEP_EVERY) return;
    const worker = await running(regs[0]);
    if (!worker) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (e: MessageEvent<{ kept?: number; library?: boolean }>) => {
      // All of them kept: no need to ask again for a while.
      if ((e.data?.kept ?? 0) >= APPS[app].pages.length && e.data?.library) {
        try {
          window.localStorage.setItem(KEPT_KEY(app), String(Date.now()));
        } catch {
          // private window
        }
      }
    };
    // The Bible and word research too (about 3 MB, once) - unless the phone is set to save data.
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    worker.postMessage({ type: "atg-keep", pages: APPS[app].pages, library: !saveData }, [channel.port2]);
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    // not available here - the site works as it always has
  }
}

// Logging in or out: nothing of the last person's study stays readable.
export async function forgetOffline(): Promise<void> {
  try {
    for (const app of Object.keys(APPS) as OfflineApp[]) window.localStorage.removeItem(KEPT_KEY(app));
    await Promise.all([caches.delete("atg-pages-v1"), caches.delete("atg-data-v1")]);
  } catch {
    // no caches here
  }
}

// Logging out of the dashboard: this device's copies of the journal go too
// (they come back at the next login). Anything not sent yet, and unsaved
// writing, stays until it's sent.
export async function forgetJournal(client: StudyClient | null): Promise<void> {
  await forgetOffline();
  if (!client) return;
  try {
    for (const name of ["notes", "notesSynced", "days", "names", "words", "wordsSynced"] as const) {
      window.localStorage.removeItem(client.key(name));
    }
  } catch {
    // private window
  }
}
