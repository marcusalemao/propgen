/* PropGen · service worker
   Recebe o push de urgência e abre a proposta quando o gestor toca no aviso.
   Não guarda cache de tela: o app sempre lê o banco, nunca uma cópia velha. */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch (e) {
    dados = { titulo: 'PropGen', corpo: event.data ? event.data.text() : 'Nova pendência esperando você.' };
  }
  const titulo = dados.titulo || 'Pendência esperando você';
  const opcoes = {
    body: dados.corpo || 'Abra o PropGen para decidir.',
    icon: 'icone-192.png',
    badge: 'icone-192.png',
    tag: dados.tag || 'propgen-pendencia',
    renotify: true,
    requireInteraction: dados.urgencia === 'critica',
    data: { url: dados.url || './#alertas', proposta: dados.proposta_id || null },
    actions: [
      { action: 'abrir', title: 'Ver a proposta' },
      { action: 'depois', title: 'Depois' }
    ],
    vibrate: dados.urgencia === 'critica' ? [120, 60, 120] : [80]
  };
  event.waitUntil(self.registration.showNotification(titulo, opcoes));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'depois') return;
  const destino = (event.notification.data && event.notification.data.url) || './#alertas';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((abas) => {
      for (const aba of abas) {
        if ('focus' in aba) {
          aba.navigate(destino).catch(() => {});
          return aba.focus();
        }
      }
      return self.clients.openWindow(destino);
    })
  );
});
