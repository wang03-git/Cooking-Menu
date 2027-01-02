import {milestones,cooperate} from './cooperation.js'
import {studio,updateStudio,present} from './studio.js'
import {difficulty,presets} from './public/quantities.js'
import {pinyin} from 'pinyin-pro'
import {coupons,ratings,wishStates,heat,due} from './public/options.js'
import {maxPhotos} from './public/import-limits.js'
import {recipe} from './public/recipe.js'
import {safeLink,mediaPath} from './imports.js'
import {normalizeMediaUrl} from './xhs.js'
import {modes,scenes,spice,portions,avoid} from './public/options.js'
import {shopping} from './prep.js'

const nextId=rows=>rows.reduce((n,r)=>Math.max(n,r.id),0)+1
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
  if(!s.catalog){
    const live=s.menu.filter(d=>!d.deletedAt)
    const tree=live.length?Object.entries(presets).map(([name,children])=>({name,children:[...children]})):[]
    s.catalog={categories:tree.map(t=>t.name),tree,ids:[],revision:0}
    for(const d of live)register(s.catalog,d)
  }
  return s.catalog
}
function categoryName(value){
  const name=field(value,10)
  check(name!=='全部')
  return name
}
export function dictionary(s){
  const c=catalog(s)
  return c.categories.map(name=>({name,children:c.tree?.find(v=>v.name===name)?.children||[]}))
}
function register(c,d){
  if(!c.categories.includes(d.category))c.categories.push(d.category)
  if(!d.subCategory)return
  c.tree??=[]
  let node=c.tree.find(n=>n.name===d.category)
  if(!node)c.tree.push(node={name:d.category,children:[]})
  if(!node.children.includes(d.subCategory))node.children.push(d.subCategory)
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
  if(b.ids===undefined)b={...b,ids:live.map(d=>d.id)}
  check(Array.isArray(b.ids)&&b.ids.length===live.length&&new Set(b.ids).size===live.length&&live.every(d=>b.ids.includes(d.id)),409)
  const before=dictionary(s),renames=new Map()
  const tree=b.categories.map(({from,children},index)=>{
    const prev=before.find(row=>row.name===from)?.children||[]
    children??=prev.map(name=>({from:name,name}))
    check(Array.isArray(children)&&children.length<=100)
    const map=new Map()
    const next=children.map(item=>{
      const name=field(item.name,12)
      check(name!=='全部')
      if(item.from!=null){
        check(prev.includes(item.from)&&!map.has(item.from))
        map.set(item.from,name)
      }
      return name
    })
    check(new Set(next).size===next.length)
    renames.set(from,map)
    return {name:names[index],children:next}
  })
  check(live.every(d=>!d.subCategory||renames.get(d.category).has(d.subCategory)),412)
  // Validate the whole selection before moving any dish. Legacy recipes may lack amounts.
  const moves=new Map()
  check(Array.isArray(b.moves??[]))
  for(const move of b.moves??[]){
    const dish=live.find(d=>d.id===move.id)
    check(dish&&(dish.revision??0)===move.revision,409)
    const target=tree.find(node=>node.name===move.category)
    check(!moves.has(move.id)&&target&&(move.subCategory===''||target.children.includes(move.subCategory)))
    moves.set(move.id,move)
  }
  for(const d of live){
    const move=moves.get(d.id)
    const category=move?move.category:changes.get(d.category)
    const subCategory=move?move.subCategory:(d.subCategory?renames.get(d.category).get(d.subCategory):'')
    if(category!==d.category||subCategory!==(d.subCategory||''))Object.assign(d,{category,subCategory,updatedByRole:role,revision:(d.revision??0)+1})
  }
  s.catalog={categories:names,tree,ids:b.ids,revision:c.revision+1}
}
function profile(b,revision){
  const avatar=field(b.avatar??'',64,true)
  check(!avatar||mediaPath.test(avatar))
  return {nickname:field(b.nickname,16),avatar,avoid:options({avoid:b.avoid}).avoid,
    allergies:field(b.allergies??'',100,true),diet:field(b.diet??'',100,true),revision:revision+1}
}
function photo(url){
  const value=field(url??'',64,true)
  check(!value||mediaPath.test(value))
  return value
}
// Keep status 2 for cooking statistics. Older reviews can predate receipt tracking.
function orderPhase(o){
  if(o.status===1)return o.preparing?'preparing':'cooking'
  if(o.status===2)return o.review?'reviewed':o.receivedAt!=null?'completed':'ready'
  return ({0:'pending',3:'cancelled',4:'rejected'})[o.status]
}
function orderAction(s,role,b){
  const o=s.orders.find(row=>row.id===b.id)
  check(o,409)
  const now=Date.now()
  const guest=['cancel','extra','nudge','review'].includes(b.action)
  check(role===(guest?'guest':'chef'),403)
  switch(b.action){
    case 'cancel':case 'reject':
      check(o.status===0,409)
      if(!guest)o.reason=field(b.reason,100)
      o.status=guest?3:4
      break
    case 'nudge':
      check(o.status===1&&now>=due(o),409)
      check(!o.nudgedAt||now-o.nudgedAt>=300000,429)
      o.nudgedAt=now
      break
    case 'extra':{
      check(o.status===1&&!o.extra,409)
      check(s.kitchen?.mode!==modes[2],423)
      const d=s.menu.find(d=>d.id===b.dishId&&!d.deletedAt&&d.active)
      check(d&&d.soldDay!==kitchenDay(),410)
      check(Number.isInteger(b.qty)&&b.qty>0&&b.qty<=20)
      o.extra={...d,...recipe(d),qty:b.qty,options:options({avoid:s.profiles?.guest?.avoid,note:b.note}),request:crypto.randomUUID()}
      break
    }
    case 'merge':case 'split':case 'decline':{
      check(o.status===1&&o.extra&&b.request===o.extra.request,409)
      if(b.action==='merge'){
        check(o.items.length<100)
        o.items.push(o.extra)
      }
      if(b.action==='split'){
        s.orders.unshift({id:nextId(s.orders),key:'extra-'+o.extra.request,guest:o.guest,items:[o.extra],
          note:'来自订单 #'+o.id,scene:o.scene,date:now,status:0})
      }
      o.extraResult={merge:'已合并加菜',split:'已另立订单 #'+s.orders[0].id,decline:'本次无法加菜'}[b.action]
      delete o.extra
      break
    }
    case 'review':{
      check(orderPhase(o)==='completed',409)
      const comment=field(b.comment??'',100,true)
      check((b.rating||comment)&&(!b.rating||ratings.includes(b.rating)))
      o.review={rating:b.rating||'',comment}
      break
    }
    default:throw 400
  }
}
function listFor(s){
  return [...shopping(s.orders),...(s.purchases||[]).map(name=>({key:'buy:'+name,text:name,orders:[]}))]
}
export function change(s,role,path,b){
  check(role==='guest'||role==='chef',403)
  if(['/vote','/inventory/deduct','/review/reply'].includes(path))return cooperate(s,role,path,b)
  if(['/material','/inventory','/journal','/festival','/week'].includes(path))return updateStudio(s,role,path,b)
  const find=id=>s.menu.find(d=>d.id===id&&!d.deletedAt)
  if(path==='/dish/restore'){
    const d=s.menu.find(row=>row.id===b.id)
    check(d?.deletedAt&&d.revision===b.revision,409)
    const c=catalog(s)
    register(c,d)
    if(c.ids.length)c.ids.push(d.id)
    c.revision++
    delete d.deletedAt
    delete d.deletedByRole
    Object.assign(d,{active:false,soldDay:null,updatedByRole:role,revision:d.revision+1})
    s.version++
    return {ok:true,id:d.id}
  }
  if(path==='/dish/wish'){
    check(role==='chef',403)
    const w=s.wishes?.find(w=>w.id===b.id)
    check(w&&w.revision===b.revision&&w.status==='安排中'&&!w.dishId,409)
    const result=change(s,role,'/dish',{name:w.name,category:'心愿菜',time:20,pic:0,coverUrl:w.image,active:false,desc:w.reason.slice(0,80)})
    w.dishId=result.id
    w.revision++
    return result
  }
  if(path==='/wish'){
    s.wishes??=[]
    if(role==='guest'){
      check(!b.id&&s.wishes.length<500)
      s.wishes.unshift({id:s.wishes.length+1,name:field(b.name,30),reason:field(b.reason??'',100,true),
        image:photo(b.image),status:wishStates[0],revision:0})
    }else{
      const w=s.wishes.find(w=>w.id===b.id)
      check(w&&b.revision===w.revision,409)
      check(wishStates.slice(1).includes(b.status))
      Object.assign(w,{status:b.status,reply:field(b.reply??'',100,true),revision:w.revision+1})
    }
    s.version++
    return
  }
  if(path==='/buy'){
    check(Array.isArray(b.names)&&b.names.length<=20)
    const names=b.names.map(n=>field(n,60))
    const set=new Set(s.purchases)
    for(const n of names)b.remove&&role==='chef'?set.delete(n):set.add(n)
    check(set.size<=200)
    s.purchases=[...set]
    s.prepared=(s.prepared||[]).filter(key=>!key.startsWith('buy:')||set.has(key.slice(4)))
    s.version++
    return
  }
  if(path==='/profile'){
    s.profiles??={}
    const rev=s.profiles[role]?.revision??0
    check(b.revision===rev,409)
    s.profiles[role]=profile(role==='chef'?{...s.profiles.chef,nickname:b.nickname,avatar:b.avatar}:b,rev)
    s.version++
    return
  }
  if(path==='/catalog'){
    check(Array.isArray(b.categories))
    updateCatalog(s,b,role)
    s.version++
    return
  }
  if(path==='/dish/availability'){
    const dish=find(b.id)
    check(dish&&(dish.revision??0)===b.revision,409)
    check(typeof b.active==='boolean'&&b.active!==dish.active)
    check(!b.active||recipe(dish).recipeStatus==='complete',422)
    Object.assign(dish,{active:b.active,revision:b.revision+1,updatedByRole:role})
    s.version++
    return {ok:true,id:dish.id}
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
    check(Number.isInteger(b.time)&&b.time>0&&b.time<=999&&(b.pic===null||Number.isInteger(b.pic)&&b.pic>=0&&b.pic<=8))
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
    const dish={heat:choice(b.heat??old?.heat,heat),tags:[...new Set(tags.map(t=>field(t,12)))],id:old?.id??nextId(s.menu),revision,name:field(b.name,30),category:categoryName(b.category),
      desc:field(b.desc??'',80,true),time:b.time,pic:b.pic,builtin:b.builtin===true,sauce:field(b.sauce??old?.sauce??"",500,true),ingredients,steps,active:b.active,
      ...info,coverUrl,images,videoUrl,sourceType:choice(b.sourceType,['manual','image','xiaohongshu','video']),sourceUrl,
      createdByRole:old?.createdByRole??(old?'chef':role),updatedByRole:role}
    dish.subCategory=field(b.subCategory??(old?.category===dish.category?old.subCategory??'':''),12,true)
    check(dish.subCategory!=='全部')
    dish.difficulty=choice(b.difficulty??old?.difficulty,difficulty)
    dish.help=field(b.help??old?.help??'',100,true)
    register(c,dish)
    if(!old&&c.ids.length)c.ids.unshift(dish.id)
    if(!old||old.category!==dish.category||old.subCategory!==dish.subCategory)c.revision++
    if(old)Object.assign(old,dish)
    else s.menu.unshift(dish)
    studio(s)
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
    const coupon=field(b.coupon??'',20,true)
    check(!coupon||coupons.includes(coupon))
    s.orders.unshift({coupon,guest:guest&&{nickname:guest.nickname,diet:guest.diet,allergies:guest.allergies},id:nextId(s.orders),key,items,scheduled,scene,note:field(b.note,200,true),date:Date.now(),status:0})
  }else if(path==='/order/action'){
    orderAction(s,role,b)
  }else if(path==='/phase'){
    const order=s.orders.find(o=>o.id===b.id)
    check(order,409)
    if(b.phase==='received'){
      check(role==='guest',403)
      check(orderPhase(order)==='ready',409)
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
      s.kitchen={milestones:milestones(b.milestones??s.kitchen?.milestones??[]),mode:choice(b.mode,modes),announcement:field(b.announcement,120,true),revision:b.revision+1}
    }else if(path==='/prep'){
      check(typeof b.ready==='boolean')
      check(listFor(s).some(i=>i.key===b.key),409)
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
        check(!order.preparing&&!order.extra,409)
        order.servedPhoto=photo(b.photo)
        order.finishedAt=Date.now()
      }
      order.status++
    }else throw 404
  }
  if(['/status','/phase','/order/action'].includes(path)){
    const order=s.orders.find(o=>o.id===b.id)
    order.revision=(order.revision??0)+1
  }
  if(path==='/order'||path==='/status'||path==='/order/action'){
    const keys=new Set(listFor(s).map(i=>i.key))
    s.prepared=(s.prepared||[]).filter(k=>keys.has(k))
  }
  s.version++
}

export function visible(s,role,manage=false){
  delete s.votes
  if(role==='chef'||manage)s.trash=s.menu.filter(d=>d.deletedAt).map(({name,id,revision,pic,coverUrl})=>({name,id,revision,pic,coverUrl}))
  s.menu=s.menu.filter(d=>!d.deletedAt)
  const c=catalog(s)
  c.tree=dictionary(s)
  for(const d of s.menu){
    d.sauce??=''
    Object.assign(d,recipe(d))
  }
  present(s,role)
  for(const order of s.orders){
    if(role==='chef')for(const item of order.items)item.sauce??=''
    order.phase=orderPhase(order)
    order.revision??=0
    if(role==='guest'){
      delete order.inventoryDeductedAt
      if(order.review){delete order.review.repliedAt;delete order.review.repliedByRole}
    }
  }
  const rank=(values,value)=>values.includes(value)?values.indexOf(value):values.length
  const sub=d=>rank(c.tree.find(t=>t.name===d.category)?.children||[],d.subCategory)
  s.menu.sort((a,b)=>rank(c.categories,a.category)-rank(c.categories,b.category)||sub(a)-sub(b)||a.id-b.id)
  s.day=kitchenDay()
  for(const d of s.menu){
    d.revision??=0
    d.soldOut=d.soldDay===s.day
    d.heat??=heat[0]
    const names=(d.ingredientsList||recipe(d).ingredientsList).map(i=>i.name)
    const tokens=[d.name,...(d.tags||[]),...names]
    d.keywords=[...tokens,...tokens.map(t=>pinyin(t,{pattern:'first',toneType:'none',separator:''}))].join(' ').toLowerCase()
  }
  s.profile=s.profiles?.[role]??{nickname:role==='chef'?'大厨':'宝贝',avatar:'',avoid:[],diet:'',allergies:'',revision:0}
  delete s.profiles
  if(role==='guest'&&!manage)s.catalog={tree:c.tree.map(t=>({...t,children:t.children.filter(n=>s.menu.some(d=>d.active&&d.category===t.name&&d.subCategory===n))})).filter(t=>t.children.length),categories:c.categories.filter(name=>s.menu.some(d=>d.active&&d.category===name))}
  s.kitchen??={mode:modes[0],announcement:'',revision:0}
  if(role==='chef'){
    s.shopping=listFor(s).map(i=>({...i,ready:s.prepared?.includes(i.key)??false}))
  }
  delete s.prepared
  delete s.purchases
  if(role==='guest'){
    if(!manage)s.menu=s.menu.filter(d=>d.active)
    for(const d of [...(manage?[]:s.menu),...s.orders.flatMap(o=>o.extra?[...o.items,o.extra]:o.items)]){
      delete d.sauce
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
