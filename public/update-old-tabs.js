// Part of the service worker. Versions from before the "New version ready" message can't offer an
// update, and a refresh keeps showing them. So on a device where that message never ran, take over
// and reload the open tabs. The page creates this cache as its mark: see src/lib/app-update.ts.
let takeOver = false;

addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      takeOver = Boolean(registration.active) && !(await caches.has("offers-updates"));
      if (takeOver) await skipWaiting();
    })(),
  );
});

addEventListener("activate", (event) => {
  if (!takeOver) return;
  event.waitUntil(
    (async () => {
      await clients.claim();
      for (const client of await clients.matchAll({ type: "window" })) {
        // Not awaited: the page can only load once this worker is active.
        client.navigate(client.url).catch(console.error);
      }
    })(),
  );
});
