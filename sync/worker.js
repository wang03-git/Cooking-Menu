const source='https://docs.google.com/document/d/1_Xggpsq69IF6K7dQrD4cOTRcNPD0h_x0yvcl4yCav7g/export?format=md'
const endpoint='https://api.github.com/repos/wang03-git/Cooking-Menu/contents/docs/requirements.md'
export async function download(request=fetch){
  const r=await request(source,{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Google export HTTP '+r.status)
  const body=await r.text()
  if(!/^(text\/(markdown|plain|x-markdown)|application\/octet-stream)/i.test(r.headers.get('content-type')||'')||
     /^\s*</.test(body)||body.trim().length<100||!body.includes('瑶瑶小厨'))throw Error('Unexpected document, preserving repository copy')
  const bytes=new TextEncoder().encode(body)
  if(bytes.length>900000)throw Error('Document too large')
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(binary)
}

export async function sync(token,request=fetch){
  if(!token)throw Error('GITHUB_TOKEN is not configured')
  const content=await download(request)
  const call=async (url,options={})=>{
    const r=await request(url,{...options,redirect:'manual',signal:AbortSignal.timeout(15000),headers:{
      'User-Agent':'yaoyao-doc-sync',Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'
    }})
    if(!r.ok)throw Error('GitHub '+(options.method||'GET')+' HTTP '+r.status)
    return r.json()
  }
  const old=await call(endpoint+'?ref=main')
  if(old.type!=='file'||old.encoding!=='base64'||!old.sha)throw Error('Unexpected GitHub response')
  if(old.content.replace(/\s/g,'')===content)return 'unchanged'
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
