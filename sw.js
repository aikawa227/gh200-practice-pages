const prefix = "gh200-" + self.registration.scope,
  version = prefix + "-f09cd76b8ecf7c3908abf9aeb5e1a54657069e0a246a60382282fad27314718d";
const files = [
  "./",
  "./index.html",
  "./style.css",
  "./js/core.js",
  "./js/app.js",
  "./manifest.json",
  "./192.png",
  "./512.png",
  "./data/manifest.json",
];
self.oninstall = (e) =>
  e.waitUntil(
    caches.open(version).then(async (c) => {
      await c.addAll(files);
      const list = await (await c.match("./data/manifest.json")).json();
      await c.addAll(list.map((f) => "./data/questions/" + f));
    }),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix + "-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
self.onmessage = (e) => {
  if (e.data === "update") self.skipWaiting();
};
self.onfetch = (e) => {
  if (e.request.url.startsWith(self.registration.scope))
    e.respondWith(
      caches
        .open(version)
        .then((c) => c.match(e.request, { ignoreSearch: true }))
        .then((r) => r || fetch(e.request)),
    );
};
