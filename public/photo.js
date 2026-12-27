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
