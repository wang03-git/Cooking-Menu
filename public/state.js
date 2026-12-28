export function weekKey(day){
  const thu=day-(day+3)%7+3
  const y=new Date(thu*86400000).getUTCFullYear()
  return y+'-'+String(1+Math.floor((thu-Date.UTC(y,0,1)/86400000)/7)).padStart(2,'0')
}
export function nearest(days,today){
  const y=new Date(today*86400000).getUTCFullYear()
  const hits=[]
  for(const m of days||[]){
    for(const year of m.repeat==='once'?[m.year]:[y,y+1]){
      const date=new Date(Date.UTC(year,m.month-1,m.day))
      const left=date.getTime()/86400000-today
      if(date.getUTCMonth()===m.month-1&&left>=0&&left<=3)hits.push({...m,left})
    }
  }
  return hits.sort((a,b)=>a.left-b.left)[0]
}
export function route(params,chef){
  const tab=params.get('tab'),action=params.get('action')
  if(chef&&tab==='favorites')return {page:'menu'}
  if(!chef&&['materials','inventory','prep','stats'].includes(tab))return {page:'menu',denied:true}
  const pages=new Map([['favorites','likes'],['menu','menu'],['orders','orders'],['calendar','calendar'],['manage',chef?'menu':'manage'],['prep','prep'],['stats','insights']])
  const pop=new Map([['week','week'],['wish','wishes'],['materials','materials'],['inventory','inventory']])
  return {page:pages.get(tab)||(chef?'orders':'menu'),open:pop.get(tab)||(action==='random'?'spin':action==='clear-fridge'?'fridge':null)}
}
