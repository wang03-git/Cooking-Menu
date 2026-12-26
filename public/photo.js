export async function compress(file){
  if(file.size>20000000)throw Error('图片过大，请选用 20 MB 内的照片')
  const img=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1280/Math.max(img.width,img.height))
  canvas.width=Math.max(1,Math.round(img.width*scale))
  canvas.height=Math.max(1,Math.round(img.height*scale))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  img.close()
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
