const prefix = "gh200-" + self.registration.scope,
  version = prefix + "-b4c0b9e5265dc8e10b51acf5eceb57be829dede8eced10bb3470e8e876f633a1";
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
      const fresh = (path) =>
        new Request(new URL(path, self.registration.scope), {
          cache: "reload",
        });
      await c.addAll(files.map(fresh));
      const list = await (await c.match("./data/manifest.json")).json();
      await c.addAll(list.map((f) => fresh("./data/questions/" + f)));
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
