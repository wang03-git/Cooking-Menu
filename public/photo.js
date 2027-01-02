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
async function encodeCanvas(canvas){
  const convert=type=>new Promise(resolve=>canvas.toBlob(resolve,type,.8))
  let blob=await convert('image/webp')
  if(blob?.type!=='image/webp')blob=await convert('image/jpeg')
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
export async function cropDish(blob,box){
  const bitmap=await createImageBitmap(blob)
  try{
    const rect=cropRect(box,bitmap.width,bitmap.height)
    if(!rect)return null
    const canvas=document.createElement('canvas')
    canvas.width=rect[2]
    canvas.height=rect[3]
    canvas.getContext('2d').drawImage(bitmap,...rect,0,0,canvas.width,canvas.height)
    return await encodeCanvas(canvas)
  }finally{bitmap.close()}
}

// Local suggestion: choose the region with the strongest colour and texture.
function focalPoint(img){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d')
  c.drawImage(img,0,0,64,64)
  const pixels=c.getImageData(0,0,64,64).data
  let best=0,point=[.5,.5]
  for(let y=8;y<=56;y+=4)for(let x=8;x<=56;x+=4){
    let score=0
    for(let j=y-8;j<y+8;j++)for(let i=x-8;i<x+8;i++){
      const k=(64*j+i)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2]
      score+=Math.max(r,g,b)-Math.min(r,g,b)+Math.abs(g-pixels[k+5]||0)
    }
    score*=1-((x-32)**2+(y-32)**2)/4096
    if(score>best){best=score;point=[x/64,y/64]}
  }
  return point
}

export async function coverEditor(form,file){
  if(file.size>20000000)throw Error('图片过大，请选用 20 MB 内的照片')
  const input=form.elements.photo
  const box=document.createElement('div')
  box.className='cropEditor'
  input.closest('label').after(box)
  box.textContent='正在定位主体…'
  let img
  try{img=await createImageBitmap(file)}catch{box.textContent='照片无法解码，请重新选择';return}
  if(!box.isConnected){img.close();return}
  box.innerHTML=`<canvas aria-label="封面取景，拖动照片或用方向键调整" tabindex="0"></canvas>
    <small>已按画面色彩和纹理推荐取景。拖动照片调整位置，滑动缩放。</small>
    <label>缩放<input type="range" min="1" max="6" step=".01" value="1.12"></label>
    <div class="tools"><button type="button" class="pill">卡片比例</button>
    <button type="button" class="pill">重新选图</button><button type="button" class="pill">确认裁剪</button></div>`
  const canvas=box.querySelector('canvas'),zoom=box.querySelector('input')
  const [ratio,again,confirm]=box.querySelectorAll('button')
  const [fx,fy]=focalPoint(img)
  let x=fx*img.width,y=fy*img.height,aspect=16/9,w,h,drag,revision=0
  function paint(){
    revision++
    form.coverBlob=null
    confirm.textContent='确认裁剪'
    w=Math.min(img.width,img.height*aspect)/+zoom.value
    h=w/aspect
    x=Math.max(w/2,Math.min(img.width-w/2,x))
    y=Math.max(h/2,Math.min(img.height-h/2,y))
    canvas.width=Math.max(1,Math.round(Math.min(1280,w)))
    canvas.height=Math.max(1,Math.round(canvas.width/aspect))
    canvas.getContext('2d').drawImage(img,x-w/2,y-h/2,w,h,0,0,canvas.width,canvas.height)
  }
  ratio.onclick=()=>{aspect=aspect===1?16/9:1;ratio.textContent=aspect===1?'正方形 1:1':'卡片比例';paint()}
  again.onclick=()=>input.click()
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
  confirm.onclick=async()=>{
    const current=revision
    try{
      const blob=await encodeCanvas(canvas)
      if(current!==revision||!box.isConnected)return
      form.coverBlob=blob
      confirm.textContent='已确认 ✓'
    }catch(e){confirm.textContent=e.message}
  }
  paint()
  box.scrollIntoView({block:'nearest'})
}
