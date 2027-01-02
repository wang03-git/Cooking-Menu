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

export function charts(s,esc){
  const done=s.orders.filter(o=>o.status===2),top=insights(done).dishes
  const {materials,pendingMaterials,lowStock,incompleteDishes}=s.counts
  const prepared=s.shopping.filter(i=>i.ready).length
  const metrics=[['累计出餐',done.length],['在售 / 总数',s.menu.filter(d=>d.active&&!d.soldOut).length+' / '+s.menu.length],
    ['待备料',s.shopping.length-prepared],['低库存（含缺货）',lowStock],['缺货',s.stock.filter(i=>!i.qty).length],
    ['已定价',materials?Math.round(100*(materials-pendingMaterials)/materials)+'%':'暂无物料']]
  const colors=['#749548','#e6ad38','#cc7652','#759d91','#9583ae','#a8b758']
  const groups=new Map()
  for(const d of s.menu)groups.set(d.category,(groups.get(d.category)||0)+1)
  let offset=0
  const arcs=[...groups].map(([,count],i)=>{
    const size=count/s.menu.length*100
    const circle=`<circle cx="60" cy="60" r="46" pathLength="100" stroke="${colors[i%colors.length]}" stroke-dasharray="${size} 100" stroke-dashoffset="${-offset}"/>`
    offset+=size
    return circle
  })
  const days=Array(7).fill(0)
  for(const o of done){
    const day=6+Math.floor((o.date+28800000)/86400000)-s.day
    if(day>=0&&day<7)days[day]++
  }
  const ratings=new Map()
  for(const o of done)if(o.review?.rating)ratings.set(o.review.rating,(ratings.get(o.review.rating)||0)+1)
  const max=Math.max(1,...days)
  const points=days.map((n,i)=>[18+i*44,91-62*n/max])
  const meter=(title,n,total)=>`<p>${title} · ${total?n+' / '+total:'暂无数据'}</p><progress max="${total||1}" value="${n}"></progress>`
  return `<div class="analytics">
    <div class="numbers">${metrics.map(([label,n])=>'<div>'+label+'<strong>'+n+'</strong></div>').join('')}</div>
    <h3>菜单分类</h3>${groups.size?`<div class="mix"><svg viewBox="0 0 120 120" fill="none" stroke-width="20" aria-hidden="true">${arcs.join('')}</svg><div>${[...groups].map(([k,n],i)=>`<small><svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="${colors[i%colors.length]}"/></svg> ${esc(k)} · ${n} 道</small>`).join('')}</div></div>`:'还没有菜品'}
    <h3>常点菜品 · 单数</h3>${top.length?`<div class="bars">${top.map(d=>`<div><b>${d.count}</b><svg viewBox="0 0 32 90" aria-hidden="true"><rect y="${90-90*d.count/top[0].count}" width="32" height="${90*d.count/top[0].count}" rx="4" fill="#99bb57"/></svg><small>${esc(d.name)}</small></div>`).join('')}</div>`:'还没有完成的订单'}
    <h3>近七天完成订单 · 按下单日</h3>
    <svg viewBox="0 0 300 120" role="img" aria-label="近七天完成订单 ${days.join('、')}"><polyline points="${points.join(' ')}" fill="none" stroke="#749548" stroke-width="3"/>
    ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="#e6ad38"/><g font-size="11" text-anchor="middle" fill="#324729"><text x="${x}" y="${y-10}">${days[i]}</text><text x="${x}" y="115">${new Date((s.day+i-6)*86400000).toISOString().slice(5,10)}</text></g>`).join('')}</svg>
    ${meter('备料已齐',prepared,s.shopping.length)}${meter('菜谱完整',s.menu.length-incompleteDishes,s.menu.length)}
    ${[...ratings].map(([rating,n])=>meter(esc(rating),n,done.length)).join('')}
    ${s.stock.length?'':'<p>尚未登记库存</p>'}
  </div>`
}
