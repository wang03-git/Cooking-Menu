import {readVote} from './cooperation.js'
import {prepareRestore} from './restore.js'
import {privateData} from './studio.js'
import {suggest} from './pantry.js'
import {notify,pushEvent,pushSettings,clean} from './cloud.js'
import {maxImportBytes} from './public/import-limits.js'
import {mediaPath,imageType,parseDrafts} from './imports.js'
import {proxyDishMedia,allowPreview,limitedStream,proxyMediaRequest} from './xhs.js'
import {DurableObject} from 'cloudflare:workers'
import {accountRole} from './accounts.js'
import menu from './menu.js'
import {dictionary,change, check, visible, kitchenDay} from './kitchen.js'

const paths=new Set(['/vote','/inventory/deduct','/review/reply','/restore','/materials','/backup','/inventory','/material','/festival','/journal','/week','/dish/parse-video','/dish/wish','/notify','/cleanup','/suggest','/wish','/buy','/dish/restore','/order/action','/phase','/profile','/catalog','/dish/availability','/dish/stock','/dish/delete','/dish/batch','/dish/parse-image','/dish/parse-link','/media/upload','/media/proxy','/state','/login','/logout','/favorite','/order','/dish','/status','/kitchen','/prep'])
const respond=(body,status=200,cookie)=>Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store',...(cookie?{'Set-Cookie':cookie}:{})
}})
const cookie=(id,seconds)=>`__Host-kitty=${id}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}`
const digest=async value=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))

export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(!paths.has(url.pathname)&&!mediaPath.test(url.pathname))return new Response('Not found',{status:404})
    if(request.method==='POST' && request.headers.get('Origin')!==url.origin)
      return respond({},403)
    const kitchen=env.KITCHEN.getByName('couple')
    if(url.pathname!=='/media/proxy'||!['GET','HEAD'].includes(request.method))return kitchen.fetch(request)
    // Authorize in storage, but stream ordinary media directly from the edge.
    const checkRequest=new Request(request)
    checkRequest.headers.set('X-Kitchen-Authorize','1')
    const permission=await kitchen.fetch(checkRequest)
    if(permission.status!==204)return permission
    try{
      return await limitedStream(()=>proxyMediaRequest(url.searchParams.get('url'),{method:request.method,range:request.headers.get('Range')}))
    }catch(error){
      if([403,404,410].includes(error?.status)&&url.searchParams.has('dish')){
        const retry=new Request(request)
        retry.headers.delete('X-Kitchen-Authorize')
        return kitchen.fetch(retry)
      }
      return respond({},typeof error==='number'?error:502)
    }
  }
}

export class Kitchen extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.sql=ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS records (kind TEXT,id INTEGER,body TEXT,PRIMARY KEY(kind,id))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,role TEXT,expires INTEGER)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS failures (role TEXT PRIMARY KEY, since INTEGER, n INTEGER)')
    if(!this.meta())ctx.storage.transactionSync(()=>{
      for(const dish of menu)this.put('dish',dish)
      this.put('meta',{id:1,version:1,favorites:[]})
    })
  }
  meta(){
    const row=this.sql.exec("SELECT body FROM records WHERE kind='meta' AND id=1").toArray()[0]
    return row&&JSON.parse(row.body)
  }
  put(kind,item){
    this.sql.exec('INSERT OR REPLACE INTO records VALUES(?,?,?)',kind,item.id,JSON.stringify(item))
  }
  read(meta){
    const list=(kind,order)=>this.sql.exec('SELECT body FROM records WHERE kind=? ORDER BY id '+order,kind).toArray().map(row=>JSON.parse(row.body))
    const dishes=list('dish','ASC')
    return {...meta,votes:list('vote','ASC'),catalog:list('catalog','ASC')[0],menu:[...dishes.slice(menu.length).reverse(),...dishes.slice(0,menu.length)],orders:list('order','DESC')}
  }
  async login(b,ip){
    const passwords={guest:this.env.GUEST_PASSWORD,chef:this.env.CHEF_PASSWORD}
    check(Object.values(passwords).every(p=>p?.length>=8),503)
    const role=accountRole(b.username,this.env)
    check(role&&typeof b.password==='string',401)
    const [given,expected]=await Promise.all([digest(b.password),digest(passwords[role])])
    const now=Date.now()
    const bucket=role+':'+ip
    this.sql.exec('DELETE FROM failures WHERE since<=?',now-60000)
    const row=this.sql.exec('SELECT since,n FROM failures WHERE role=?',bucket).toArray()[0]
    const window=row&&now-row.since<60000?row:{since:now,n:0}
    check(window.n<12,429)
    if(!crypto.subtle.timingSafeEqual(given,expected)){
      this.sql.exec('INSERT OR REPLACE INTO failures VALUES(?,?,?)',bucket,window.since,window.n+1)
      return respond({},401)
    }
    this.sql.exec('DELETE FROM sessions WHERE expires<=?',now)
    const id='2-'+crypto.randomUUID()
    this.sql.exec('INSERT INTO sessions VALUES(?,?,?)',id,role,now+604800000)
    return respond({ok:true},200,cookie(id,604800))
  }
  async alarm(){
    const storage=this.ctx.storage
    if(!await storage.get('clean:daily'))return
    await storage.setAlarm(Date.now()+86400000)
    await this.ctx.blockConcurrencyWhile(async()=>{
      try{
        const read=()=>this.read(this.meta())
        const plan=await clean(this.env.MEDIA,storage,read,{},'clean:scheduled')
        if(plan.count)await clean(this.env.MEDIA,storage,read,{confirm:plan.id},'clean:scheduled')
      }catch{console.error('Preview maintenance failed')}
    })
  }
  async fetch(req){
    try{
      const url=new URL(req.url),path=url.pathname
      const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-kitty=(2-[a-f0-9-]+)/)?.[1]||''
      const role=token&&this.sql.exec('SELECT role FROM sessions WHERE token=? AND expires>?',token,Date.now()).toArray()[0]?.role
      if(path.startsWith('/dish')||path.startsWith('/media/'))check(role,401)
      let b
      if(req.method==='POST'&&path!=='/media/upload'){
        check(req.headers.get('Content-Type')==='application/json',403)
        check(Number(req.headers.get('Content-Length')??Infinity)<=(path==='/restore'?5000000:path.startsWith('/dish/parse-')?maxImportBytes:path==='/dish/batch'?400000:64000),413)
        b=await req.json()
        check(b&&typeof b==='object')
        if(path==='/login')return await this.login(b,req.headers.get("CF-Connecting-IP")||"local")
        if(path==='/logout'){
          this.sql.exec('DELETE FROM sessions WHERE token=?',token)
          return respond({ok:true},200,cookie('',0))
        }
      }
      if(req.method==='GET'&&path==='/vote')return respond(readVote(this.read(this.meta()),role,url.searchParams.get('week')))
      if(req.method==='GET'&&['/materials','/backup'].includes(path)){check(role==='chef',role?403:401);return respond(privateData(this.read(this.meta()),role,path))}
      if(req.method==='GET'&&path==='/state'){
        if(!role)return respond({role:null})
        const meta=this.meta()
        if(url.searchParams.get('day')===String(kitchenDay())&&url.searchParams.get('v')===String(meta.version)&&url.searchParams.get('role')===role)
          return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
        return respond({...visible(this.read(meta),role,url.searchParams.get('manage')==='1'),role,cloud:true,media:!!this.env.MEDIA,ai:!!this.env.GEMINI_API_KEY})
      }
      if(mediaPath.test(path)&&req.method==='GET'){
        check(role,401)
        const file=await this.env.MEDIA?.get(path.slice(7))
        check(file,404)
        return new Response(file.body,{headers:{'Content-Type':file.httpMetadata.contentType,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
      }
      if((req.method==='GET'||req.method==='HEAD')&&path==='/media/proxy'){
        check(role,401)
        return await proxyDishMedia(url.searchParams,{
          authorizeOnly:req.headers.get('X-Kitchen-Authorize')==='1',
          session:token,historical:(id,raw)=>id&&this.read(this.meta()).orders.some(o=>o.items.some(d=>d.id===id&&(d.videoUrl===raw||d.images?.includes(raw)))),
          method:req.method,
          range:req.headers.get('Range')||'',
          env:this.env,
          getDish:id=>{
            const row=this.sql.exec("SELECT body FROM records WHERE kind='dish' AND id=?",id).toArray()[0]
            return row&&JSON.parse(row.body)
          },
          saveDish:(dish,fresh)=>{
            this.ctx.storage.transactionSync(()=>{
              const row=this.sql.exec("SELECT body FROM records WHERE kind='dish' AND id=?",dish.id).toArray()[0]
              if(!row)return
              const target=JSON.parse(row.body)
              if(target.revision!==dish.revision)return
              target.images=fresh.images
              target.videoUrl=fresh.video||''
              this.put('dish',target)
              const meta=this.meta()
              this.put('meta',{...meta,version:meta.version+1})
            })
          }
        })
      }
      check(req.method==='POST',405)
      check(role,401)
      if(path==='/media/upload'){
        check(this.env.MEDIA,503)
        check(Number(req.headers.get('Content-Length')??Infinity)<=1500000,413)
        const bytes=new Uint8Array(await req.arrayBuffer()),key=crypto.randomUUID()
        await this.env.MEDIA.put(key,bytes,{httpMetadata:{contentType:imageType(bytes)}})
        return respond({coverUrl:'/media/'+key})
      }
      if(path.startsWith('/dish/parse-')){
        const result=allowPreview(token,await parseDrafts(this.env,b,path==='/dish/parse-link',dictionary(this.read(this.meta())),path==='/dish/parse-video'))
        return respond(result,result.reason==='invalid_url'?400:200)
      }
      if(path==='/notify')return respond(await pushSettings(this.ctx.storage,role,b))
      if(path==='/cleanup'){
        check(role==='chef',403)
        if(typeof b.daily==='boolean'){
          await this.ctx.storage.put('clean:daily',b.daily)
          if(b.daily)await this.ctx.storage.setAlarm(Date.now()+86400000)
          else await this.ctx.storage.deleteAlarm()
          return respond({daily:b.daily})
        }
        return respond(await this.ctx.blockConcurrencyWhile(async()=>{
          try{return {...await clean(this.env.MEDIA,this.ctx.storage,()=>this.read(this.meta()),b),daily:!!await this.ctx.storage.get('clean:daily')}}
          catch(e){return {error:typeof e==='number'?e:500}}
        }))
      }
      if(path==='/suggest')return respond(await suggest(this.read(this.meta()).menu,b,this.env))
      const restore=path==='/restore'?await prepareRestore(role,token,b):null
      let result,event
      // All reads and writes below are synchronous within one object.
      this.ctx.storage.transactionSync(()=>{
        const meta=this.meta(),s=this.read(meta)
        result=restore?restore(s):change(s,role,path,b)
        if(s.version===meta.version)return
        if(restore){
          this.sql.exec("DELETE FROM records WHERE kind IN ('dish','order','catalog')")
          for(const d of s.menu)this.put('dish',d)
          for(const o of s.orders)this.put('order',o)
          if(s.catalog)this.put('catalog',{...s.catalog,id:1})
        }
        if(path==='/vote')this.put('vote',s.votes.find(v=>v.weekKey===b.weekKey))
        if(path==='/review/reply'||path==='/inventory/deduct')this.put('order',s.orders.find(o=>o.id===Number(b.orderId)))
        for(const row of [result].flat())if(row?.ok)this.put('dish',s.menu.find(d=>d.id===row.id))
        if(path==='/catalog')for(const dish of s.menu)this.put('dish',dish)
        if(s.catalog&&(path==='/catalog'||path.startsWith('/dish')))this.put('catalog',{...s.catalog,id:1})
        event=pushEvent(path,b,s)
        if(path==='/order/action'){
          this.put('order',s.orders.find(o=>o.id===b.id))
          if(b.action==='split')this.put('order',s.orders[0])
        }
        if(path==='/order')this.put('order',s.orders[0])
        if(path==='/status'||path==='/phase')this.put('order',s.orders.find(o=>o.id===b.id))
        this.put('meta',{id:1,version:s.version,studio:s.studio,wishes:s.wishes,purchases:s.purchases,profiles:s.profiles,favorites:s.favorites,kitchen:s.kitchen,prepared:s.prepared})
      })
      if(event)this.ctx.waitUntil(notify(this.ctx.storage,event).catch(()=>false))
      return respond(result??{ok:true})
    }catch(e){
      if(typeof e==='number')return respond({},e)
      if(typeof e?.status==='number')return respond({},e.status)
      if(e instanceof SyntaxError||e instanceof TypeError)return respond({},400)
      console.error(e.message)
      return respond({},500)
    }
  }
}
