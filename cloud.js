import {buildPushPayload} from '@block65/webcrypto-web-push'
import {check} from './kitchen.js'

const home='https://wtwcym.hellokitty-kitchen.workers.dev'
const base64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
async function vapid(storage){
  let keys=await storage.get('push:keys')
  if(keys)return keys
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
  const publicKey=base64url(await crypto.subtle.exportKey('raw',pair.publicKey))
  const privateKey=(await crypto.subtle.exportKey('jwk',pair.privateKey)).d
  return storage.transaction(async tx=>{
    const existing=await tx.get('push:keys')
    if(existing)return existing
    const value={subject:home,publicKey,privateKey}
    await tx.put('push:keys',value)
    return value
  })
}
export function pushEvent(path,b,s){
  if(path==='/order')return ['chef','收到新订单',s.orders[0].id]
  if(path==='/status')return ['guest',b.status===1?'大厨已接单':'做好啦，快来吃饭',b.id]
  if(path==='/order/action'){
    const title={cancel:'订单已取消',reject:'大厨暂时无法接单',extra:'收到加菜申请',nudge:'宝贝在等餐啦',merge:'已合并加菜',split:'加菜已另立订单',decline:'暂时无法加菜'}[b.action]
    if(title)return [['extra','cancel','nudge'].includes(b.action)?'chef':'guest',title,b.id]
  }
}
export async function notify(storage,[role,title,id]){
  const settings=await storage.get('push:'+role)
  if(!settings)return false
  const body=id?'瑶瑶小厨 · 订单 #'+id:'瑶瑶小厨 · 通知测试'
  const send=async(url,opts)=>{
    const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw Error()
    if(url==='https://api.day.app/push'&&(await r.json()).code!==200)throw Error()
  }
  const jobs=[]
  if(settings.bark)jobs.push(send('https://api.day.app/push',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({device_key:settings.bark,title,body,sound:settings.sound,url:home})}))
  if(settings.web)jobs.push((async()=>{
    const req=await buildPushPayload({data:JSON.stringify({title,body}),options:{ttl:600}},settings.web,await vapid(storage))
    await send(settings.web.endpoint,req)
  })())
  return (await Promise.allSettled(jobs)).some(r=>r.status==='fulfilled')
}
export async function pushSettings(storage,role,b){
  const key='push:'+role
  const settings=await storage.get(key)||{}
  if(b.action==='test')return {sent:await notify(storage,[role,'已开启提醒'])}
  if(b.action==='bark'){
    check(typeof b.key==='string'&&/^[\w-]{10,128}$/.test(b.key)&&['bell','birdsong','chime','minuet'].includes(b.sound))
    settings.bark=b.key;settings.sound=b.sound
  }else if(b.action==='web'){
    const sub=b.subscription,u=new URL(sub.endpoint)
    check(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      ['web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com'].includes(u.hostname)&&
      typeof sub.keys?.auth==='string'&&typeof sub.keys?.p256dh==='string')
    settings.web=sub
  }else if(b.action==='off'){
    await storage.delete(key)
    return {web:false,bark:false}
  }else check(b.action==='get')
  if(b.action!=='get'){
    const other='push:'+(role==='chef'?'guest':'chef')
    const prev=await storage.get(other)
    if(prev){
      if(settings.web&&prev.web?.endpoint===settings.web.endpoint)delete prev.web
      if(settings.bark&&prev.bark===settings.bark)delete prev.bark
      await storage.put(other,prev)
    }
    await storage.put(key,settings)
  }
  return {web:!!settings.web,bark:!!settings.bark,publicKey:(await vapid(storage)).publicKey}
}
export function orphaned(objects,s,now=Date.now()){
  const refs=new Set()
  JSON.stringify(s,(k,v)=>{if(typeof v==='string'&&v.startsWith('/media/'))refs.add(v.slice(7));return v})
  return objects.filter(o=>o.customMetadata?.purpose==='recipe-preview'&&now-o.uploaded.getTime()>86400000&&!refs.has(o.key))
}
export async function clean(bucket,storage,read,b,slot='clean:plan'){
  check(bucket,503)
  if(b.confirm){
    const plan=await storage.get(slot)
    check(plan&&plan.id===b.confirm&&Date.now()<plan.until,409)
    await storage.delete(slot)
    const keys=orphaned(plan.rows,read()).map(o=>o.key)
    if(keys.length)await bucket.delete(keys)
    return {deleted:keys.length}
  }
  let cursor,objects=[]
  do{
    const page=await bucket.list({cursor,include:['customMetadata']})
    objects.push(...page.objects)
    cursor=page.truncated?page.cursor:null
  }while(cursor)
  const rows=orphaned(objects,read()).slice(0,100).map(({key,uploaded,customMetadata})=>({key,uploaded,customMetadata}))
  const id=crypto.randomUUID()
  await storage.put(slot,{id,rows,until:Date.now()+300000})
  return {id,count:rows.length}
}
