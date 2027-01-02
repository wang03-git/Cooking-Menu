import {maxPhotos} from './public/import-limits.js'

const PAGE_DOMAINS=['xiaohongshu.com','xhslink.com','rednote.com']
const MEDIA_DOMAINS=['xhscdn.com','xhscdn.net']
const DESKTOP_UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const MOBILE_UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

export function normalizeMediaUrl(raw){
  if(typeof raw!=='string')return ''
  let s=raw.trim()
  if(!s)return ''
  if(s.startsWith('//'))s='https:'+s
  else if(s.startsWith('http://'))s='https://'+s.slice(7)
  return s
}

export function safeLink(value,images=false){
  try{
    const raw=images?normalizeMediaUrl(value):String(value??'')
    const u=new URL(raw)
    const domains=images?MEDIA_DOMAINS:PAGE_DOMAINS
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d))
  }catch{return false}
}

export function validCookie(value){
  return typeof value==='string'&&value.length<=8192&&!/[^\x20-\x7e]/.test(value)
}
function bounded(response,max){
  if(Number(response.headers.get('content-length'))>max){response.body?.cancel();throw 413}
  if(!response.body)return null
  let bytes=0
  return response.body.pipeThrough(new TransformStream({transform(chunk,controller){
    bytes+=chunk.byteLength
    if(bytes>max)throw 413
    controller.enqueue(chunk)
  }}))
}
function decodeHtml(s){
  if(!s)return ''
  return s
    .replace(/&amp;/g,'&')
    .replace(/&lt;/g,'<')
    .replace(/&gt;/g,'>')
    .replace(/&quot;/g,'"')
    .replace(/&#39;|&apos;/g,"'")
    .replace(/&#x2[fF];/g,'/')
    .replace(/&#10;/g,'\n')
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n<=0x10ffff?+n:0xfffd))
}

function unescapeJsonUrl(s){
  return normalizeMediaUrl(
    s.replace(/\\u002[fF]/g,'/').replace(/\\\//g,'/').replace(/\\u0026/gi,'&')
  )
}

function sanitizeJsObjectToJson(src){
  let out='',i=0,inStr=false,quote=''
  while(i<src.length){
    const ch=src[i]
    if(inStr){
      out+=ch
      if(ch==='\\'&&i+1<src.length)out+=src[++i]
      else if(ch===quote)inStr=false
      i++
      continue
    }
    if(ch==='"'||ch==="'"){
      inStr=true;quote=ch;out+='"';i++;continue
    }
    if(src.startsWith('void 0',i)&&!/[A-Za-z0-9_$]/.test(src[i-1]||'')&&!/[A-Za-z0-9_$]/.test(src[i+6]||'')){
      out+='null';i+=6;continue
    }
    if(/[A-Za-z_$]/.test(ch)&&!/[A-Za-z0-9_$]/.test(src[i-1]||'')){
      const m=src.slice(i,i+10).match(/^(undefined|NaN|Infinity)(?![A-Za-z0-9_$])/)
      if(m){
        let j=i+m[1].length
        while(j<src.length&&/\s/.test(src[j]))j++
        out+=src[j]===':'?JSON.stringify(m[1]):'null'
        i+=m[1].length
        continue
      }
    }
    out+=ch;i++
  }
  return out
}

export function extractInitialState(html){
  for(const marker of ['window.__INITIAL_STATE__','window.__INITIAL_SSR_STATE__']){
    const idx=html.indexOf(marker)
    if(idx===-1)continue
    const eq=html.indexOf('=',idx+marker.length)
    if(eq===-1)continue
    let start=eq+1
    while(start<html.length&&/\s/.test(html[start]))start++
    if(html[start]!=='{')continue
    let depth=0,inStr=false,quote='',end=-1
    for(let i=start;i<html.length;i++){
      const ch=html[i]
      if(inStr){
        if(ch==='\\')i++
        else if(ch===quote)inStr=false
        continue
      }
      if(ch==='"'||ch==="'"){inStr=true;quote=ch}
      else if(ch==='{')depth++
      else if(ch==='}'){depth--;if(depth===0){end=i+1;break}}
    }
    if(end===-1)continue
    const raw=html.slice(start,end)
    try{return JSON.parse(raw)}catch{}
    try{return JSON.parse(sanitizeJsObjectToJson(raw))}catch{}
  }
  return null
}

function pickNote(state,url){
  if(!state||typeof state!=='object')return null
  const noteId=url?.match(/\/(?:explore|discovery\/item|item)\/([a-f0-9]{16,32})/i)?.[1]
  const map=state.note?.noteDetailMap
  if(map&&typeof map==='object'){
    if(noteId&&map[noteId]?.note)return map[noteId].note
    const cur=state.note?.currentNoteId
    if(cur&&map[cur]?.note)return map[cur].note
    for(const entry of Object.values(map)){
      if(entry?.note&&(entry.note.title||entry.note.desc||entry.note.imageList?.length||entry.note.video))
        return entry.note
    }
  }
  for(const c of [state.note?.noteDetail?.note,state.note?.noteDetail,state.data?.note,state.noteData?.data?.noteData,state.noteData?.data?.note,state.noteData,state.note,state.noteData?.noteData,state.note?.note]){
    if(c&&typeof c==='object'&&(c.title||c.desc||c.imageList?.length||c.images?.length||c.video))return c
  }
  return null
}

function isPlaceholderImage(url){
  return /picasso-static|fe-platform|favicon|xhs[-_]?logo|default_avatar|assets\/logo/i.test(url)
}

function extractNoteImages(note){
  const list=Array.isArray(note?.imageList)?note.imageList:Array.isArray(note?.images)?note.images:[]
  const urls=[]
  for(const img of list){
    if(!img||typeof img!=='object')continue
    const info=Array.isArray(img.infoList)?img.infoList:[]
    const preferred=
      info.find(x=>x?.imageScene==='WB_DFT'&&x?.url)?.url||
      img.urlDefault||
      img.url||
      img.urlPre||
      info.find(x=>x?.url)?.url||
      ((img.traceId||img.fileId)?`https://sns-webpic-qc.xhscdn.com/${img.traceId||img.fileId}`:'')
    const u=normalizeMediaUrl(preferred)
    if(u&&safeLink(u,true)&&!isPlaceholderImage(u)&&!urls.includes(u))urls.push(u)
  }
  if(!urls.length&&note?.video?.image){
    const coverId=note.video.image.thumbnailFileid||note.video.image.firstFrameFileid
    if(coverId){
      const u=`https://sns-webpic-qc.xhscdn.com/${String(coverId).replace(/^\/+/,'')}`
      if(safeLink(u,true))urls.push(u)
    }
  }
  return urls.slice(0,maxPhotos)
}

function extractNoteVideo(note){
  if(!note||typeof note!=='object')return ''
  const stream=note.video?.media?.stream
  if(stream&&typeof stream==='object'){
    for(const codec of ['h264','h265','av1']){
      const list=stream[codec]
      if(!Array.isArray(list))continue
      for(const item of list){
        const u=normalizeMediaUrl(item?.masterUrl||item?.backupUrls?.[0]||item?.url)
        if(u&&safeLink(u,true))return u
      }
    }
  }
  const key=note.video?.consumer?.originVideoKey
  if(typeof key==='string'&&key.trim()){
    const u=`https://sns-video-bd.xhscdn.com/${key.trim().replace(/^\/+/,'')}`
    if(safeLink(u,true))return u
  }
  const direct=normalizeMediaUrl(note.video?.url||note.video?.masterUrl)
  if(direct&&safeLink(direct,true))return direct
  const list=Array.isArray(note.imageList)?note.imageList:[]
  for(const img of list){
    if(img?.livePhoto&&img?.stream?.h264?.[0]){
      const u=normalizeMediaUrl(img.stream.h264[0].masterUrl||img.stream.h264[0].backupUrls?.[0])
      if(u&&safeLink(u,true))return u
    }
  }
  return ''
}

function extractMeta(html){
  const lines=[],images=[],videos=[]
  for(const [tag] of html.matchAll(/<meta\s[^>]{1,16000}>/gi)){
    const key=tag.match(/(?:name|property)=["']([^"']+)["']/i)?.[1]?.toLowerCase()
    const value=decodeHtml(tag.match(/content=(["'])(.*?)\1/is)?.[2]||'').trim()
    if(!key||!value)continue
    if((key==='og:image'||key==='og:image:secure_url')&&safeLink(value,true))images.push(normalizeMediaUrl(value))
    if((key==='og:video'||key==='og:video:url'||key==='og:video:secure_url')&&safeLink(value,true))videos.push(normalizeMediaUrl(value))
    if(['og:title','og:description','description'].includes(key))lines.push(value)
  }
  return {lines:[...new Set(lines)],images:[...new Set(images)],videos:[...new Set(videos)]}
}

export function parseXhsNoteHtml(html,finalUrl=''){
  const state=extractInitialState(html)
  const note=pickNote(state,finalUrl)
  const meta=extractMeta(html)

  let images=extractNoteImages(note)
  let video=extractNoteVideo(note)

  if(!images.length){
    for(const u of meta.images)if(!isPlaceholderImage(u)&&!images.includes(u))images.push(u)
  }
  if(!video&&meta.videos.length)video=meta.videos[0]

  if(!video){
    const mMaster=html.match(/"masterUrl"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/)
    if(mMaster){
      const u=unescapeJsonUrl(mMaster[1])
      if(safeLink(u,true))video=u
    }
  }
  if(!video){
    const mOrigin=html.match(/"originVideoKey"\s*:\s*"([^"]+)"/)
    if(mOrigin){
      const key=mOrigin[1].replace(/\\u002[fF]|\\\//g,'/').replace(/^\/+/,'')
      const u=`https://sns-video-bd.xhscdn.com/${key}`
      if(safeLink(u,true))video=u
    }
  }
  if(!images.length){
    for(const m of html.matchAll(/"(?:urlDefault|urlPre)"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/g)){
      const u=unescapeJsonUrl(m[1])
      if(safeLink(u,true)&&!isPlaceholderImage(u)&&!images.includes(u)){
        images.push(u)
        if(images.length>=maxPhotos)break
      }
    }
  }

  const lines=[]
  const title=String(note?.title||'').trim()
  const desc=String(note?.desc||'').replace(/#[^#\n\r]+\[话题\]#/g,'').trim()
  if(title)lines.push('菜名：'+title)
  if(desc)lines.push(desc)
  if(!lines.length)lines.push(...meta.lines)

  const text=[...new Set(lines)].join('\n').slice(0,12000)
  const blocked=/登录后查看|访问受限|笔记已删除|安全验证|安全限制|页面不见了|account exception|sign in to view/i.test(text)
  return {
    text,
    images:images.slice(0,maxPhotos),
    video,
    blocked,
    finalUrl
  }
}

function mergeCookies(existing,setCookies){
  const jar=new Map()
  for(const part of String(existing||'').split(';')){
    const eq=part.indexOf('=')
    if(eq>0)jar.set(part.slice(0,eq).trim(),part.slice(eq+1).trim())
  }
  for(const sc of setCookies){
    const first=sc.split(';')[0]
    const eq=first.indexOf('=')
    if(eq>0)jar.set(first.slice(0,eq).trim(),first.slice(eq+1).trim())
  }
  return [...jar.entries()].map(([k,v])=>`${k}=${v}`).join('; ')
}

function getSetCookies(headers){
  if(typeof headers.getSetCookie==='function')return headers.getSetCookie()
  const v=headers.get('set-cookie')
  return v?[v]:[]
}

export async function fetchXhsNote(link,{ua=DESKTOP_UA,cookie=''}={},fetchImpl){
  const doFetch=fetchImpl||globalThis.fetch
  const signal=AbortSignal.timeout(8000)
  let current=link,jar=''
  if(!validCookie(cookie))throw 400
  for(let i=0;i<6;i++){
    if(!safeLink(current,false))throw 400
    const path=new URL(current).pathname
    if(/^\/(?:captcha|404\/sec_)/i.test(path))throw 'blocked_captcha'
    if(/^\/(?:website-login|login)(?:\/|$)/i.test(path))throw 'login_required'
    const headers={
      'User-Agent':ua,
      'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer':'https://www.xiaohongshu.com/'
    }
    if(jar&&!validCookie(jar))throw 400
    const trusted=/(^|\.)xiaohongshu\.com$/.test(new URL(current).hostname)
    const sent=trusted?mergeCookies(cookie,jar.split('; ')):jar
    if(!validCookie(sent))throw 400
    if(sent)headers.Cookie=sent
    const response=await doFetch(current,{headers,redirect:'manual',signal})
    jar=mergeCookies(jar,getSetCookies(response.headers))
    if(response.status>=300&&response.status<400&&response.headers.has('location')){
      await response.body?.cancel()
      current=new URL(response.headers.get('location'),current).href
      continue
    }
    if(!response.ok){await response.body?.cancel();throw response.status}
    const html=await new Response(bounded(response,3*1024*1024)).text()
    const metaRefresh=html.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'\s>]+)/i)?.[1]
    if(metaRefresh&&/xhslink\.com/i.test(new URL(current).hostname)){
      const next=new URL(decodeHtml(metaRefresh),current).href
      if(safeLink(next,false)){current=next;continue}
    }
    return {html,finalUrl:current}
  }
  throw 502
}

export async function resolveXhsNote(link,env={},fetchImpl){
  const cookie=env.XHS_COOKIE||''
  const first=await fetchXhsNote(link,{ua:DESKTOP_UA,cookie},fetchImpl).catch(e=>{
    if(e!==403)throw e
    return {html:'',finalUrl:link,denied:true}
  })
  let parsed=parseXhsNoteHtml(first.html,first.finalUrl)

  if(!parsed.images.length&&!parsed.video&&(parsed.blocked||!parsed.text)){
    let altUrl=first.finalUrl
    if(/\/discovery\/item\//.test(altUrl))altUrl=altUrl.replace('/discovery/item/','/explore/')
    else if(/\/explore\//.test(altUrl))altUrl=altUrl.replace('/explore/','/discovery/item/')
    const second=await fetchXhsNote(altUrl,{ua:MOBILE_UA,cookie},fetchImpl)
    const secondParsed=parseXhsNoteHtml(second.html,second.finalUrl)
    if(secondParsed.images.length||secondParsed.video||(secondParsed.text&&!secondParsed.blocked)){
      parsed=secondParsed
    }
  }

  if(parsed.blocked||first.denied&&!parsed.text&&!parsed.images.length&&!parsed.video)throw 'login_required'
  if(!parsed.text&&!parsed.images.length&&!parsed.video)throw new URL(first.finalUrl).searchParams.has('xsec_token')?'empty_state':'missing_token'
  return parsed
}

function fallbackContentType(url){
  if(/\.(mp4|m4v|mov)(\?|$)/i.test(url)||/sns-video|video/i.test(url))return 'video/mp4'
  if(/\.webp(\?|$)/i.test(url))return 'image/webp'
  if(/\.png(\?|$)/i.test(url))return 'image/png'
  return 'image/jpeg'
}

export async function proxyMediaRequest(rawUrl,{method='GET',range=''}={},fetchImpl){
  const doFetch=fetchImpl||globalThis.fetch
  if(!safeLink(rawUrl,true))throw 400
  let current=normalizeMediaUrl(rawUrl)
  const headers={
    'User-Agent':DESKTOP_UA,
    'Referer':'https://www.xiaohongshu.com/',
    'Accept':'*/*'
  }
  if(range&&/^bytes=\d*-\d*(,\s*\d*-\d*)*$/.test(range.trim())){
    headers.Range=range.trim()
  }

  let res
  for(let hop=0;hop<5;hop++){
    res=await doFetch(current,{method:method==='HEAD'?'HEAD':'GET',headers,redirect:'manual',signal:AbortSignal.timeout(15000)})
    if(res.status>=300&&res.status<400&&res.headers.has('location')){
      await res.body?.cancel()
      const next=new URL(res.headers.get('location'),current).href
      if(!next.startsWith('https://')||!safeLink(next,true))throw 403
      current=next
      continue
    }
    break
  }

  if(!res||(res.status!==200&&res.status!==206)){
    await res?.body?.cancel()
    const err=new Error('upstream_media_error')
    err.status=res?.status>=400?res.status:502
    throw err
  }

  let type=(res.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()
  if(type==='application/octet-stream'||type==='binary/octet-stream'||!type){
    type=fallbackContentType(current)
  }
  if(!/^(image\/(jpeg|jpg|png|webp|gif|avif|heic)|video\/(mp4|webm|quicktime|x-m4v))$/.test(type)){await res.body?.cancel();throw 502}

  const outHeaders=new Headers()
  outHeaders.set('Content-Type',type)
  outHeaders.set('Cache-Control','private, max-age=600')
  outHeaders.set('X-Content-Type-Options','nosniff')
  outHeaders.set('Accept-Ranges',res.headers.get('accept-ranges')||'bytes')
  for(const name of ['content-length','content-range','etag','last-modified']){
    const v=res.headers.get(name)
    if(v)outHeaders.set(name,v)
  }
  return new Response(method==='HEAD'?null:bounded(res,64*1024*1024),{status:res.status,headers:outHeaders})
}

const refreshing=new Map()
async function proxyDishMediaInner(params,{method='GET',range='',env={},getDish,saveDish,fetchImpl}={}){
  const rawUrl=params.get('url')||''
  try{
    return await proxyMediaRequest(rawUrl,{method,range},fetchImpl)
  }catch(err){
    const status=err?.status
    const dishId=Number(params.get('dish'))
    if(!dishId||!getDish||(status!==403&&status!==404&&status!==410))throw err
    const dish=await getDish(dishId)
    if(!dish?.sourceUrl)throw err
    const kind=params.get('kind')
    const idx=Number(params.get('idx')||0)
    const normRaw=normalizeMediaUrl(rawUrl)
    const matches=kind==='video'?normalizeMediaUrl(dish.videoUrl)===normRaw:normalizeMediaUrl(dish.images?.[idx])===normRaw
    if(!matches)throw err

    const key=dish.id+':'+dish.sourceUrl
    if(!refreshing.has(key))refreshing.set(key,resolveXhsNote(dish.sourceUrl,env,fetchImpl).then(async fresh=>{
      if(saveDish)await saveDish(dish,fresh)
      return fresh
    }).finally(()=>refreshing.delete(key)))
    const fresh=await refreshing.get(key)
    const nextUrl=kind==='video'?fresh.video:(fresh.images?.[idx]||fresh.images?.[0])
    if(!nextUrl)throw err
    return await proxyMediaRequest(nextUrl,{method,range},fetchImpl)
  }
}

const previews=new Map()
export function allowPreview(session,result){
  for(const [key,row] of previews)if(row.until<Date.now())previews.delete(key)
  if(result.drafts)previews.set(session,{until:Date.now()+1800000,urls:new Set(result.drafts.flatMap(d=>[...d.images,d.videoUrl]))})
  return result
}
let active=0
export async function proxyDishMedia(params,options){
  const raw=params.get('url'),id=Number(params.get('dish'))
  if(!safeLink(raw,true))throw 400
  const preview=previews.get(options.session)
  const dish=Number.isSafeInteger(id)&&id>0&&await options.getDish(id)
  if(!(preview?.until>Date.now()&&preview.urls.has(raw))&&
     !(dish&&(dish.videoUrl===raw||dish.images?.includes(raw)))&&!options.historical?.(id,raw))throw 403
  if(options.authorizeOnly)return new Response(null,{status:204})
  return limitedStream(()=>proxyDishMediaInner(params,options))
}
export async function limitedStream(open){
  if(active>=10)throw 429
  active++
  let released=false
  const release=()=>{if(!released){released=true;active--}}
  try{
    const response=await open()
    if(!response.body){release();return response}
    const reader=response.body.getReader()
    reader.closed.then(release,release)
    return new Response(new ReadableStream({
      async pull(controller){
        const {done,value}=await reader.read()
        if(done)controller.close()
        else controller.enqueue(value)
      },
      cancel(reason){return reader.cancel(reason)}
    }),{status:response.status,headers:response.headers})
  }catch(e){release();throw e}
}
