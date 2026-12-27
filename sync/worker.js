const source='https://docs.google.com/document/d/1_Xggpsq69IF6K7dQrD4cOTRcNPD0h_x0yvcl4yCav7g/export?format=md'
const endpoint='https://api.github.com/repos/wang03-git/Cooking-Menu/contents/docs/requirements.md'
// Keep the Markdown small and give each exported image an immutable relative path.
export async function splitExport(body){
  if(body.length>8_000_000)throw Error('Export too large')
  const assets=new Map()
  const pattern=/^\[image\d+\]: <data:image\/(png|jpeg|webp);base64,([^>\r\n]+)>/gm
  let markdown='',offset=0
  for(const match of body.matchAll(pattern)){
    const [,type,data]=match
    if(data.length>4_000_000||assets.size>=16)throw Error('Image limit exceeded')
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data))
    const id=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
    const name='requirements-assets/'+id+'.'+type
    assets.set(name,data)
    markdown+=body.slice(offset,match.index)+match[0].slice(0,match[0].indexOf('<'))+name
    offset=match.index+match[0].length
  }
  markdown+=body.slice(offset)
  if(markdown.includes('data:image/'))throw Error('Unsupported inline image')
  return {markdown,assets}
}

export async function download(request=fetch){
  const r=await request(source,{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Google export HTTP '+r.status)
  const body=await r.text()
  if(!/^(text\/(markdown|plain|x-markdown)|application\/octet-stream)/i.test(r.headers.get('content-type')||'')||
     /^\s*</.test(body)||body.trim().length<100||!body.includes('瑶瑶小厨'))throw Error('Unexpected document, preserving repository copy')
  const {markdown,assets}=await splitExport(body)
  const bytes=new TextEncoder().encode(markdown)
  if(bytes.length>900000)throw Error('Document too large')
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {content:btoa(binary),assets}
}

export async function sync(token,request=fetch){
  if(!token)throw Error('GITHUB_TOKEN is not configured')
  const {content,assets}=await download(request)
  const call=async (url,options={},allowMissing=false)=>{
    const r=await request(url,{...options,redirect:'manual',signal:AbortSignal.timeout(15000),headers:{
      'User-Agent':'yaoyao-doc-sync',Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'
    }})
    if(allowMissing&&r.status===404)return null
    if(!r.ok)throw Error('GitHub '+(options.method||'GET')+' HTTP '+r.status)
    return r.json()
  }
  const old=await call(endpoint+'?ref=main')
  if(old.type!=='file'||old.encoding!=='base64'||!old.sha)throw Error('Unexpected GitHub response')
  if(old.content.replace(/\s/g,'')===content)return 'unchanged'
  // Only create new files. A failed upload leaves the previous document intact.
  for(const [name,data] of assets){
    const url=endpoint.slice(0,endpoint.lastIndexOf('/')+1)+name
    const found=await call(url+'?ref=main',{},true)
    if(found?.type==='file')continue
    if(found)throw Error('Unexpected asset path')
    await call(url,{method:'PUT',body:JSON.stringify({
      branch:'main',message:'Add kitchen requirements image',content:data
    })})
  }
  await call(endpoint,{method:'PUT',body:JSON.stringify({
    branch:'main',message:'Sync kitchen requirements from Google Docs',sha:old.sha,content
  })})
  return 'updated'
}

export default {
  async scheduled(event,env){
    if(!env.GITHUB_TOKEN){console.warn('Waiting for GITHUB_TOKEN');return}
    console.log(await sync(env.GITHUB_TOKEN))
  }
}
