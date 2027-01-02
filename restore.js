import {recipe} from './public/recipe.js'
import {normalize,events} from './public/quantities.js'
import {safeLink,mediaPath} from './imports.js'

const valid=x=>{if(!x)throw 422}
const text=x=>typeof x==='string'
const name=x=>text(x)&&!!x.trim()
const id=x=>Number.isSafeInteger(x)&&x>0
const qty=x=>Number.isFinite(x)&&x>=0&&x<=1e8
const array=Array.isArray
const ids=a=>array(a)&&a.every(id)
const strings=a=>array(a)&&a.every(text)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function dish(d){
  valid(id(d.id)&&name(d.name)&&name(d.category)&&typeof d.active==='boolean'&&id(d.time)&&d.time<=999)
  valid(d.sauce===undefined||text(d.sauce)&&d.sauce.length<=500)
  valid((d.pic===null||Number.isInteger(d.pic)&&d.pic>=0&&d.pic<=8)&&text(d.ingredients)&&text(d.steps))
  valid((!d.tags||strings(d.tags))&&(!d.coverUrl||mediaPath.test(d.coverUrl))&&(!d.sourceUrl||safeLink(d.sourceUrl)))
  valid((!d.images||strings(d.images)&&d.images.every(u=>mediaPath.test(u)||safeLink(u,true)))&&(!d.videoUrl||safeLink(d.videoUrl,true)))
  valid(['subCategory','desc','heat','difficulty','help','coverUrl','sourceUrl','videoUrl'].every(k=>d[k]==null||text(d[k])))
  valid(d.ingredients.length<=1000&&d.steps.length<=5000&&d.name.length<=30)
  if(d.options)valid(strings(d.options.avoid||[]))
  if(d.deletedAt)valid(!d.active&&id(d.deletedAt))
  if('recipeStatus' in d||d.stepsList||d.ingredientsList)Object.assign(d,recipe(d))
}
function order(o){
  valid(id(o.id)&&name(o.key)&&id(o.date)&&[0,1,2,3,4].includes(o.status)&&array(o.items)&&o.items.length)
  for(const item of o.extra?[...o.items,o.extra]:o.items){dish(item);valid(id(item.qty)&&item.qty<=20)}
  if(o.extra)valid(o.status===1&&text(o.extra.request)&&/^[a-f0-9-]{36}$/.test(o.extra.request))
  valid(o.date<=8640000000000000-28800000&&(!o.scene||text(o.scene)))
  if(o.review)valid(typeof o.review==='object'&&!array(o.review)&&o.status===2&&text(o.review.comment??'')&&text(o.review.rating??'')&&text(o.review.reply??''))
  if(o.servedPhoto)valid(mediaPath.test(o.servedPhoto))
  if(o.inventoryDeductedAt!=null)valid(o.status===2&&id(o.inventoryDeductedAt))
}
function validate(data){
  valid(data&&[undefined,1,2].includes(data.version)&&text(data.exportedAt)&&Number.isFinite(Date.parse(data.exportedAt)))
  const t=data.studio,c=data.catalog
  valid(array(data.menu)&&array(data.orders)&&array(t.prices)&&array(t.notes)&&array(t.stock)&&array(t.weeks))
  for(const a of [data.menu,data.orders,t.prices,t.notes,t.stock,t.weeks]){
    valid(new Set(a.map(x=>x.id)).size===a.length)
    for(const x of a)valid(x.revision===undefined||Number.isSafeInteger(x.revision)&&x.revision>=0)
  }
  data.menu.forEach(dish)
  data.orders.forEach(order)
  valid(new Set(data.orders.map(o=>o.key)).size===data.orders.length)
  for(const row of [...t.weeks,...t.prices,...t.notes,...t.stock])valid(Number.isSafeInteger(row.revision)&&row.revision>=0)
  for(const p of t.prices)valid(name(p.id)&&name(p.name)&&(name(p.unit)||p.unit===''&&p.unitPrice===null)&&qty(p.baseQty)&&p.baseQty>0&&(p.unitPrice===null||qty(p.unitPrice))&&['RM','¥'].includes(p.currency))
  for(const p of t.stock)valid(name(p.name)&&p.id===normalize(p.name)&&name(p.unit)&&qty(p.qty)&&qty(p.min))
  for(const n of t.notes)valid(id(n.id)&&text(n.text)&&n.text.length<=3000)
  for(const w of t.weeks)valid(id(w.id)&&w.id>=18000&&w.id<=60000&&(w.id+3)%7===0&&array(w.meals)&&w.meals.length===21&&w.meals.every(ids))
  valid(t.festival.id===undefined&&events.includes(t.festival.theme)&&ids(t.festival.ids)&&Number.isInteger(t.festival.revision))
  if(c)valid(new Set(c.categories).size===c.categories.length&&strings(c.categories)&&ids(c.ids)&&Number.isInteger(c.revision)&&(!c.tree||array(c.tree)&&c.tree.every(n=>name(n.name)&&strings(n.children))))
  // Prevent embedded private fields or executable markup entering shared records.
  function inspect(v,depth){
    valid(depth<16)
    if(!v||typeof v!=='object')return
    for(const [key,x] of Object.entries(v)){
      valid(!['__proto__','constructor','prototype','journal','unitPrice','notes','stock','prices','studio'].includes(key))
      if(['id','revision','qty','pic','time','durationMin','stepNo','readyAt','scheduled','startedAt','finishedAt','nudgedAt','receivedAt','cookingAt','repliedAt'].includes(key))valid(x==null||Number.isSafeInteger(x))
      inspect(x,depth+1)
    }
  }
  inspect([data.menu,data.orders,c,t.weeks,t.festival],0)
}
// One preview per signed-in session. A restart, change of file or concurrent edit requires another preview.
const previews=new Map()
export async function prepareRestore(role,session,b){
  if(role!=='chef')throw 403
  valid(['merge','replace'].includes(b.mode)&&[undefined,true,false].includes(b.dryRun))
  if(b.dryRun===false)valid(b.confirm===true)
  const payload=new TextEncoder().encode(JSON.stringify([b.mode,b.backup]))
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',payload)).join('-')
  return s=>{
    const prev=previews.get(session)
    previews.delete(session)
    if(b.dryRun===false){
      if(prev?.hash!==hash||prev.version!==s.version||prev.until<Date.now())throw 409
    }
    const result=restore(s,b)
    if(b.dryRun!==false&&!result.invalid){
      for(const [key,item] of previews)if(item.until<Date.now())previews.delete(key)
      previews.set(session,{hash,version:s.version,until:Date.now()+600000})
    }
    return result
  }
}
export function restore(s,b){
  const data=structuredClone(b.backup)
  const counts={added:0,updated:0,skipped:0,invalid:0,removed:0}
  const replace=b.mode==='replace'
  try{validate(data)}catch{return {...counts,invalid:1}}
  const old=s.studio||{},t=data.studio
  function merge(before=[],incoming){
    const map=new Map(before.map(x=>[x.id,x]))
    const result=replace?new Map():new Map(map)
    for(const row of incoming){
      const prev=map.get(row.id)
      if(!prev)counts.added++
      else if(same(prev,row)||(!replace&&(row.revision??0)<=(prev.revision??0))){
        counts.skipped++
        result.set(row.id,structuredClone(prev))
        continue
      }else{
        counts.updated++
        row.revision=Math.max(prev.revision||0,row.revision||0)+1
      }
      result.set(row.id,row)
    }
    if(replace)counts.removed+=before.filter(x=>!result.has(x.id)).length
    return [...result.values()]
  }
  const menu=merge(s.menu,data.menu),orders=merge(s.orders,data.orders)
  const studio={festival:merge(old.festival?[old.festival]:[],[t.festival])[0]}
  for(const k of ['prices','stock','notes','weeks'])studio[k]=merge(old[k],t[k])
  const catalog=merge(s.catalog?[{...structuredClone(s.catalog),id:1}]:[],data.catalog?[{...data.catalog,id:1}]:[])[0]
  if(catalog){
    const live=menu.filter(d=>!d.deletedAt)
    const liveIds=new Set(live.map(d=>d.id))
    catalog.ids=catalog.ids.filter(id=>liveIds.has(id))
    catalog.tree??=[]
    for(const d of live){
      if(!catalog.categories.includes(d.category))catalog.categories.push(d.category)
      if(!d.subCategory)continue
      let node=catalog.tree.find(n=>n.name===d.category)
      if(!node)catalog.tree.push(node={name:d.category,children:[]})
      if(!node.children.includes(d.subCategory))node.children.push(d.subCategory)
    }
  }
  if(new Set(orders.map(o=>o.key)).size!==orders.length)return {...counts,invalid:1}
  if(b.dryRun===false){
    valid(b.confirm===true)
    Object.assign(s,{menu,orders:orders.sort((a,b)=>b.id-a.id),studio,catalog,prepared:[],
      favorites:s.favorites.filter(id=>menu.some(d=>d.id===id&&!d.deletedAt)),version:s.version+1})
  }
  return counts
}
