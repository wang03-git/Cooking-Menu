import {recipe} from './public/recipe.js'
import {safeLink,mediaPath} from './imports.js'
import {modes,scenes,spice,portions,avoid} from './public/options.js'
import {shopping} from './prep.js'

function choice(value,list){
  if(value===undefined)return list[0]
  check(list.includes(value))
  return value
}

function options(o={}){
  check(o && typeof o==='object' && !Array.isArray(o))
  const exclusions=o.avoid??[]
  check(Array.isArray(exclusions)&&exclusions.every(v=>avoid.includes(v)))
  return {spice:choice(o.spice,spice),portion:choice(o.portion,portions),
    extra:field(o.extra??'',60,true),avoid:[...new Set(exclusions)],note:field(o.note??'',80,true)}
}

export function check(ok,status=400){if(!ok)throw status}
function field(v,max=100,optional=false){
  check(typeof v==='string' && v.length<=max && (optional||v.trim()))
  return v.trim()
}
export function change(s,role,path,b){
  check(role==='guest'||role==='chef',403)
  const find=id=>s.menu.find(d=>d.id===id&&!d.deletedAt)
  if(path==='/dish/batch'){
    check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=12)
    return b.items.map(item=>{
      try{return change(s,role,'/dish',item)}
      catch(status){
        if(typeof status!=='number')throw status
        return {ok:false,status}
      }
    })
  }
  if(path==='/dish'||path==='/dish/delete'){
    check(b&&typeof b==='object')
    const old=find(b.id)
    if(b.id!=null||path==='/dish/delete')check(old&&(old.revision??0)===b.revision,409)
    const revision=(old?.revision??0)+1
    if(path==='/dish/delete'){
      Object.assign(old,{revision,deletedAt:Date.now(),deletedByRole:role,updatedByRole:role,active:false})
      s.favorites=s.favorites.filter(id=>id!==old.id)
      s.version++
      return {ok:true,id:old.id}
    }
    check(Number.isInteger(b.time)&&b.time>0&&b.time<=999&&Number.isInteger(b.pic)&&b.pic>=0&&b.pic<=8)
    const ingredients=field(b.ingredients??'',1000,true),steps=field(b.steps??'',5000,true)
    const info=recipe({ingredients,steps})
    check(typeof b.active==='boolean')
    check(!b.active||info.recipeStatus==='complete',422)
    const coverUrl=field(b.coverUrl??'',64,true),sourceUrl=field(b.sourceUrl??'',2048,true)
    check(!coverUrl||mediaPath.test(coverUrl))
    check(!sourceUrl||safeLink(sourceUrl))
    const dish={id:old?.id??s.menu.length+1,revision,name:field(b.name,30),category:field(b.category,10),
      desc:field(b.desc??'',80,true),time:b.time,pic:b.pic,ingredients,steps,active:b.active,
      ...info,coverUrl,sourceType:choice(b.sourceType,['manual','image','xiaohongshu']),sourceUrl,
      createdByRole:old?.createdByRole??(old?'chef':role),updatedByRole:role}
    if(old)Object.assign(old,dish)
    else s.menu.unshift(dish)
    s.version++
    return {ok:true,id:dish.id,recipeStatus:info.recipeStatus}
  }
  if(path==='/order'){
    check(role==='guest',403)
    check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100)
    const key=field(b.key)
    if(s.orders.some(o=>o.key===key))return
    check(s.kitchen?.mode!==modes[2],423)
    const scheduled=b.scheduled??null
    check(scheduled===null||(Number.isSafeInteger(scheduled)&&scheduled>Date.now()&&scheduled<=8640000000000000),422)
    const scene=choice(b.scene,scenes)
    check(new Set(b.items.map(i=>i.id)).size===b.items.length)
    const items=b.items.map(({id,qty,options:custom})=>{
      const dish=find(id)
      check(dish?.active && Number.isInteger(qty)&&qty>=1&&qty<=20)
      return {...dish,...recipe(dish),qty,options:options(custom)}
    })
    s.orders.unshift({id:s.orders.length+1,key,items,scheduled,scene,note:field(b.note,200,true),date:Date.now(),status:0})
  }else if(path==='/favorite'){
    check(role==='guest',403)
    check(find(b.id)?.active)
    s.favorites=s.favorites.includes(b.id)?s.favorites.filter(id=>id!==b.id):[...s.favorites,b.id]
  }else{
    check(role==='chef',403)
    if(path==='/kitchen'){
      check(b.revision===(s.kitchen?.revision??0),409)
      s.kitchen={mode:choice(b.mode,modes),announcement:field(b.announcement,120,true),revision:b.revision+1}
    }else if(path==='/prep'){
      check(typeof b.ready==='boolean')
      check(shopping(s.orders).some(i=>i.key===b.key),409)
      const prepared=new Set(s.prepared)
      if(b.ready)prepared.add(b.key)
      else prepared.delete(b.key)
      s.prepared=[...prepared]
    }else if(path==='/status'){
      const order=s.orders.find(o=>o.id===b.id)
      check(order && order.status<2 && b.status===order.status+1,409)
      order.status++
    }else throw 404
  }
  if(path==='/order'||path==='/status'){
    const keys=new Set(shopping(s.orders).map(i=>i.key))
    s.prepared=(s.prepared||[]).filter(k=>keys.has(k))
  }
  s.version++
}

export function visible(s,role,manage=false){
  s.menu=s.menu.filter(d=>!d.deletedAt)
  for(const d of s.menu)d.revision??=0
  if(role==='chef'||manage){
    for(const d of s.menu)if(!d.recipeStatus)Object.assign(d,recipe(d))
  }
  s.kitchen??={mode:modes[0],announcement:'',revision:0}
  if(role==='chef'){
    s.shopping=shopping(s.orders).map(i=>({...i,ready:s.prepared?.includes(i.key)??false}))
  }
  delete s.prepared
  if(role==='guest'){
    if(!manage)s.menu=s.menu.filter(d=>d.active)
    for(const d of [...(manage?[]:s.menu),...s.orders.flatMap(o=>o.items)]){
      delete d.ingredients
      delete d.steps
      delete d.ingredientsList
      delete d.stepsList
      delete d.missing
      delete d.sourceUrl
    }
  }
  return s
}
