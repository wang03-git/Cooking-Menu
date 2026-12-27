import test from 'node:test'
import assert from 'node:assert/strict'
import {change,visible,kitchenDay} from './kitchen.js'
import menu from './menu.js'
import {insights} from './public/insights.js'

const fresh=()=>({menu:structuredClone(menu),orders:[],version:1,favorites:[]})
const view=(s,role='chef')=>visible(structuredClone(s),role)
const fails=(code,fn)=>assert.throws(fn,e=>e===code)
const order={items:[{id:1,qty:2}],key:'lunch',note:''}
test('sold out expires at UTC+8 midnight even without another write',t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-27T15:59:59Z')})
  const s=fresh(),day=kitchenDay()
  change(s,'guest','/dish/stock',{id:1,revision:0,soldOut:true})
  assert.equal(view(s,'guest').menu[0].soldOut,true)
  fails(410,()=>change(s,'guest','/order',order))
  fails(409,()=>change(s,'chef','/dish/stock',{id:1,revision:0,soldOut:false}))
  t.mock.timers.tick(1000)
  assert.equal(kitchenDay(),day+1)
  assert.equal(view(s,'guest').menu[0].soldOut,false)
  change(s,'guest','/order',order)
})
test('category rename, independent empty category, ordering, revisions and snapshot',()=>{
  const s=fresh()
  change(s,'guest','/order',order)
  const categories=view(s).catalog.categories.map(from=>({from,name:from}))
  const ids=s.menu.map(d=>d.id).reverse()
  const save=categories=>change(s,'chef','/catalog',{categories,ids,revision:0})
  fails(412,()=>save(categories.slice(1)))
  fails(400,()=>save([...categories,{name:categories[0].name}]))
  const before=categories[0].name
  categories[0].name='私房菜'
  save([...categories,{name:'空分类'}])
  fails(409,()=>save(categories))
  assert.equal(view(s).menu[0].id,8)
  assert.equal(view(s).catalog.categories.at(-1),'空分类')
  assert.equal(s.menu[0].category,'私房菜')
  assert.equal(s.orders[0].items[0].category,before)
  fails(409,()=>change(s,'guest','/dish',{...s.menu[0],revision:0}))
  change(s,'guest','/dish',{...s.menu[0],tags:['快手菜','低脂','低脂']})
  assert.deepEqual(view(s,'guest').menu.at(-1).tags,['快手菜','低脂'])
})
test('profile defaults apply to quick add, preserve overrides and private records',()=>{
  const s=fresh()
  const p={nickname:'小猫',avoid:['不要葱'],allergies:'花生',diet:'素食',revision:0}
  change(s,'guest','/profile',p)
  fails(409,()=>change(s,'guest','/profile',p))
  fails(409,()=>change(s,'guest','/order',{...order,profileRevision:0}))
  change(s,'guest','/order',{...order,items:[...order.items,{id:2,qty:1,options:{avoid:[]}}]})
  change(s,'guest','/profile',{...p,revision:1,allergies:''})
  assert.equal(view(s).profiles,undefined)
  assert.equal(view(s).profile.allergies,'')
  const o=view(s).orders[0]
  assert.equal(o.guest.allergies,'花生')
  assert.deepEqual(o.items[0].options.avoid,['不要葱'])
  assert.deepEqual(o.items[1].options.avoid,[])
})
test('optional prep and receipt preserve role checks and actual elapsed time',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const s=fresh()
  change(s,'guest','/order',order)
  const phase=(role,phase)=>change(s,role,'/phase',{id:1,phase})
  change(s,'chef','/status',{id:1,status:1,preparing:true,eta:15})
  assert.equal(s.orders[0].readyAt,910000)
  fails(409,()=>change(s,'chef','/status',{id:1,status:2}))
  fails(403,()=>phase('guest','cooking'))
  phase('chef','cooking')
  t.mock.timers.tick(600000)
  change(s,'chef','/status',{id:1,status:2})
  fails(403,()=>phase('chef','received'))
  phase('guest','received')
  fails(409,()=>phase('guest','received'))
  const v=insights([...s.orders,{status:2,items:[]}])
  assert.equal(v.count,2)
  assert.equal(v.samples,1)
  assert.equal(v.minutes,10)
  assert.equal(v.dishes[0].count,1)
})
