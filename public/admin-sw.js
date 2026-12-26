self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const { title = "Peque Nails", body = "Hay novedades en la agenda.", url = "/admin/salon/agenda", tag } = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { url }, icon: "/nails-icon-192.png", lang: "es" }));
});

async function open(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const agenda = windows.find((w) => new URL(w.url).pathname === "/admin/salon/agenda");
  if (agenda) {
    try {
      await agenda.focus();
      if (await agenda.navigate(url)) return;
    } catch {}
  }
  await self.clients.openWindow(url);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open(new URL(event.notification.data?.url ?? "/admin/salon/agenda", self.location.origin).href));
});
