// Only keep a public offline notice. Never store account or order responses.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate')return
  event.respondWith(fetch(event.request).catch(()=>new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>瑶瑶小厨</title><body bgcolor="#f4fbcf"><h2>瑶瑶小厨暂时离线</h2><p>请联网后再点餐或接单。</p><a href="/">重新连接</a>',
    {headers:{'Content-Type':'text/html;charset=utf-8'}}
  )))
})
self.addEventListener('push',event=>{
  const data=event.data?.json()||{}
  event.waitUntil(self.registration.showNotification(data.title||'瑶瑶小厨',{body:data.body,icon:'/192.png'}))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/?orders=1'))
})
