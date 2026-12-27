import {DurableObject} from 'cloudflare:workers'
import {sync} from './worker.js'
import {page,script} from './page.js'

const headers={
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
}
function response(message,status=200,type='text/plain'){
  return new Response(message,{status,headers:{...headers,'Content-Type':type+'; charset=utf-8'}})
}
const encoder=new TextEncoder()
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function key(env){
  return crypto.subtle.importKey('raw',bytes(env.VAULT_KEY),'AES-GCM',false,['encrypt','decrypt'])
}
async function authorized(env,code){
  if(!env.SETUP_HASH||Date.now()>=Number(env.SETUP_UNTIL)||!env.SETUP_UNTIL||!code)return false
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(code))
  return crypto.subtle.timingSafeEqual(digest,bytes(env.SETUP_HASH))
}
export class SyncVault extends DurableObject {
  async configure(token){
    if(this.env.GITHUB_TOKEN||await this.ctx.storage.get('token'))return 'locked'
    const result=await fetch('https://api.github.com/repos/wang03-git/Cooking-Menu/contents/docs/requirements.md?ref=main',{
      headers:{'User-Agent':'yaoyao-doc-sync',Authorization:'Bearer '+token,Accept:'application/vnd.github.object+json'},
      redirect:'manual',signal:AbortSignal.timeout(12000)
    })
    if(!result.ok){await result.body?.cancel();return [401,403,404].includes(result.status)?'denied':'retry'}
    if((await result.json()).path!=='docs/requirements.md')return 'retry'
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(this.env),encoder.encode(token))
    return this.ctx.storage.transaction(async tx=>{
      if(await tx.get('token'))return 'locked'
      await tx.put('token',{iv,ciphertext})
      return 'saved'
    })
  }
  async configured(){return !!(this.env.GITHUB_TOKEN||await this.ctx.storage.get('token'))}
  async run(){
    const record=await this.ctx.storage.get('token')
    if(!record)return 'waiting'
    const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},await key(this.env),record.ciphertext)
    return sync(new TextDecoder().decode(plaintext))
  }
}
export default {
  async scheduled(event,env){
    console.log(env.GITHUB_TOKEN?await sync(env.GITHUB_TOKEN):await env.VAULT.getByName('docs').run())
  },
  async fetch(req,env){
    try{
      const url=new URL(req.url)
      if(req.method==='GET'&&url.pathname==='/setup.js')return response(script,200,'text/javascript')
      if(req.method==='GET'&&url.pathname==='/')return response(page,200,'text/html')
      if(req.method!=='POST'||!['/check','/save'].includes(url.pathname))return response('Not found',404)
      if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return response('denied',403)
      if(!await authorized(env,req.headers.get('X-Setup-Code')))return response('expired',403)
      const vault=env.VAULT.getByName('docs')
      if(url.pathname==='/check')return response(await vault.configured()?'locked':'ready')
      if(Number(req.headers.get('content-length')??Infinity)>1024)return response('invalid',413)
      const {token}=await req.json()
      if(typeof token!=='string'||!/^github_pat_[A-Za-z0-9_]{25,240}$/.test(token))return response('invalid',400)
      return response(await vault.configure(token))
    }catch{return response('retry',503)}
  }
}
