import {maxPhotos} from './public/import-limits.js'
import {recipe} from './public/recipe.js'
import {safeLink,mediaPath} from './imports.js'
import {normalizeMediaUrl} from './xhs.js'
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
// Kuala Lumpur and China both use UTC+8, without seasonal clock changes.
export const kitchenDay=(now=Date.now())=>Math.floor((now+8*3600000)/86400000)
function catalog(s){
  return s.catalog??={categories:[...new Set(s.menu.filter(d=>!d.deletedAt).map(d=>d.category))],ids:[],revision:0}
}
function categoryName(value){
  const name=field(value,10)
  check(name!=='全部')
  return name
}
function updateCatalog(s,b,role){
  const c=catalog(s)
  check(c.revision===b.revision,409)
  const live=s.menu.filter(d=>!d.deletedAt)
  const names=b.categories.map(v=>categoryName(v.name))
  check(new Set(names).size===names.length)
  const changes=new Map()
  for(const [i,{from}] of b.categories.entries()){
    if(from==null)continue
    check(c.categories.includes(from)&&!changes.has(from))
    changes.set(from,names[i])
  }
  check(live.every(d=>changes.has(d.category)),412)
  check(Array.isArray(b.ids)&&b.ids.length===live.length&&new Set(b.ids).size===live.length&&live.every(d=>b.ids.includes(d.id)),409)
  for(const d of live){
    const category=changes.get(d.category)
    if(category!==d.category)Object.assign(d,{category,updatedByRole:role,revision:(d.revision??0)+1})
  }
  s.catalog={categories:names,ids:b.ids,revision:c.revision+1}
}
function profile(b,revision){
  const avatar=field(b.avatar??'',64,true)
  check(!avatar||mediaPath.test(avatar))
  return {nickname:field(b.nickname,16),avatar,avoid:options({avoid:b.avoid}).avoid,
    allergies:field(b.allergies??'',100,true),diet:field(b.diet??'',100,true),revision:revision+1}
}
export function change(s,role,path,b){
  check(role==='guest'||role==='chef',403)
  const find=id=>s.menu.find(d=>d.id===id&&!d.deletedAt)
  if(path==='/profile'){
    s.profiles??={}
    const rev=s.profiles[role]?.revision??0
    check(b.revision===rev,409)
    s.profiles[role]=profile(b,rev)
    s.version++
    return
  }
  if(path==='/catalog'){
    check(Array.isArray(b.categories))
    updateCatalog(s,b,role)
    s.version++
    return
  }
  if(path==='/dish/stock'){
    const dish=find(b.id)
    check(dish?.active&&(dish.revision??0)===b.revision,409)
    check(typeof b.soldOut==='boolean')
    dish.soldDay=b.soldOut?kitchenDay():null
    dish.updatedByRole=role
    dish.revision=b.revision+1
    s.version++
    return {ok:true,id:dish.id}
  }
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
    const old=find(b.id),c=catalog(s)
    if(b.id!=null||path==='/dish/delete')check(old&&(old.revision??0)===b.revision,409)
    const revision=(old?.revision??0)+1
    if(path==='/dish/delete'){
      Object.assign(old,{revision,deletedAt:Date.now(),deletedByRole:role,updatedByRole:role,active:false})
      c.ids=c.ids.filter(id=>id!==old.id);c.revision++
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
    check(b.images==null||(Array.isArray(b.images)&&b.images.length<=maxPhotos))
    const images=(b.images??[]).map(u=>{
      const s=normalizeMediaUrl(field(u,2048,true))
      if(!s)return ''
      check(mediaPath.test(s)||safeLink(s,true))
      return s
    }).filter(Boolean)
    const videoUrl=b.videoUrl?normalizeMediaUrl(field(b.videoUrl,2048,true)):''
    check(!videoUrl||safeLink(videoUrl,true))
    const tags=b.tags??old?.tags??[]
    check(Array.isArray(tags)&&tags.length<=8)
    const dish={tags:[...new Set(tags.map(t=>field(t,12)))],id:old?.id??s.menu.length+1,revision,name:field(b.name,30),category:categoryName(b.category),
      desc:field(b.desc??'',80,true),time:b.time,pic:b.pic,ingredients,steps,active:b.active,
      ...info,coverUrl,images,videoUrl,sourceType:choice(b.sourceType,['manual','image','xiaohongshu']),sourceUrl,
      createdByRole:old?.createdByRole??(old?'chef':role),updatedByRole:role}
    if(!c.categories.includes(dish.category))c.categories.push(dish.category)
    if(!old&&c.ids.length)c.ids.unshift(dish.id)
    if(!old||old.category!==dish.category)c.revision++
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
    const guest=s.profiles?.guest
    if(b.profileRevision!==undefined)check(b.profileRevision===(guest?.revision??0),409)
    const scheduled=b.scheduled??null
    check(scheduled===null||(Number.isSafeInteger(scheduled)&&scheduled>Date.now()&&scheduled<=8640000000000000),422)
    const scene=choice(b.scene,scenes)
    check(new Set(b.items.map(i=>i.id)).size===b.items.length)
    const items=b.items.map(({id,qty,options:custom})=>{
      const dish=find(id)
      check(dish?.active && Number.isInteger(qty)&&qty>=1&&qty<=20)
      check(dish.soldDay!==kitchenDay(),410)
      const selected=options(custom)
      if(custom?.avoid===undefined&&guest)selected.avoid=[...guest.avoid]
      return {...dish,...recipe(dish),qty,options:selected}
    })
    s.orders.unshift({guest:guest&&{nickname:guest.nickname,diet:guest.diet,allergies:guest.allergies},id:s.orders.length+1,key,items,scheduled,scene,note:field(b.note,200,true),date:Date.now(),status:0})
  }else if(path==='/phase'){
    const order=s.orders.find(o=>o.id===b.id)
    check(order,409)
    if(b.phase==='received'){
      check(role==='guest',403)
      check(order.status===2&&!order.receivedAt,409)
      order.receivedAt=Date.now()
    }else{
      check(role==='chef',403)
      check(b.phase==='cooking'&&order.status===1&&order.preparing,409)
      order.preparing=false
      order.cookingAt=Date.now()
    }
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
      if(b.status===1){
        if(b.eta!=null)check(Number.isInteger(b.eta)&&b.eta>=1&&b.eta<=999)
        order.startedAt=Date.now()
        order.preparing=b.preparing===true
        if(!order.preparing)order.cookingAt=order.startedAt
        if(b.eta!=null)order.readyAt=order.startedAt+b.eta*60000
      }else{
        check(!order.preparing,409)
        order.finishedAt=Date.now()
      }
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
  const c=catalog(s)
  const ranks=new Map(c.ids.map((id,i)=>[id,i]))
  if(ranks.size)s.menu.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity))
  s.day=kitchenDay()
  for(const d of s.menu){
    d.revision??=0
    d.soldOut=d.soldDay===s.day
  }
  s.profile=s.profiles?.[role]??{nickname:role==='chef'?'大厨':'宝贝',avatar:'',avoid:[],diet:'',allergies:'',revision:0}
  delete s.profiles
  if(role==='guest'&&!manage)s.catalog={categories:c.categories.filter(name=>s.menu.some(d=>d.active&&d.category===name))}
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
