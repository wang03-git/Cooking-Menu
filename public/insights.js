export function insights(orders){
  const done=orders.filter(o=>o.status===2)
  const timed=done.filter(o=>o.startedAt&&o.finishedAt>=o.startedAt)
  const minutes=timed.reduce((sum,o)=>sum+(o.finishedAt-o.startedAt)/60000,0)
  const dishes=new Map(),tastes=new Map()
  for(const order of done){
    const counted=new Set()
    for(const item of order.items){
      if(!counted.has(item.id)){
        const row=dishes.get(item.id)||{name:item.name,count:0}
        row.count++
        dishes.set(item.id,row)
        counted.add(item.id)
      }
      const o=item.options
      if(o)for(const key of [o.spice,o.portion,...(o.avoid||[])]){
        if(key)tastes.set(key,(tastes.get(key)||0)+1)
      }
    }
  }
  return {count:done.length,minutes:timed.length?Number((minutes/timed.length).toFixed(1)):null,samples:timed.length,
    dishes:[...dishes.values()].sort((a,b)=>b.count-a.count).slice(0,5),
    tastes:[...tastes].sort((a,b)=>b[1]-a[1]).slice(0,6)}
}

let audio
const tones={bell:[659,988],bird:[784,1047,1319],soft:[523,659,784]}
export function soundChoice(){
  try{return localStorage.getItem('kitchen-tone')||'off'}catch{return 'off'}
}
export async function ring(tone,save=false){
  if(tones[tone]){
    audio??=new AudioContext()
    await audio.resume()
    tones[tone].forEach((hz,i)=>{
      const oscillator=audio.createOscillator(),volume=audio.createGain(),start=audio.currentTime+i*.16
      oscillator.frequency.value=hz
      volume.gain.setValueAtTime(.09,start)
      volume.gain.exponentialRampToValueAtTime(.001,start+.42)
      oscillator.connect(volume).connect(audio.destination)
      oscillator.start(start);oscillator.stop(start+.44)
    })
  }
  if(save)localStorage.setItem('kitchen-tone',tone)
}

export function periodReport(state,period){
  const date=o=>new Date(o.date+28800000).toISOString()
  const done=state.orders.filter(o=>o.status===2&&date(o).startsWith(period))
  const scenes=new Map(),series=new Map()
  for(const o of done){
    const scene=o.scene||'日常用餐'
    scenes.set(scene,(scenes.get(scene)||0)+1)
    for(const d of o.items){
      const cost=d.cost||state.menu.find(v=>v.id===d.id)?.cost||''
      const idx=period.length===4?Number(date(o).slice(5,7))-1:Math.floor((Number(date(o).slice(8,10))-1)/7)
      for(const [,currency,price] of cost.matchAll(/(RM|¥)\s*(\d+(?:\.\d+)?)/g)){
        const line=series.get(currency)||Array(period.length===4?12:5).fill(0)
        line[idx]+=Number(price)*d.qty
        series.set(currency,line)
      }
    }
  }
  return {...insights(done),series,scene:[...scenes].sort((a,b)=>b[1]-a[1])[0]?.[0]||'暂无记录',
    medals:[done.length&&'初次掌勺',done.length>=10&&'米其林大厨',done.some(o=>o.items.every(d=>d.time<=15))&&'快手炒菜王',done.some(o=>o.items.some(d=>/甜|蛋糕/.test(d.category+d.name)))&&'甜点魔术师'].filter(Boolean)}
}
export async function poster(state,period){
  const report=periodReport(state,period)
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1920
  const c=canvas.getContext('2d')
  const box=(x,y,w,h,color,r=48)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
  function line(t,x,y,size=40,w=860,bold=false){
    c.fillStyle='#324729';c.font=(bold?'bold ':'')+size+'px sans-serif';c.fillText(t,x,y,w)
  }
  box(0,0,1080,1920,'#fcfdf1',0)
  box(48,48,984,405,'#d7ed8e')
  line('瑶瑶小厨  /  '+period,100,153,46)
  line('一起吃饭的日子',100,257,76,695,true)
  line('大厨完成了 '+report.count+' 单',100,378,57)
  const img=new Image()
  img.src='/kitty.webp'
  try{await img.decode();c.drawImage(img,765,168,230,230)}catch{}
  box(48,485,984,600,'#fff2cd')
  line('最常点的五道菜',100,580,54,850,true)
  report.dishes.forEach((d,i)=>{
    line((i+1)+'    '+d.name,105,674+i*84,42,660)
    line(d.count+' 单',815,674+i*84,40,160)
  })
  if(!report.count)line('等你们的第一顿饭 ♡',105,745)
  line('最常一起吃  ·  '+report.scene,100,1190,47,880,true)
  line('勋章  ·  '+(report.medals.join('  /  ')||'待点亮'),100,1275,36)
  if(report.series.size){
    line('参考成本趋势 · '+(period.length===4?'逐月':'每七天')+'（按当前定价估算）',100,1400,36)
    let y=1440
    for(const [currency,values] of report.series){
      const max=Math.max(1,...values)
      line(currency+values.reduce((a,b)=>a+b,0).toFixed(2),100,y+60,35,250,true)
      values.forEach((v,i)=>{const h=Math.max(3,90*v/max);box(380+590*i/values.length,y+90-h,490/values.length,h,'#8ba947',5)})
      y+=120
    }
  }
  line('Made with love by WTW for CYM ♡',125,1780,44,840,true)
  line('非支付金额，仅供记录',320,1855,34)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('生成失败')
  return new File([blob],'瑶瑶小厨-'+period+'.png',{type:'image/png'})
}
