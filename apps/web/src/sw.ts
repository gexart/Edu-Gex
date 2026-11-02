/// <reference lib="webworker" />
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

// App shell: precached so the PWA opens offline.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//, /^\/auth\//, /^\/files\//, /^\/webhooks\//],
  }),
);

// Read-mostly data that teachers and parents need offline: timetable, class lists, own profile.
// Never cache other API responses (they may contain other users' data on shared devices).
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    /^\/api\/(me|timetable\/mine|attendance\/sections\/[^/]+\/roster)/.test(url.pathname),
  new NetworkFirst({ cacheName: 'edugex-offline-data', networkTimeoutSeconds: 4 }),
);

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') void self.skipWaiting();
  if (e.data === 'CLEAR_DATA') void caches.delete('edugex-offline-data');
});

// Web push (T6.2): show notifications sent by the messaging fan-out.
self.addEventListener('push', (e) => {
  const data = (e.data?.json() ?? {}) as { title?: string; body?: string; url?: string };
  e.waitUntil(
    self.registration.showNotification(data.title ?? 'EduGex', {
      body: data.body,
      icon: '/favicon.svg',
      data: { url: data.url ?? '/' },
    }),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data as { url?: string })?.url ?? '/';
  e.waitUntil(self.clients.openWindow(url));
});
