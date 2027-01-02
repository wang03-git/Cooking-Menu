import {ingredient} from './public/recipe.js'
import {amount} from './public/quantities.js'
// Combine like units only. Keep an unparseable ingredient as written.
export function shopping(orders){
  const groups=new Map()
  for(const order of orders){
    if(![0,1].includes(order.status))continue
    for(const dish of order.items){
      for(const raw of dish.ingredients.split(/[、，,；;\n]/)){
        const line=raw.trim().replace(/\s+/g,' ')
        if(!line)continue
        const parsed=ingredient(line),n=amount(parsed.amount)
        const name=n===null?line:parsed.name
        const unit=n===null?'':parsed.unit
        const key=JSON.stringify([name,unit])
        const group=groups.get(key)||{name,unit,total:0,orders:new Set()}
        group.total+=(n??1)*dish.qty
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
