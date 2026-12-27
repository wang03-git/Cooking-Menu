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
