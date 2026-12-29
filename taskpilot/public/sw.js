// Minimal service worker: makes TaskPilot installable as a PWA on phone + desktop.
// It intentionally does NOT cache API/auth responses (those must stay fresh); it
// takes control immediately and lets the browser handle network requests normally.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// A fetch handler is required for installability. Pass through to the network.
self.addEventListener("fetch", () => {
  /* default network handling */
});

// Allow notifications shown via the SW (used by some browsers for timer alerts).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      const client = clients.find((c) => "focus" in c);
      if (client) return client.focus();
      return self.clients.openWindow("/");
    }),
  );
});
