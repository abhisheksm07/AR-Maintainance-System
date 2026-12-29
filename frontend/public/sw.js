/*
 * IndusXR one-release PWA cleanup worker.
 *
 * The rejected Quick Assist PWA shipped /sw.js with an offline app shell cache.
 * Installed phones keep that worker until it updates itself. This replacement:
 *   1. installs immediately (skipWaiting),
 *   2. deletes the old PWA caches (and any other indusxr-* caches),
 *   3. unregisters itself, and
 *   4. reloads controlled windows once so they load the clean website.
 *
 * It installs no fetch handler and caches nothing. Keep this file and the
 * production existing-registration update() block in src/main.jsx for one
 * full production release cycle (at least 30 days) and until the owner
 * confirms the cleanup check passes.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        if (self.caches) {
          const keys = await self.caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith('indusxr-') || key.startsWith('indusxr'))
              .map((key) => self.caches.delete(key))
          );
        }
      } catch {
        // Cache deletion is best effort; still unregister and reload.
      }

      try {
        await self.registration.unregister();
      } catch {
        // Ignore unregister errors.
      }

      try {
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: false
        });
        await Promise.all(
          windowClients.map((client) => {
            if (typeof client.navigate === 'function') {
              return client.navigate(client.url).catch(() => undefined);
            }
            return undefined;
          })
        );
      } catch {
        // Reload is best effort.
      }
    })()
  );
});
