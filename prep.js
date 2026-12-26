// Combine like units only. Keep an unparseable ingredient as written.
export function shopping(orders){
  const groups=new Map()
  for(const order of orders){
    if(![0,1].includes(order.status))continue
    for(const dish of order.items){
      for(const raw of dish.ingredients.split(/[、，,；;\n]/)){
        const line=raw.trim().replace(/\s+/g,' ')
        if(!line)continue
        const parts=line.match(/^(.+?)\s*(\d+(?:\.\d+)?|半)\s*(公斤|千克|毫升|克|升|斤|个|颗|片|碗|勺|把|只|根|块|杯|枚|匙|条|kg|g|ml|L)$/i)
        const name=parts?parts[1].trim():line
        const unit=parts?parts[3]:''
        const key=JSON.stringify([name,unit])
        const group=groups.get(key)||{name,unit,total:0,orders:new Set()}
        group.total+=(parts?(parts[2]==='半'?0.5:Number(parts[2])):1)*dish.qty
        group.orders.add(order.id)
        groups.set(key,group)
      }
    }
  }
  return [...groups.values()].map(({name,unit,total,orders})=>{
    const qty=Number(total.toFixed(3))
    return {key:JSON.stringify([name,unit,qty]),text:unit?name+' '+qty+' '+unit:name+' × '+qty+' 份',orders:[...orders]}
  })
}
