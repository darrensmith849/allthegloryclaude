// Opening the study with no internet - shared by the dashboard's and The
// Study's service workers (dashboard-sw.js, study/sw.js, study-home-sw.js).
//
//   - The pages in PAGES are kept on the device with everything they need,
//     and opened from there only when the internet is off or very slow.
//     With a connection the live page always comes first.
//   - Daniel's shared study, and Bible passages already opened, are kept the
//     same way (DATA). A member's own notes, words and read days are NOT kept
//     here: the page keeps those itself (src/lib/study/outbox.ts).
//   - The library: the Bible, Strong's and the Bible names dictionary, for
//     research with no internet (src/lib/study/library.ts). About 3 MB, once.
//   - Nothing that saves or changes anything ever goes through here.
//
// Logging out clears the pages and DATA (src/lib/study/offline.ts).

const PAGE_CACHE = "atg-pages-v1";
const FILE_CACHE = "atg-files-v1";
const DATA_CACHE = "atg-data-v1";
const LIBRARY_CACHE = "atg-library-v1"; // nothing private: kept when logging out
const SLOW = 5000; // ms before the saved copy is used instead
const MAX_FILES = 300;
const MAX_DATA = 300;

const PAGES = new Set([
  "/dashboard",
  "/dashboard/notes",
  "/dashboard/word-study",
  "/dashboard/names",
  "/study",
  "/study/journal",
  "/study/words",
  "/study/names",
]);
const LIBRARY = [
  ...["bible", "lex", "usage", "modern", "line", "order"].map((n) => `/study/library/v1/${n}.json`),
  ..."abcdefghijklmnopqrstuvwyz".split("").map((l) => `/study/dict/${l}.json`),
];
const isLibrary = (p) => LIBRARY.includes(p);
const isFile = (p) => p.startsWith("/_next/static/") || p === "/media/dove-mark.png";
const isData = (url) =>
  ["/api/bible", "/api/bible/names", "/api/verse", "/api/dictionary", "/api/study/weekly"].includes(url.pathname) ||
  (url.pathname === "/api/study/read" && !url.searchParams.has("search"));

const copyOf = (body, res) => {
  const headers = new Headers(res.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
};

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys(); // oldest first
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

// A page's own files: everything from /_next/static it mentions.
const filesIn = (text) => [...new Set(text.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || [])];

// Keeps a page only once all its files are kept too, so a saved page always works.
async function keepPage(path, res) {
  const text = await res.clone().text();
  const files = await caches.open(FILE_CACHE);
  for (const f of filesIn(text)) {
    if (await files.match(f)) continue;
    const r = await fetch(f);
    if (!r.ok) return false;
    await files.put(f, r);
  }
  await (await caches.open(PAGE_CACHE)).put(path, copyOf(text, res));
  return true;
}

const goodPage = (res) => res.ok && !res.redirected && res.type === "basic" && (res.headers.get("content-type") || "").includes("text/html");

async function openPage(event, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const pages = await caches.open(PAGE_CACHE);
  const saved = PAGES.has(path) ? await pages.match(path) : undefined;
  const live = fetch(event.request).then((res) => {
    if (PAGES.has(path)) {
      if (goodPage(res)) {
        const copy = res.clone();
        event.waitUntil(keepPage(path, copy).catch(() => false));
      } else if (res.type === "opaqueredirect") {
        event.waitUntil(pages.delete(path)); // sent to log in: no longer signed in here
      }
    }
    return res;
  });
  if (!saved) return live.catch(() => offlinePage(path));
  event.waitUntil(live.catch(() => undefined));
  const slow = new Promise((resolve) => setTimeout(() => resolve(null), SLOW));
  const res = await Promise.race([live.catch(() => null), slow]);
  return res && res.status < 500 ? res : saved;
}

async function openFile(request, name = FILE_CACHE) {
  const files = await caches.open(name);
  const hit = await files.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") await files.put(request, res.clone()).catch(() => undefined);
  return res;
}

async function openData(event) {
  const data = await caches.open(DATA_CACHE);
  try {
    const res = await fetch(event.request);
    if (res.ok) event.waitUntil(data.put(event.request.url, res.clone()).then(() => trim(DATA_CACHE, MAX_DATA)).catch(() => undefined));
    else if (res.status === 401 || res.status === 403) event.waitUntil(data.delete(event.request.url));
    return res;
  } catch (e) {
    const hit = await data.match(event.request.url, { ignoreVary: true });
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(event, url));
  else if (isFile(url.pathname)) event.respondWith(openFile(request));
  else if (isLibrary(url.pathname)) event.respondWith(openFile(request, LIBRARY_CACHE));
  else if (isData(url)) event.respondWith(openData(event));
});

// The page asks for its pages to be kept (src/lib/study/offline.ts).
self.addEventListener("message", (event) => {
  const m = event.data;
  if (!m || m.type !== "atg-keep" || !Array.isArray(m.pages)) return;
  event.waitUntil(
    (async () => {
      let kept = 0;
      for (const p of m.pages) {
        if (!PAGES.has(p)) continue;
        try {
          const res = await fetch(p, { credentials: "same-origin", cache: "no-cache" });
          // (A page this person can't open - sent elsewhere - is done with too.)
          if (goodPage(res) ? await keepPage(p, res) : res.redirected) kept++;
        } catch {
          // no internet just now - next time
        }
      }
      // Old versions' files go once there are a lot; the saved pages' never do.
      const pages = await caches.open(PAGE_CACHE);
      const files = await caches.open(FILE_CACHE);
      const keys = await files.keys();
      if (keys.length > MAX_FILES) {
        const used = new Set();
        for (const k of await pages.keys()) for (const f of filesIn(await (await pages.match(k)).text())) used.add(f);
        for (const k of keys) if (!used.has(new URL(k.url).pathname)) await files.delete(k);
      }
      // The library last, a file at a time; what's there already is left alone.
      let library = 0;
      if (m.library) {
        const shelf = await caches.open(LIBRARY_CACHE);
        for (const f of LIBRARY) {
          try {
            if (!(await shelf.match(f))) {
              const res = await fetch(f);
              if (!res.ok) continue;
              await shelf.put(f, res);
            }
            library++;
          } catch {
            // no internet just now - next time
          }
        }
      }
      if (event.ports && event.ports[0]) event.ports[0].postMessage({ kept, library: !m.library || library === LIBRARY.length });
    })(),
  );
});

// A page that isn't kept, with no internet: say so, and offer the ones that are.
function offlinePage(path) {
  const dash = path.startsWith("/dashboard");
  const links = dash
    ? [["/dashboard/notes", "Study Notes"], ["/dashboard/word-study", "Word Journal"], ["/dashboard/names", "Names of God"]]
    : [["/study/journal", "My journal"], ["/study/words", "All words"], ["/study/names", "Names of God"]];
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>No internet</title><style>
:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3ecdf;color:#2a231c;font:16px/1.6 system-ui,-apple-system,sans-serif}
main{max-width:26rem;padding:2rem 1.5rem;text-align:center}h1{font:400 1.9rem/1.25 Georgia,serif;margin:0 0 .75rem}p{margin:0 0 1.25rem;opacity:.8}
a{display:block;margin:.6rem 0;padding:.9rem 1rem;border-radius:14px;background:#8f6d2a;color:#fff;text-decoration:none;font-weight:600}a.q{background:none;color:inherit;text-decoration:underline;font-weight:400}
@media (prefers-color-scheme:dark){body{background:#0b0a12;color:#f4f0e8}}</style></head><body><main><h1>You're offline</h1><p>This page needs the internet, but you can still read and write here:</p>${links
    .map(([h, l]) => `<a href="${h}">${l}</a>`)
    .join("")}<a class="q" href="">Try this page again</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
