import test from 'node:test'
import assert from 'node:assert/strict'
import {visible,change} from './kitchen.js'
import {privateData} from './studio.js'
import {restore,prepareRestore} from './restore.js'
import {nearest,weekKey,route} from './public/state.js'
import {remembered} from './public/options.js'
import {periodReport} from './public/insights.js'
import {timeline} from './public/timeline.js'
import {deductionRows} from './public/quantities.js'
import menu from './menu.js'
const fresh=()=>({version:1,orders:[],menu:structuredClone(menu),favorites:[]})
test('deduct metric equivalents once and skip incompatible units',()=>{
  const s=fresh()
  change(s,'chef','/inventory',{name:'鸡肉',unit:'kg',qty:1,min:0,revision:0})
  const o={id:1,status:2,items:[{ingredients:'鸡肉 1 斤、糖 少许',qty:1}]}
  s.orders.push(o)
  assert.equal(deductionRows(o,s.studio.stock)[0].amount,.5)
  const apply=(unit,amount)=>change(s,'chef','/inventory/deduct',{orderId:'1',revision:0,items:[{name:'鸡肉',amount,unit}]})
  assert.deepEqual(apply('ml',1).skipped,['鸡肉'])
  assert.throws(()=>apply('kg',2),e=>e===400)
  apply('g',500)
  assert.equal(s.studio.stock[0].qty,.5)
  assert.throws(()=>apply('斤',1),e=>e===409)
})
test('count missing recipes including drafts but exclude trash and keep prices private',()=>{
  const s=fresh()
  s.menu[1].deletedAt=1;s.menu[2].active=false
  const guest=visible(structuredClone(s),'guest',true)
  assert.deepEqual(guest.counts,{incompleteDishes:2})
  assert.ok(visible(s,'chef').counts.pendingMaterials>0)
})
test('vote validates week and active unique options',()=>{
  const s=fresh()
  const vote=dishIds=>change(s,'guest','/vote',{dishIds,weekKey:'2026-53',revision:0})
  for(const a of [[],['1','1'],['1','2','3','4'],['23']])assert.throws(()=>vote(a))
  s.menu[0].deletedAt=1;assert.throws(()=>vote(['1']))
  assert.equal(weekKey(Date.UTC(2027,0,1)/86400000),'2026-53')
})
test('anniversaries cross the year and invalid dates fail',()=>{
  const s=fresh(),m={label:'元旦',id:'1',month:1,day:1,repeat:'yearly'}
  assert.equal(nearest([m],Date.UTC(2026,11,30)/86400000).left,2)
  assert.equal(nearest([{...m,year:2025,repeat:'once'}],Date.UTC(2026,11,30)/86400000),undefined)
  assert.throws(()=>change(s,'chef','/kitchen',{revision:0,milestones:[{...m,month:2,day:31}]}))
})
test('taste memory only uses completed matching meals and merges profile dislikes',()=>{
  const state={role:'guest',profile:{avoid:['少盐']},orders:[{phase:'ready'},{phase:'reviewed',items:[{id:1,options:{avoid:['少油']}}],review:{rating:'🌶️ 下次少辣'}}]}
  const o=remembered(state,{id:1,heat:'中辣'})
  assert.equal(o.spice,'微辣')
  assert.deepEqual(o.avoid,['少盐','少油'])
  assert.equal(remembered({...state,role:'chef'},{id:1}),undefined)
})
test('timeline aligns cooking deadlines and preserves legacy dishes',()=>{
  const rows=timeline([{id:2,readyAt:60*60000,items:[{time:40,stepsList:[{text:'洗菜'},{text:'炖',durationMin:25},{text:'装盘',durationMin:2}]},{time:10,name:'面'}]}],0)
  assert.deepEqual(rows.map(r=>r.minutes),[40,27,10,2])
  assert.equal(rows[3].start,58*60000)
  assert.match(rows[2].text,/现在开始做/)
})
test('poster filters by UTC+8 month and separates currencies',()=>{
  const s=fresh()
  s.menu[0].cost='RM2.00 + ¥1.00'
  s.orders=[{status:2,date:Date.UTC(2026,11,31,16),items:[{id:1,name:'蛋',qty:2}]}]
  assert.equal(periodReport(s,'2026').count,0)
  assert.equal(periodReport(s,'2027-01').series.get('RM')[0],4)
})
test('deep links cannot open chef tools as guest',()=>{
  for(const tab of ['materials','inventory','prep','stats'])assert.equal(route(new URLSearchParams({tab}),false).denied,true)
  assert.equal(route(new URLSearchParams('action=clear-fridge'),false).open,'fridge')
})
test('restore validates before writes and binds confirmation to file and state version',async()=>{
  const s=fresh(),backup=privateData(s,'chef','/backup'),b={mode:'merge',backup}
  const old=structuredClone(s)
  assert.equal(restore(s,{...b,backup:{...backup,version:50}}).invalid,1)
  assert.equal(restore(s,{...b,backup:{...backup,orders:[{}]}}).invalid,1)
  const run=await prepareRestore('chef','test',b)
  assert.equal(run(s).invalid,0)
  assert.deepEqual(s,old)
  const apply={...b,confirm:true,dryRun:false}
  assert.throws(await prepareRestore('chef','test',{...apply,mode:'replace'}).then(f=>()=>f(s)),e=>e===409)
  run(s)
  s.version++
  assert.throws(await prepareRestore('chef','test',apply).then(f=>()=>f(s)),e=>e===409)
})
