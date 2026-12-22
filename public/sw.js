// Release 2026-12-22: recarrega as telas abertas para mostrar o Atendimento TF no celular.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.map((key)=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(new Request(event.request,{cache:'no-store'})));
});

// Avisos do Atendimento TF: aparecem mesmo com o celular bloqueado ou o sistema fechado.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data.json(); } catch { /* aviso sem texto */ }
  event.waitUntil(self.registration.showNotification(d.titulo || 'Atendimento TF', {
    body: d.texto || 'Chegou mensagem no WhatsApp.', icon: '/tf-app-icon.png', badge: '/tf-app-icon.png',
    tag: `tf-${d.contato || 'aviso'}`, renotify: true, data: { contato: d.contato || '' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const contato = event.notification.data?.contato || '';
  event.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const janela = abertas.find((c) => c.frameType === 'top-level');
    if (!janela) return self.clients.openWindow(`/?abrir=robo&contato=${contato}`);
    await janela.focus();
    janela.postMessage({ tf: 'abrir-conversa', contato });
  })());
});
