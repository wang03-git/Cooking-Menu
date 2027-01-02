import {materialNames,normalize,estimate,summarize,events} from './public/quantities.js'
import {recipe,ingredient,cleanPrice} from './public/recipe.js'

const assert=(valid,status=400)=>{if(!valid)throw status}
function str(v,max,optional=false){
  assert(typeof v==='string'&&v.length<=max&&(optional||normalize(v)))
  return v.trim()
}
function number(n){
  assert(Number.isFinite(n)&&n>=0&&n<=1e8)
  return n
}
export function studio(s,seen=new Map()){
  const t=s.studio??={prices:[],notes:[],stock:[],weeks:[],festival:{theme:'日常',ids:[],revision:0}}
  // Keep original IDs for edits and backups. Never transfer a combined price to each component.
  const split=[],aliases=new Map()
  for(const raw of t.prices){
    const parsed=ingredient(raw.name)
    const names=materialNames(parsed.name)
    if(names.length!==1){split.push(...names);continue}
    const p={...raw,name:names[0],unit:cleanPrice(raw.unit)}
    if(!p.revision&&p.unit==='份'&&p.unitPrice==null)p.unit=parsed.unit
    if(!p.unit)p.unitPrice=null
    const id=normalize(p.name),prev=seen.get(id)
    if(!prev||prev.unitPrice==null&&p.unitPrice!=null)seen.set(id,p)
    aliases.set(raw.id,id)
  }
  const add=(name,unit)=>{
    const id=normalize(name),p=seen.get(id)||seen.get(aliases.get(id))
    if(p){
      if(!p.unit&&!p.revision)p.unit=unit
      return
    }
    const row={id,name,unit,baseQty:1,unitPrice:null,currency:'RM',revision:0}
    seen.set(id,row)
    t.prices.push(row)
  }
  for(const name of split)add(name,'')
  for(const d of s.menu){
    if(d.deletedAt)continue
    for(const {name,unit} of recipe(d).ingredientsList){
      const names=materialNames(name)
      for(const n of names)add(n,names.length===1?unit:'')
    }
  }
  return t
}
export function privateData(s,role,path){
  assert(role,401)
  assert(role==='chef',403)
  const rows=new Map(),t=studio(s,rows)
  if(path==='/materials')return [...rows.values()]
  return {version:2,exportedAt:new Date().toISOString(),menu:s.menu,orders:s.orders,catalog:s.catalog,studio:t}
}
export function updateStudio(s,role,path,b){
  assert(role==='chef'||path==='/week',403)
  const rows=new Map(),t=studio(s,rows)
  const replace=(rows,item)=>{
    const index=rows.findIndex(v=>v.id===item.id)
    assert((rows[index]?.revision??0)===b.revision,409)
    rows[index<0?rows.length:index]={...item,revision:b.revision+1,updatedAt:Date.now()}
  }
  const validIds=ids=>{
    assert(Array.isArray(ids)&&ids.length<=100&&new Set(ids).size===ids.length)
    assert(ids.every(id=>s.menu.some(d=>d.id===id&&d.active&&!d.deletedAt)),409)
    return ids
  }
  if(path==='/material'){
    assert([...rows.values()].some(p=>p.id===b.id),409)
    const names=materialNames(str(b.name,1000))
    assert(names.length===1)
    const [name]=names
    assert(![...rows.values()].some(p=>p.id!==b.id&&[p.id,normalize(p.name)].includes(normalize(name))),409)
    assert(['RM','¥'].includes(b.currency)&&number(b.baseQty)>0)
    replace(t.prices,{id:b.id,name,unit:str(cleanPrice(str(b.unit,12,true)),12,b.unitPrice===null),baseQty:b.baseQty,
      unitPrice:b.unitPrice===null?null:number(b.unitPrice),currency:b.currency,note:str(b.note??'',120,true)})
  }else if(path==='/inventory'){
    const name=str(b.name,60)
    replace(t.stock,{id:normalize(name),name,unit:str(b.unit,12),qty:number(b.qty),min:number(b.min)})
  }else if(path==='/journal'){
    assert(s.menu.some(d=>d.id===b.id))
    replace(t.notes,{id:b.id,text:str(b.text,3000,true)})
  }else if(path==='/festival'){
    assert(events.includes(b.theme))
    assert(b.revision===t.festival.revision,409)
    t.festival={theme:b.theme,title:str(b.title,48,true),ids:validIds(b.ids),revision:b.revision+1}
  }else if(path==='/week'){
    assert(Number.isInteger(b.id)&&b.id>=18000&&b.id<=60000&&(b.id+3)%7===0)
    assert(Array.isArray(b.meals)&&b.meals.length===21)
    replace(t.weeks,{id:b.id,meals:b.meals.map(validIds)})
  }else throw 404
  s.version++
}
export function present(s,role){
  const prices=new Map(),t=studio(s,prices)
  const rows=[...prices.values()]
  for(const p of rows)if(!prices.has(p.id))prices.set(p.id,p)
  const stock=new Map(t.stock.map(i=>[i.id,i]))
  for(const d of s.menu){
    const {cost,missing,low}=estimate(d,prices,stock)
    Object.assign(d,{cost,pending:missing.length,low})
    if(role==='chef')d.unpriced=missing
  }
  s.counts={incompleteDishes:s.menu.filter(d=>(d.recipeStatus||recipe(d).recipeStatus)!=='complete').length}
  if(role==='chef')Object.assign(s.counts,{materials:rows.length,pendingMaterials:rows.filter(p=>p.unitPrice==null).length,lowStock:t.stock.filter(p=>p.qty<=p.min).length})
  const dishes=new Map(s.menu.filter(d=>d.active).map(d=>[d.id,d]))
  s.weeks=t.weeks.map(w=>{
    const meals=w.meals.map(ids=>ids.filter(id=>dishes.has(id)))
    const shopping=summarize(meals.flat().map(id=>dishes.get(id)))
    return {...w,meals,shopping,removed:w.meals.flat().length-meals.flat().length}
  })
  s.festival=t.festival
  if(role==='chef'){s.stock=t.stock;s.journal=t.notes}
  delete s.studio
}
