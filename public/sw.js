// Only public modules may enter this cache. Never intercept an API call.
const cacheName='yaoyao-static-2.4.1'
const modules=['/empty.svg','/app.js?v=2.4.1','/style.css?v=2.4.1','/layout.css?v=2.4.1',
  '/views/menu.js','/views/orders.js','/views/chef.js','/views/import.js','/views/manage.js',
  '/state.js','/timeline.js','/studio.js','/quantities.js','/options.js','/insights.js','/workbench.js',
  '/recipe.js','/draft.js','/photo.js?v=dish-cover','/note-return.js','/import-limits.js','/video.js']
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(modules)
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('yaoyao-static-')&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url)
  if(event.request.method==='GET'&&u.origin===self.location.origin&&modules.includes(u.pathname+u.search)){
    event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)))
    return
  }
  if(event.request.mode!=='navigate'||!['/','/index.html'].includes(u.pathname))return
  event.respondWith(fetch(event.request).then(r=>{if(!r.ok)throw Error();return r}).catch(()=>new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>瑶瑶小厨</title><body bgcolor="#f4fbcf"><h2>瑶瑶小厨暂时离线</h2><p>请联网后再点餐或接单。</p><a href="/?resetNote=1">清除导入暂存并重试</a>',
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
