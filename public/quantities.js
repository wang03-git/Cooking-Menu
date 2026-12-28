import {recipe} from './recipe.js'

export const difficulty=['快手','进阶','大工程']
export const events=['日常','生日','周年纪念','节日']
export const normalize=name=>name.replace(/\s/g,'').toLowerCase()
export function amount(value){
  const s=String(value)
  if(s==='半')return .5
  if(s==='两')return 2
  const i='零一二三四五六七八九十'.indexOf(s)
  if(s.length===1&&i>0)return i
  if(/^\d+\/[1-9]\d*$/.test(s)){
    const [n,d]=s.split('/')
    return n/d
  }
  return /^\d+(\.\d+)?$/.test(s)&&Number.isFinite(+s)?+s:null
}
export function scaled(list,factor){
  return list.map(({name,amount:v,unit})=>{
    const part=x=>amount(x)==null?x:+(amount(x)*factor).toFixed(4)
    return name+' '+v.split(/([-~到])/).map(part).join('')+unit
  }).join('\n')
}
export function metric(unit){
  const u=unit.toLowerCase()
  if(['公斤','千克','kg','斤','克','g'].includes(u))return ['g',u==='斤'?500:['克','g'].includes(u)?1:1000]
  if(['升','l','毫升','ml'].includes(u))return ['ml',['升','l'].includes(u)?1000:1]
  return [u,1]
}
export function summarize(dishes){
  const rows=new Map()
  for(const dish of dishes){
    for(const i of recipe(dish).ingredientsList){
      const [unit,f]=metric(i.unit),n=amount(i.amount)
      const key=JSON.stringify([normalize(i.name),unit,n===null?i.amount:null])
      const row=rows.get(key)||{name:i.name,unit,total:0,raw:i.amount,unknown:n===null}
      row.total+=(n===null?1:n*f)*(dish.qty||1)
      rows.set(key,row)
    }
  }
  return [...rows.values()]
}
export function estimate(d,materials,inventory){
  const totals=new Map(),missing=[],low=[]
  for(const i of summarize([d])){
    const key=normalize(i.name)
    const stock=inventory.get(key)
    if(stock){
      const [u,f]=metric(stock.unit)
      if(stock.qty<=stock.min||(!i.unknown&&i.unit===u&&stock.qty*f<i.total))low.push(i.name)
    }
    const p=materials.get(key)
    const [unit,f]=metric(p?.unit||'')
    if(p?.unitPrice==null||i.unknown||!unit||unit!==i.unit){missing.push(i.name);continue}
    totals.set(p.currency,(totals.get(p.currency)||0)+i.total*p.unitPrice/(p.baseQty*f))
  }
  return {cost:[...totals].map(([symbol,n])=>symbol+n.toFixed(2)).join(' + '),missing,low}
}
export const presets={
  "主食": [
    "米饭/盖饭",
    "面食/粉类",
    "意面/西式主食",
    "粥品/饭团"
  ],
  "家常菜": [
    "肉禽硬菜",
    "海鲜/水产",
    "素菜/时蔬",
    "蛋豆小炒",
    "下饭炖菜"
  ],
  "汤羹": [
    "清淡例汤",
    "滋补炖汤",
    "浓汤/西式汤",
    "暖胃热汤"
  ],
  "小吃/炸物": [
    "空气炸锅/烤物",
    "煎烙/饼类",
    "凉拌/佐餐小菜",
    "夜宵解馋"
  ],
  "早餐/轻食": [
    "三明治/吐司",
    "蛋奶早餐",
    "沙拉/轻食碗",
    "低脂能量餐"
  ],
  "甜品": [
    "蛋糕/烘焙",
    "糖水/布丁",
    "冰品/慕斯",
    "水果切盘"
  ],
  "饮品": [
    "果汁/水果茶",
    "奶茶/奶昔",
    "咖啡/特调",
    "热饮/花茶"
  ],
  "火锅/煮物": [
    "鸳鸯/清汤火锅",
    "寿喜烧/关东煮",
    "砂锅/煲类",
    "麻辣烫/冒菜"
  ],
  "双人套餐/限定": [
    "工作日快手餐",
    "周末仪式感",
    "约会/纪念日限定"
  ]
}

export function deductionRows(order,stock){
  return summarize(order.items).map(i=>{
    const item=stock.find(v=>v.id===normalize(i.name))
    const [unit,f]=metric(item?.unit||'')
    const reason=!item?'库存未登记':i.unknown?'用量不明':unit!==i.unit?'单位不兼容':''
    return {name:i.name,unit:item?.unit,amount:reason?0:Number((i.total/f).toFixed(8)),reason}
  })
}
