import {join,relative} from 'node:path'
import {readVote} from './cooperation.js'
import {prepareRestore} from './restore.js'
import {privateData} from './studio.js'
import {suggest} from './pantry.js'
import {maxImportBytes} from './public/import-limits.js'
import {mediaPath,imageType,parseDrafts} from './imports.js'
import {proxyDishMedia,allowPreview} from './xhs.js'
import {dictionary,change,check,visible} from './kitchen.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,randomBytes,timingSafeEqual,createHash} from 'node:crypto'
import {mkdirSync,writeFileSync,existsSync,readFileSync,readdirSync} from 'node:fs'
import {Readable} from 'node:stream'
import {accountRole} from './accounts.js'
import menu from './menu.js'

const env=process.env, demo=process.argv.includes('--demo')
const passwords={chef:env.CHEF_PASSWORD,guest:env.GUEST_PASSWORD}
if(!demo && (!Object.values(passwords).every(p=>p?.length>=8)))
  throw Error('请设置两个密码，每个至少 8 位')
const dir=env.DATA_DIR || (demo?'data/demo':'data/live')
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(dir+'/kitchen.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS kitchen(id INTEGER PRIMARY KEY, body TEXT)')
db.prepare('INSERT OR IGNORE INTO kitchen VALUES(1,?)').run(JSON.stringify({menu,orders:[],favorites:[],version:1}))
const read=()=>JSON.parse(db.prepare('SELECT body FROM kitchen').get().body)
const sessions=new Map(), attempts=new Map()
const hash=value=>createHash('sha256').update(value).digest()
const assets=new Map(readdirSync('public',{recursive:true,withFileTypes:true}).filter(d=>d.isFile()).map(d=>relative('public',join(d.parentPath,d.name))).map(file=>['/'+file,readFileSync('public/'+file)]))
const types={wasm:'application/wasm',svg:'image/svg+xml',shortcut:'application/octet-stream',html:'text/html',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',png:'image/png',webp:'image/webp'}
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; media-src 'self' blob: https:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  function send(data,status=200){
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify(data))
  }
  try{
    if(demo)check(/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host),403)
    const file=path==='/'?'/index.html':path
    if(assets.has(file)){
      res.writeHead(200,{'Content-Type':types[file.split('.').pop()]})
      return res.end(assets.get(file))
    }
    const token=req.headers.cookie?.match(/(?:^|; *)kitty=([a-f0-9]+)/)?.[1]
    const session=sessions.get(token)
    const role=session?.until>Date.now()?session.role:null
    if(req.method==='GET'&&path==='/vote')return send(readVote(read(),role,new URL(req.url,'http://localhost').searchParams.get('week')))
    if(req.method==='GET'&&['/materials','/backup'].includes(path)){check(role==='chef',role?403:401);return send(privateData(read(),role,path))}
    if(req.method==='GET'&&path==='/state'){
      if(!role)return send({demo,role:null})
      const s=read()
      visible(s,role,new URL(req.url,"http://localhost").searchParams.get("manage")==="1")
      return send({...s,role,demo,media:true,ai:!!env.GEMINI_API_KEY})
    }
    if(req.method==='GET'&&mediaPath.test(path)){
      check(role,401)
      check(existsSync(dir+path),404)
      const data=readFileSync(dir+path)
      res.writeHead(200,{'Content-Type':imageType(data),'X-Content-Type-Options':'nosniff'})
      return res.end(data)
    }
    if((req.method==='GET'||req.method==='HEAD')&&path==='/media/proxy'){
      check(role,401)
      const u=new URL(req.url,'http://localhost')
      const out=await proxyDishMedia(u.searchParams,{
        session:token,historical:(id,url)=>id&&read().orders.some(o=>o.items.some(d=>d.id===id&&(d.videoUrl===url||d.images?.includes(url)))),
        method:req.method,
        range:req.headers.range||'',
        env,
        getDish:id=>read().menu.find(d=>d.id===id),
        saveDish:(dish,fresh)=>{
          const s=read(),target=s.menu.find(d=>d.id===dish.id)
          if(target&&target.revision===dish.revision){
            target.images=fresh.images
            target.videoUrl=fresh.video||''
            s.version++
            db.prepare('UPDATE kitchen SET body=?').run(JSON.stringify(s))
          }
        }
      })
      const hdrs={}
      out.headers.forEach((v,k)=>{hdrs[k]=v})
      res.writeHead(out.status,hdrs)
      if(req.method==='HEAD'||!out.body)return res.end()
      const stream=Readable.fromWeb(out.body)
      res.on('close',()=>stream.destroy())
      stream.on('error',()=>res.destroy())
      return stream.pipe(res)
    }
    check(env.ALLOWED_ORIGIN?req.headers.origin===env.ALLOWED_ORIGIN:req.headers.origin==='http://'+req.headers.host||req.headers.origin==='https://'+req.headers.host,403)
    if(req.method==='POST'&&path==='/media/upload'){
      check(role,401)
      const chunks=[]
      let size=0
      for await(const chunk of req){size+=chunk.length;check(size<=1500000,413);chunks.push(chunk)}
      const data=Buffer.concat(chunks),coverUrl='/media/'+randomUUID()
      imageType(data)
      mkdirSync(dir+'/media',{recursive:true})
      writeFileSync(dir+coverUrl,data)
      return send({coverUrl})
    }
    check(req.method==='POST'&&req.headers['content-type']==='application/json',403)
    if(path.startsWith('/dish'))check(role,401)
    let body='',size=0
    req.setEncoding('utf8')
    for await(const chunk of req){body+=chunk;size+=Buffer.byteLength(chunk);check(size<=(path==='/restore'?5000000:path.startsWith('/dish/parse-')?maxImportBytes:path==='/dish/batch'?400000:64000),413)}
    const b=JSON.parse(body)
    if(path==='/login'){
      if(!demo)b.role=accountRole(b.username,env)
      check(['chef','guest'].includes(b.role),401)
      const bucket=b.role+':'+req.socket.remoteAddress,now=Date.now()
      for(const [k,times] of attempts)if(now-times.at(-1)>=60000)attempts.delete(k)
      const recent=(attempts.get(bucket)||[]).filter(t=>now-t<60000)
      check(recent.length<12,429)
      if(!demo&&!timingSafeEqual(hash(String(b.password)),hash(passwords[b.role]))){
        attempts.set(bucket,[...recent,now])
        throw 401
      }
      for(const [id,s] of sessions)if(s.until<=now)sessions.delete(id)
      const id=randomBytes(32).toString('hex')
      sessions.set(id,{role:b.role,until:now+604800000})
      res.setHeader('Set-Cookie','kitty='+id+'; HttpOnly; Path=/; SameSite=Strict; Max-Age=604800'+(demo?'':'; Secure'))
    }else if(path==='/logout'){
      sessions.delete(token)
      res.setHeader('Set-Cookie','kitty=; Path=/; Max-Age=0')
    }else{
      check(role,401)
      if(path==='/dish/parse-video'||path==='/dish/parse-image'||path==='/dish/parse-link'){
        const result=allowPreview(token,await parseDrafts(env,b,path==='/dish/parse-link',dictionary(read()),path==='/dish/parse-video'))
        return send(result,result.reason==='invalid_url'?400:200)
      }
      const restore=path==='/restore'?await prepareRestore(role,token,b):null
      const s=read()
      if(path==='/suggest')return send(await suggest(s.menu,b,env))
      const result=restore?restore(s):change(s,role,path,b)
      if(restore&&(b.dryRun!==false||result.invalid))return send(result)
      db.prepare('UPDATE kitchen SET body=?').run(JSON.stringify(s))
      if(result)return send(result)
    }
    send({ok:true})
  }catch(e){
    if(e instanceof Error && !(e instanceof SyntaxError || e instanceof TypeError) && !e.status)console.error(e)
    send({},typeof e==='number'?e:(typeof e?.status==='number'?e.status:400))
  }
})
server.listen(Number(env.PORT||3210),demo?'127.0.0.1':env.HOST||'127.0.0.1',()=>console.log('Kitty Kitchen',server.address()))
