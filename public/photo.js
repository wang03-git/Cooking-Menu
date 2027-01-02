export async function compress(file){
  if(file.size>20000000)throw Error('图片过大，请选用 20 MB 内的照片')
  const img=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1280/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*scale))
  canvas.height=Math.max(1,Math.round(img.height*scale))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  img.close()
  return encodeCanvas(canvas)
}
export async function encodeCanvas(canvas,cover=false){
  const convert=type=>new Promise(resolve=>canvas.toBlob(resolve,type,.8))
  let blob=await convert('image/webp')
  if(blob?.type!=='image/webp'){
    if(!cover)blob=await convert('image/jpeg')
    else{
      const {default:encodeWebP}=await import('./webp/encode.js')
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
      blob=new Blob([await encodeWebP(pixels,{quality:80})],{type:'image/webp'})
    }
  }
  if(!blob||blob.size>1040000)throw Error('请选用较小的图片')
  return blob
}
export async function encode(blob){
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let data=''
  for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(data)
}
export async function upload(blob){
  const r=await fetch('/media/upload',{method:'POST',body:blob})
  if(!r.ok)throw Error('封面上传失败，请重试')
  return (await r.json()).coverUrl
}

// Gemini returns normalized [top, left, bottom, right] for each finished dish.
export function cropRect(box,width,height){
  if(!Array.isArray(box)||box.length!==4||!box.every(v=>Number.isInteger(v)&&v>=0&&v<=1000))return null
  const [top,left,bottom,right]=box
  const x=Math.floor(width*left/1000),y=Math.floor(height*top/1000)
  const w=Math.ceil(width*right/1000)-x,h=Math.ceil(height*bottom/1000)-y
  if(w<48||h<48||w*h>=width*height*.96)return null
  return [x,y,w,h]
}
// Ignore the outer strips and downweight monochrome text and corners.
export function subject(pixels){
  let sum=0,x=0,y=0,r=0
  for(let j=5;j<59;j++)for(let i=5;i<59;i++){
    const k=(64*j+i)*4,a=pixels[k],b=pixels[k+1],c=pixels[k+2]
    const color=Math.max(a,b,c)-Math.min(a,b,c)
    const weight=(color+Math.min(30,Math.abs(b-pixels[k+5])))*pixels[k+3]*
      Math.max(0,1-((i-32)**2+(j-32)**2)/1152)
    sum+=weight;x+=weight*i;y+=weight*j;r+=weight*(i*i+j*j)
  }
  if(!sum)return [.5,.5,.9]
  x/=sum;y/=sum
  const spread=Math.sqrt(Math.max(0,r/sum-x*x-y*y))
  return [(x+.5)/64,(y+.5)/64,Math.min(.94,Math.max(.32,spread*3.5/64))]
}
function framing(img,region){
  const rect=cropRect(region,img.width,img.height)
  if(rect){
    const [x,y,w,h]=rect
    return [x+w/2,y+h/2,Math.max(w,h)*.96]
  }
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d')
  c.drawImage(img,0,0,64,64)
  const [x,y,size]=subject(c.getImageData(0,0,64,64).data)
  return [x*img.width,y*img.height,size*Math.min(img.width,img.height)]
}

export async function coverEditor(form,file,region,automatic=false){
  if(file.size>20000000)throw Error('图片过大，请选用 20 MB 内的照片')
  const input=form.elements.photo
  const box=document.createElement('div')
  box.className='cropEditor'
  const anchor=form.querySelector('.coverPick')||input.closest('label')
  anchor.after(box)
  box.textContent='正在定位主体…'
  let img
  try{img=await createImageBitmap(file)}catch{box.textContent='照片无法解码，请重新选择';return}
  if(!box.isConnected){img.close();return}
  box.innerHTML=`<canvas aria-label="封面取景，拖动照片或用方向键调整" tabindex="0"></canvas>
    <small>${automatic?"已自动裁剪，可直接保存。":"调整后请确认裁剪。"}拖动照片调整位置，滑动缩放。</small>
    <label>缩放<input type="range" min="1" max="6" step=".01" value="1.12"></label>
    <div class="tools"><button type="button" class="pill">圆形 · 切换卡片比例</button>
    <button type="button" class="pill">${automatic?"使用原图":"重新选图"}</button><button type="button" class="pill">确认裁剪</button></div>`
  const canvas=box.querySelector('canvas'),zoom=box.querySelector('input')
  const [ratio,again,confirm]=box.querySelectorAll('button')
  let [x,y,size]=framing(img,region)
  let aspect=1,w,h,drag
  zoom.value=Math.min(img.width,img.height)/size
  function paint(){
    form.cropRevision=(form.cropRevision||0)+1
    form.coverCanvas=automatic?canvas:null
    confirm.textContent='确认裁剪'
    w=Math.min(img.width,img.height*aspect)/+zoom.value
    h=w/aspect
    x=Math.max(w/2,Math.min(img.width-w/2,x))
    y=Math.max(h/2,Math.min(img.height-h/2,y))
    canvas.width=Math.max(1,Math.round(Math.min(1280,w)))
    canvas.height=Math.max(1,Math.round(canvas.width/aspect))
    const c=canvas.getContext('2d')
    if(aspect===1){
      const radius=canvas.width/2
      c.arc(radius,radius,radius,0,Math.PI*2)
      c.clip()
    }
    c.drawImage(img,x-w/2,y-h/2,w,h,0,0,canvas.width,canvas.height)
  }
  ratio.onclick=()=>{
    aspect=aspect===1?16/9:1
    ratio.textContent=aspect===1?'圆形 · 切换卡片比例':'卡片比例 · 切换圆形'
    paint()
  }
  again.onclick=()=>{
    if(!automatic)return input.click()
    form.coverCanvas=null
    form.original=form.elements.pic.value
    box.remove()
    img.close()
    form.querySelector('.coverPick b').textContent=form.querySelector('[name=pic]:checked').dataset.label+' · 未裁剪'
  }
  zoom.oninput=paint
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e}
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointermove=e=>{
    if(!drag||drag.pointerId!==e.pointerId)return
    x-=(e.clientX-drag.clientX)*w/canvas.clientWidth
    y-=(e.clientY-drag.clientY)*h/canvas.clientHeight
    drag=e;paint()
  }
  canvas.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return
    e.preventDefault()
    x+=((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*w/40
    y+=((e.key==='ArrowDown')-(e.key==='ArrowUp'))*h/40
    paint()
  }
  confirm.onclick=()=>{
    form.coverCanvas=canvas
    confirm.textContent='已确认 ✓'
  }
  paint()
  if(!automatic)box.scrollIntoView({block:'nearest'})
}
