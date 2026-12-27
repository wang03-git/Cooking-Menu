import {encode} from './photo.js'

export function wav(samples,rate){
  const size=samples.length*2
  const buffer=new ArrayBuffer(44+size),v=new DataView(buffer)
  const put=(pos,s)=>[...s].forEach((c,i)=>v.setUint8(pos+i,c.charCodeAt(0)))
  put(0,'RIFF')
  v.setUint32(4,size+36,true)
  put(8,'WAVEfmt ')
  v.setUint32(16,16,true)
  v.setUint16(20,1,true)
  v.setUint16(22,1,true)
  v.setUint32(24,rate,true)
  v.setUint32(28,rate*2,true)
  v.setUint16(32,2,true)
  v.setUint16(34,16,true)
  put(36,'data')
  v.setUint32(40,size,true)
  samples.forEach((s,i)=>v.setInt16(44+i*2,Math.max(-1,Math.min(1,s))*32767,true))
  return new Blob([buffer],{type:'audio/wav'})
}
async function audioTrack(file){
  const ctx=new OfflineAudioContext(1,1,16000)
  const sound=await ctx.decodeAudioData(await file.arrayBuffer())
  if(sound.duration>181)return ''
  return encode(wav(sound.getChannelData(0),sound.sampleRate))
}
function waitFor(video,event){
  return new Promise((resolve,reject)=>{
    const end=ok=>{
      clearTimeout(timer)
      video['on'+event]=video.onerror=null
      if(ok)resolve()
      else reject(Error('无法读取此视频，请改用 MP4 或导入截图。'))
    }
    const timer=setTimeout(()=>end(false),12000)
    video['on'+event]=()=>end(true)
    video.onerror=()=>end(false)
  })
}
export async function extract(file,framesOnly,progress){
  const remote=typeof file==='string'
  if(remote){
    let link
    try{link=new URL(file)}catch{}
    if(!link||link.protocol!=='https:'||link.username||link.password)throw Error('请输入公开视频的 HTTPS 直链')
  }else if(!file?.size||!(/\.(mp4|mov|webm)$/i.test(file.name)||['video/mp4','video/quicktime','video/webm'].includes(file.type)))throw Error('请选择 MP4、MOV 或 WebM 视频')
  if(file.size>50000000&&!framesOnly)throw Error('视频超过 50 MB，请点下方「仅抽帧」或裁短后重试')
  const v=document.createElement('video'),url=remote?file:URL.createObjectURL(file)
  if(remote)v.crossOrigin='anonymous'
  v.muted=true
  v.playsInline=true
  v.preload='auto'
  try{
    const ready=waitFor(v,'loadedmetadata')
    v.src=url
    try{await ready}catch(e){if(remote)throw Error('直链无法读取，请下载后从相册选择，或使用小红书导入。');throw e}
    if(!Number.isFinite(v.duration)||v.duration<=0||!v.videoWidth)throw Error('读取视频失败，请导入截图。')
    if(v.duration>180&&!framesOnly)throw Error('超过 3 分钟，请点「仅抽帧」或裁短后重试')
    const c=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight))
    c.width=Math.round(v.videoWidth*scale)
    c.height=Math.round(v.videoHeight*scale)
    const frames=[]
    for(let i=0;i<10;i++){
      progress('正在提取画面 '+(i+1)+' / 10')
      const next=waitFor(v,'seeked')
      v.currentTime=v.duration*(i+.5)/10
      await next
      c.getContext('2d').drawImage(v,0,0,c.width,c.height)
      const convert=(type,quality)=>new Promise(resolve=>c.toBlob(resolve,type,quality))
      let blob=await convert('image/webp',.72)
      if(!blob||blob.type!=='image/webp'||blob.size>440000)blob=await convert('image/jpeg',.68)
      if(!blob||blob.size>440000)throw Error('画面过大，请降低视频分辨率或改用截图。')
      frames.push(blob)
    }
    progress('正在提取口播…')
    const audio=framesOnly||remote?'':await audioTrack(file).catch(()=>'')
    return {frames,audio}
  }finally{
    v.removeAttribute('src')
    v.load()
    if(!remote)URL.revokeObjectURL(url)
  }
}
