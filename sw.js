"use strict";

const CACHE_NAME = "padel-hub-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./domain.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
      .catch(function (error) {
        console.error("Padel Hub could not cache its offline app shell.", error);
        throw error;
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (cacheNames) {
        return Promise.all(cacheNames
          .filter(function (cacheName) {
            return cacheName.indexOf("padel-hub-") === 0 && cacheName !== CACHE_NAME;
          })
          .map(function (cacheName) { return caches.delete(cacheName); }));
      })
      .then(function () { return self.clients.claim(); })
      .catch(function (error) {
        console.error("Padel Hub could not activate its offline cache.", error);
        throw error;
      })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(function (response) {
        if (!response.ok || response.type !== "basic") {
          return response;
        }
        return caches.open(CACHE_NAME)
          .then(function (cache) {
            return cache.put(request, response.clone()).then(function () { return response; });
          })
          .catch(function (error) {
            console.warn("Padel Hub could not refresh an offline cache entry.", error);
            return response;
          });
      })
      .catch(function () {
        return caches.match(request).then(function (cachedResponse) {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (request.mode === "navigate") {
            return caches.match("./index.html").then(function (appShell) {
              return appShell || offlineResponse();
            });
          }
          return offlineResponse();
        });
      })
  );
});

function offlineResponse() {
  return new Response("Padel Hub is offline and this item has not been cached yet.", {
    status: 503,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}
