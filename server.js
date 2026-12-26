import {change,check,visible} from './kitchen.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync} from 'node:fs'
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
const assets=new Map(readdirSync('public').map(file=>['/'+file,readFileSync('public/'+file)]))
const types={html:'text/html',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',png:'image/png',webp:'image/webp'}
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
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
    if(req.method==='GET'&&path==='/state'){
      if(!role)return send({demo,role:null})
      const s=read()
      visible(s,role)
      return send({...s,role,demo})
    }
    check(req.method==='POST'&&req.headers['content-type']==='application/json',403)
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){body+=chunk;check(body.length<40000,413)}
    const b=JSON.parse(body)
    if(path==='/login'){
      if(!demo)b.role=accountRole(b.username,env)
      check(['chef','guest'].includes(b.role),401)
      const now=Date.now(), recent=(attempts.get(b.role)||[]).filter(t=>now-t<60000)
      check(recent.length<12,429)
      if(!demo&&!timingSafeEqual(hash(String(b.password)),hash(passwords[b.role]))){
        attempts.set(b.role,[...recent,now])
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
      const s=read()
      change(s,role,path,b)
      db.prepare('UPDATE kitchen SET body=?').run(JSON.stringify(s))
    }
    send({ok:true})
  }catch(e){
    if(e instanceof Error && !(e instanceof SyntaxError || e instanceof TypeError))console.error(e)
    send({},typeof e==='number'?e:400)
  }
})
server.listen(Number(env.PORT||3210),demo?'127.0.0.1':env.HOST||'127.0.0.1',()=>console.log('Kitty Kitchen',server.address()))
