import test from 'node:test'
import assert from 'node:assert/strict'
import {change,visible} from './kitchen.js'
import {coupons,ratings} from './public/options.js'
import {pushSettings,pushEvent,notify,clean} from './cloud.js'
import {suggest} from './pantry.js'
import menu from './menu.js'
const fresh=()=>({menu:structuredClone(menu),orders:[],favorites:[],version:1})
const view=(s,role='guest')=>visible(structuredClone(s),role)
const order={items:[{id:1,qty:1}],note:'',key:'test',coupon:coupons[0]}
const fails=(code,fn)=>assert.throws(fn,e=>e===code)
test('pending cancel or reject cannot be reversed or done by the wrong role',()=>{
  for(const action of ['cancel','reject']){
    const s=fresh()
    change(s,'guest','/order',order)
    const act=role=>change(s,role,'/order/action',{id:1,action,reason:'今天没有食材'})
    fails(403,()=>act(action==='cancel'?'chef':'guest'))
    act(action==='cancel'?'guest':'chef')
    fails(409,()=>change(s,'chef','/status',{id:1,status:1}))
    assert.deepEqual(view(s,'chef').shopping,[])
  }
})
test('extra dish snapshot, nudge throttle, feedback and photo',t=>{
  t.mock.timers.enable({apis:['Date'],now:1000000})
  const s=fresh()
  change(s,'guest','/order',order)
  change(s,'chef','/status',{id:1,status:1,eta:1})
  const act=(action,role='guest',data={})=>change(s,role,'/order/action',{action,id:1,...data})
  fails(409,()=>act('nudge'))
  t.mock.timers.tick(60000);act('nudge')
  fails(429,()=>act('nudge'))
  t.mock.timers.tick(300000);act('nudge')
  act('extra','guest',{dishId:2,qty:2})
  const {request}=s.orders[0].extra
  assert.equal(view(s).orders[0].extra.steps,undefined)
  fails(409,()=>act('merge','chef',{request:'stale'}))
  fails(409,()=>change(s,'chef','/status',{id:1,status:2}))
  act('merge','chef',{request})
  assert.equal(s.orders[0].items.length,2)
  assert.equal(s.orders[0].coupon,coupons[0])
  const photo='/media/'+crypto.randomUUID()
  change(s,'chef','/status',{id:1,status:2,photo})
  assert.equal(view(s).orders[0].phase,'ready')
  fails(409,()=>act('review','guest',{rating:ratings[0]}))
  change(s,'guest','/phase',{id:1,phase:'received'})
  assert.equal(view(s,'chef').orders[0].phase,'completed')
  fails(403,()=>act('review','chef',{rating:ratings[0]}))
  act('review','guest',{rating:ratings[0]})
  assert.equal(view(s,'chef').orders[0].phase,'reviewed')
  assert.equal(view(s).orders[0].servedPhoto,photo)
  fails(409,()=>act('review','guest',{comment:'again'}))
})
test('wish conversion is idempotent and recovery cannot publish a draft',()=>{
  const s=fresh()
  change(s,'guest','/wish',{name:'蒸蛋'})
  change(s,'chef','/wish',{id:1,revision:0,status:'安排中'})
  const create=()=>change(s,'chef','/dish/wish',{id:1,revision:1})
  const {id}=create()
  fails(409,create)
  change(s,'guest','/dish/delete',{id,revision:1})
  assert.equal(view(s,'chef').trash[0].name,'蒸蛋')
  change(s,'guest','/dish/restore',{id,revision:2})
  assert.equal(view(s,'chef').menu.find(d=>d.id===id).active,false)
  assert.equal(view(s).menu.some(d=>d.id===id),false)
})
test('ingredient and pinyin matching, suggestions and purchase checklist',async t=>{
  const s=fresh()
  assert.match(view(s).menu.find(d=>d.id===2).keywords,/fqjdm/)
  t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:'["番茄"]'}]}}]}))
  const result=await suggest(s.menu,{text:'西红柿、鸡蛋、面条',ai:true},{GEMINI_API_KEY:'mock'})
  assert.ok(result.ai)
  const names=result.rows.find(d=>d.id===2).missing
  assert.deepEqual(names,['葱花'])
  change(s,'guest','/buy',{names})
  change(s,'chef','/prep',{key:'buy:葱花',ready:true})
  assert.equal(view(s,'chef').shopping[0].ready,true)
})
test('cleanup protects referenced and unmarked objects and rechecks before delete',async()=>{
  const store=new Map(),removed=[]
  const storage={get:k=>store.get(k),put:(k,v)=>store.set(k,v),delete:k=>store.delete(k)}
  const objects=['one','two','three','four','five','six'].map(key=>({key,uploaded:new Date(key==='four'?Date.now():0),customMetadata:key==='five'?{}:{purpose:'recipe-preview'}}))
  const bucket={list:async()=>({objects}),delete:async(keys)=>removed.push(...keys)}
  const s={menu:[{deletedAt:1,coverUrl:'/media/one'}],orders:[{servedPhoto:'/media/two'}]}
  const plan=await clean(bucket,storage,()=>s,{})
  assert.equal(plan.count,2)
  s.avatar='/media/three'
  await clean(bucket,storage,()=>s,{confirm:plan.id})
  assert.deepEqual(removed,['six'])
})
test('Web Push and Bark use separate credentials and only approved endpoints',async t=>{
  const store=new Map()
  const storage={get:k=>store.get(k),put:(k,v)=>store.set(k,v),delete:k=>store.delete(k),transaction:fn=>fn(storage)}
  const opts=await pushSettings(storage,'chef',{action:'get'})
  assert.ok(opts.publicKey&&!opts.privateKey)
  await assert.rejects(pushSettings(storage,'chef',{action:'web',subscription:{endpoint:'https://example.org/'}}),e=>e===400)
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,opts)=>{calls.push(url);return Response.json({code:200})})
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits'])
  const p256dh=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url')
  const endpoint='https://web.push.apple.com/example'
  await pushSettings(storage,'chef',{action:'web',subscription:{endpoint,keys:{p256dh,auth:Buffer.alloc(16).toString('base64url')}}})
  await pushSettings(storage,'chef',{action:'bark',key:'example-device',sound:'bell'})
  await notify(storage,pushEvent('/order',{}, {orders:[{id:1}]}))
  assert.deepEqual(calls.sort(),['https://api.day.app/push',endpoint])
})

test('legacy feedback remains final without inventing a receipt time',()=>{
  const s=fresh()
  s.orders.push({id:1,status:2,items:[],review:{comment:'喜欢'}})
  for(const role of ['chef','guest']){
    const o=view(s,role).orders[0]
    assert.equal(o.phase,'reviewed')
    assert.equal(o.receivedAt,undefined)
    assert.equal(o.review.comment,'喜欢')
  }
  fails(409,()=>change(s,'guest','/phase',{id:1,phase:'received'}))
  fails(409,()=>change(s,'guest','/order/action',{id:1,action:'review',comment:'重写'}))
})
