// The Study's home page, /study, sits just outside /study/sw.js's reach
// (/study/), so this covers it: opening it with no internet, nothing else.
importScripts("/offline-sw.js");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
