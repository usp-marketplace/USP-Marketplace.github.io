/* USP Test-only web push service worker. */
'use strict';
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) { data = { body: event.data?.text() || 'You have a USP update.' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'USP Marketplace', {
    body: data.body || 'You have a new notification.', icon: '/usp-logo.svg', badge: '/usp-logo.svg',
    tag: data.tag || 'usp-marketplace', data: { url: data.url || '/test/?page=notifications' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/test/?page=notifications', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list => {
    for (const client of list) if (client.url.startsWith(self.location.origin) && 'focus' in client) { client.navigate(target); return client.focus(); }
    return self.clients.openWindow(target);
  }));
});
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
