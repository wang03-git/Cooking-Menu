// Each dish keeps its own deadline. Untimed preparation starts with the dish.
export function timeline(orders,now=Date.now()){
  const dishes=orders.flatMap(o=>o.items.map(d=>({o,d})))
  const target=now+Math.max(0,...dishes.map(({d})=>d.time))*60000
  const rows=[]
  for(const {o,d} of dishes){
    const end=o.readyAt||o.scheduled||target
    const steps=d.stepsList?.length?d.stepsList:[{text:'现在开始做 '+d.name}]
    let remaining=0
    const plan=steps.map(step=>{
      const duration=step.durationMin||0
      const stage=!duration||/切|洗|腌|泡|焯/.test(step.text)?1:duration>=15?2:3
      return {...step,duration,stage}
    }).sort((a,b)=>a.stage-b.stage)
    for(const step of plan.reverse()){
      remaining+=step.duration
      const minutes=step.stage===1?Math.max(d.time,remaining):remaining
      rows.push({...step,name:d.name,id:o.id,minutes,end,start:end-minutes*60000})
    }
  }
  return rows.sort((a,b)=>a.start-b.start||a.stage-b.stage||(a.stepNo||0)-(b.stepNo||0))
}
