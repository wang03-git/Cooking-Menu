export const modes=['营业中','备菜中','休息打烊']
export const scenes=['日常用餐','早餐','午餐','晚餐','夜宵','约会','纪念日']
export const spice=['按原味','不辣','微辣','中辣','特辣']
export const portions=['标准','小份','加量']
export const avoid=['不要葱','不要姜','不要蒜','不要香菜','少油','少盐']
export const coupons=['今晚免洗碗券','爱的贴贴券','大厨夸夸券']
export const ratings=['😋 超好吃','👌 咸淡刚好','🌶️ 下次少辣','🥰 太棒啦']
export const wishStates=['已收到','安排中','暂缺食材','无法制作']
export const heat=['不辣','微辣','中辣','特辣']
export const due=o=>o.readyAt||o.startedAt+Math.max(...o.items.map(d=>d.time))*60000

export function remembered(state,d){
  if(state.role!=='guest')return
  const order=state.orders.find(o=>['completed','reviewed'].includes(o.phase)&&o.items.some(i=>i.id===d.id))
  if(!order)return
  const item=order.items.find(i=>i.id===d.id)
  const last=item.custom||item.options||{}
  const avoid=[...new Set([...state.profile.avoid,...(last.avoid||[])])]
  const mild=heat.indexOf(d.heat)>1&&[order.review?.tag,order.review?.rating,order.review?.comment].some(v=>v?.includes('下次少辣'))
  return {...last,avoid,...(mild?{spice:'微辣',autoMild:true}:{})}
}
