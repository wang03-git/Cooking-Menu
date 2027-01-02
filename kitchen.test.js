import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'

test('two accounts, kitchen permissions, recipe snapshots and order sync',async t=>{
  const dir=mkdtempSync(tmpdir()+'/kitty-')
  const guest=randomUUID(),chef=guest
  const child=spawn(process.execPath,['server.js'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:dir,GUEST_PASSWORD:guest,CHEF_PASSWORD:chef}})
  t.after(()=>{child.kill();rmSync(dir,{recursive:true,force:true})})
  const port=(await once(child.stdout,'data'))[0].toString().match(/port: (\d+)/)[1]
  const url='http://127.0.0.1:'+port+'/'
  await exercise(url,guest,chef)
})

if(process.env.TEST_LOCAL_WORKER)test('Cloudflare local two-role workflow',async()=>{
  await exercise('http://127.0.0.1:8791/',process.env.GUEST_PASSWORD,process.env.CHEF_PASSWORD)
})

async function exercise(url,guest,chef){
  async function post(path,data,cookie='',code=200){
    const r=await fetch(url+path,{method:'POST',headers:{cookie,origin:new URL(url).origin,'content-type':'application/json'},body:JSON.stringify(data)})
    assert.equal(r.status,code,path)
    return r.headers.get('set-cookie')?.split(';')[0]
  }
  const read=async cookie=>(await fetch(url+'state',{headers:{cookie}})).json()
  await post('login',{role:'chef',password:guest},'',401)
  await post('login',{username:'wtw',password:'wrong'},'',401)
  const g=await post('login',{username:'cym',role:'chef',password:guest})
  const c=await post('login',{username:'wtw',password:chef})
  assert.equal((await read(g)).menu[0].steps,undefined)
  const first=(await read(c)).menu[0]
  await post('dish',{...first,revision:99},g,409)
  await post('favorite',{id:1},g)
  assert.deepEqual((await read(g)).favorites,[1])
  const order={items:[{id:1,qty:2}],key:'key',note:'少盐'}
  await post('order',order,c,403)
  await post('order',order,g)
  await post('order',order,g)
  await post('dish',{...first,steps:'新版',active:false},c)
  assert.equal((await read(g)).menu.length,7)
  const orders=(await read(c)).orders
  assert.equal(orders.length,1)
  assert.equal(orders[0].items[0].steps,first.steps)
  assert.equal(orders[0].note,'少盐')
  await post('status',{id:1,status:1},g,403)
  for(const status of [1,2]){
    await post('status',{id:1,status},c)
    const [o]=(await read(g)).orders
    assert.equal(o.status,status)
    assert.equal(o.items[0].steps,undefined)
  }
  const settings={mode:'休息打烊',announcement:'周五见',revision:0}
  await post('kitchen',settings,g,403)
  await post('kitchen',settings,c)
  assert.equal((await read(g)).kitchen.announcement,'周五见')
  const options={spice:'微辣',portion:'加量',extra:'蛋',avoid:['少盐'],note:'不加葱'}
  const meal={scheduled:Date.now()+3600000,scene:'晚餐',items:[{id:2,qty:2,options}],key:'meal',note:''}
  await post('order',meal,g,423)
  await post('kitchen',settings,c,409)
  await post('kitchen',{...settings,mode:'备菜中',revision:1},c)
  await post('order',{...meal,scheduled:1},g,422)
  await post('order',{...meal,items:[{id:2,qty:1,options:{spice:'random'}}]},g,400)
  await post('order',meal,g)
  const work=await read(c)
  assert.deepEqual(work.orders[0].items[0].options,options)
  assert.equal(work.orders[0].scheduled,meal.scheduled)
  assert.equal(work.orders[0].scene,'晚餐')
  assert.equal((await read(g)).shopping,undefined)
  const tomato=work.shopping.find(i=>i.text==='番茄 4 个')
  assert.ok(tomato)
  const pick={key:tomato.key,ready:true}
  await post('prep',pick,g,403)
  await post('prep',pick,c)
  assert.equal((await read(c)).shopping.find(i=>i.key===pick.key).ready,true)
  await post('order',{...meal,key:'meal2'},g)
  const next=(await read(c)).shopping.find(i=>i.text==='番茄 8 个')
  assert.equal(next.ready,false)
  await post('prep',pick,c,409)
  for(const id of [2,3])for(const status of [1,2])await post('status',{id,status},c)
  assert.deepEqual((await read(c)).shopping,[])
  const manage=async()=> (await fetch(url+'state?manage=1',{headers:{cookie:g}})).json()
  assert.equal((await manage()).menu[0].steps,'新版')
  assert.equal((await manage()).orders.at(-1).items[0].stepsList,undefined)
  await post('dish/delete',{id:1,revision:0},g,409)
  await post('dish/delete',{id:1,revision:1},g)
  assert.deepEqual((await read(g)).favorites,[])
  assert.equal((await read(c)).menu.some(d=>d.id===1),false)
  assert.equal((await read(c)).orders.at(-1).items[0].stepsList.length,3)
  await post('dish',{...first,revision:2},c,409)
  await post('order',{...order,key:'deleted'},g,400)
  const draft={name:'青菜',category:'素菜',pic:1,ingredients:'青菜',steps:'炒熟',time:10,active:true}
  await post('dish',draft,g,422)
  const batch=await fetch(url+'dish/batch',{method:'POST',headers:{origin:new URL(url).origin,cookie:g,'content-type':'application/json'},
    body:JSON.stringify({items:[{...draft,active:false},draft,null,{...draft,ingredients:'青菜 2 把'}]})})
  assert.deepEqual((await batch.json()).map(r=>r.ok),[true,false,false,true])
  const [inactive,fresh]=(await manage()).menu.filter(d=>d.name==='青菜')
  assert.equal(inactive.recipeStatus,'incomplete')
  assert.equal(fresh.createdByRole,'guest')
  assert.equal(fresh.ingredientsList[0].amount,'2')
  assert.equal((await read(g)).menu[0].ingredientsList,undefined)
  await post('dish',{...fresh,steps:'大火炒 2 分钟'},g)
  await post('dish',fresh,c,409)
  await post('dish/delete',{id:fresh.id,revision:fresh.revision},c,409)
  await post('dish/delete',{id:fresh.id,revision:fresh.revision+1},c)
  await post('dish/parse-link',{link:'https://127.0.0.1/',images:[],text:''},g,400)
  await post('dish/parse-image',{images:[],text:'菜名：汤'},'',401)
  if((await read(g)).media){
    const body=readFileSync('public/0.webp')
    const upload=await fetch(url+'media/upload',{method:'POST',body,headers:{cookie:g,origin:new URL(url).origin}})
    assert.equal(upload.status,200)
    const {coverUrl}=await upload.json()
    const photo=url+coverUrl.slice(1)
    assert.equal((await fetch(photo)).status,401)
    assert.deepEqual(Buffer.from(await (await fetch(photo,{headers:{cookie:c}})).arrayBuffer()),body)
  }
  const profile={nickname:'测试',avoid:['少盐'],diet:'素食',allergies:'芝麻',revision:0}
  await post('profile',profile,g)
  await post('profile',profile,g,409)
  assert.equal((await read(g)).profile.nickname,'测试')
  assert.equal((await read(c)).profile.allergies,'')
  const admin=await manage(),ids=admin.menu.map(d=>d.id).reverse()
  const groups=admin.catalog.categories.map(from=>({from,name:from}))
  groups.push({name:'备用'})
  const layout={categories:groups,ids,revision:admin.catalog.revision}
  await post('catalog',layout,c)
  await post('catalog',layout,g,409)
  assert.deepEqual((await manage()).menu.map(d=>d.id),admin.menu.map(d=>d.id))
  assert.equal((await read(c)).catalog.categories.at(-1),'备用')
  const dish=(await read(g)).menu[0]
  const stock={id:dish.id,revision:dish.revision,soldOut:true}
  await post('dish/stock',stock,c)
  const request={items:[{id:dish.id,qty:1}],key:'new',note:''}
  await post('order',request,g,410)
  await post('dish/stock',{...stock,revision:dish.revision+1,soldOut:false},g)
  await post('order',request,g)
  const latest=(await read(c)).orders[0]
  assert.equal(latest.guest.allergies,'芝麻')
  await post('status',{id:latest.id,status:1,preparing:true,eta:20},c)
  assert.equal((await read(g)).orders[0].preparing,true)
  await post('phase',{id:latest.id,phase:'cooking'},c)
  await post('status',{id:latest.id,status:2},c)
  const feedback={id:latest.id,action:'review',comment:'刚刚好'}
  assert.equal((await read(g)).orders[0].phase,'ready')
  await post('order/action',feedback,g,409)
  await post('phase',{id:latest.id,phase:'received'},g)
  assert.equal((await read(c)).orders[0].phase,'completed')
  await post('order/action',feedback,c,403)
  await post('order/action',feedback,g)
  assert.equal((await read(c)).orders[0].phase,'reviewed')
  await post('order/action',feedback,g,409)
  assert.ok((await read(c)).orders[0].receivedAt)
  const large=Buffer.alloc(1040000)
  large.set([255,216,255])
  await post('dish/parse-image',{images:Array(10).fill(large.toString('base64')),text:'',ai:false},g)
  await post('dish/parse-image',{images:Array(11).fill('/9j/'),text:''},g,400)
  await post('dish',{
    name:'小红书视频菜',category:'主食',time:15,pic:0,desc:'教程测试',
    ingredients:'鸡蛋 2 个',steps:'翻炒 3 分钟',active:true,
    images:['https://sns-webpic-qc.xhscdn.com/dish1.jpg'],
    videoUrl:'https://sns-video-bd.xhscdn.com/dish1.mp4',
    sourceType:'xiaohongshu',
    sourceUrl:'https://www.xiaohongshu.com/explore/66a1b2c3d4e5f60718293a4b'
  },c)
  await post('dish',{
    name:'非法媒体外链',category:'主食',time:10,pic:0,desc:'',
    ingredients:'鸡蛋 1 个',steps:'煎熟',active:true,
    videoUrl:'https://evil.example.com/bad.mp4'
  },c,400)
  const imported=(await read(g)).menu.find(d=>d.name==='小红书视频菜')
  assert.deepEqual(imported.images,['https://sns-webpic-qc.xhscdn.com/dish1.jpg'])
  assert.equal(imported.videoUrl,'https://sns-video-bd.xhscdn.com/dish1.mp4')
  assert.equal(imported.sourceUrl,undefined)
  assert.equal((await fetch(url+'media/proxy?url=https://sns-webpic-qc.xhscdn.com/a.jpg')).status,401)
  assert.equal((await fetch(url+'media/proxy?url=https://evil.com/a.jpg',{headers:{cookie:g}})).status,400)
  assert.equal((await fetch(url+'media/proxy?dish='+imported.id+'&url=https://sns-webpic-qc.xhscdn.com/unlisted.jpg',{headers:{cookie:g}})).status,403)
  await post('wish',{name:'蒸蛋'},g)
  await post('wish',{id:1,status:'安排中',revision:0},c)
  await post('dish/wish',{id:1,revision:1},c)
  const wish=(await read(g)).wishes[0]
  assert.ok(wish.dishId)
  await post('dish/delete',{id:wish.dishId,revision:1},g)
  await post('dish/restore',{id:wish.dishId,revision:2},c)
  await post('order',{...request,key:'more15'},g)
  const main=(await read(c)).orders[0]
  await post('status',{id:main.id,status:1},c)
  await post('order/action',{id:main.id,action:'extra',dishId:imported.id,qty:1},g)
  const extra=(await read(c)).orders[0].extra
  await post('order/action',{id:main.id,action:'split',request:extra.request},c)
  const [split,parent]=(await read(g)).orders
  assert.ok(split.id>parent.id)
  assert.ok(!parent.extra)
  await post('order/action',{id:split.id,action:'cancel'},g)
  await post('buy',{names:['葱花']},g)
  assert.ok((await read(c)).shopping.some(i=>i.key==='buy:葱花'))
  if((await read(c)).cloud){
    await post('notify',{action:'get'},c)
    await post('cleanup',{},g,403)
    await post('cleanup',{},c)
    await post('cleanup',{daily:true},c)
    await post('cleanup',{daily:false},c)
  }
  const get=(path,cookie)=>fetch(url+path,{headers:{cookie}})
  for(const path of ['materials','backup']){
    assert.equal((await get(path,g)).status,403)
    assert.equal((await get(path,'')).status,401)
  }
  const egg=(await (await get('materials',c)).json()).find(p=>p.name==='鸡蛋')
  const price={...egg,unit:'个',unitPrice:1.5}
  await post('material',price,g,403)
  await post('material',price,c)
  await post('material',price,c,409)
  await post('inventory',{name:'鸡蛋',unit:'个',qty:1,min:0,revision:0},c)
  await post('journal',{id:imported.id,text:'私房测试',revision:0},g,403)
  await post('journal',{id:imported.id,text:'私房测试',revision:0},c)
  await post('festival',{theme:'生日',ids:[imported.id],title:'生日快乐',revision:0},c)
  const meals=Array.from({length:21},(_,i)=>i<2?[imported.id]:[])
  const week={id:21004,meals,revision:0}
  await post('week',week,g)
  await post('week',week,c,409)
  const guestState=await read(g)
  const priced=guestState.menu.find(d=>d.id===imported.id)
  assert.equal(priced.cost,'RM3.00')
  assert.deepEqual(priced.low,['鸡蛋'])
  assert.equal(guestState.festival.title,'生日快乐')
  assert.equal((await read(c)).weeks[0].shopping[0].total,4)
  assert.equal(guestState.studio,undefined)
  assert.equal(guestState.journal,undefined)
  assert.ok(!(await (await get('state?manage=1',g)).text()).includes('私房测试'))
  assert.equal((await (await get('backup',c)).json()).studio.notes[0].text,'私房测试')
  const target=(await read(c)).menu.find(d=>d.id===imported.id)
  const deactivate={id:target.id,revision:target.revision,active:false}
  await post('dish/availability',deactivate,g)
  assert.ok(!(await read(g)).menu.some(d=>d.id===target.id))
  await post('dish/availability',deactivate,c,409)
  const off=(await read(c)).menu.find(d=>d.id===target.id)
  assert.equal(off.active,false)
  assert.deepEqual(off.steps,target.steps)
  assert.equal(off.videoUrl,target.videoUrl)
  await post('dish/availability',{...deactivate,revision:off.revision,active:true},c)
  assert.ok((await read(g)).menu.some(d=>d.id===target.id))
  await post('dish/parse-video',{images:['/9j/'],text:'菜名：米饭',ai:false},g)
  const voted={weekKey:'2026-53',dishIds:['2'],revision:0}
  await post('vote',voted,g)
  const hidden=await (await get('vote?week=2026-53',c)).json()
  assert.equal(hidden.partnerVoted,true)
  assert.equal(hidden.guest,undefined)
  assert.equal((await read(c)).votes,undefined)
  await post('vote',voted,c,409)
  await post('vote',{...voted,revision:1},c)
  assert.equal((await (await get('vote?week=2026-53',g)).json()).reveal,true)
  const [reviewed]=(await read(c)).orders.filter(o=>o.review)
  const reply={orderId:String(reviewed.id),revision:reviewed.revision,reply:'谢谢反馈',syncJournal:true}
  await post('review/reply',reply,g,403)
  await post('review/reply',reply,c)
  await post('review/reply',reply,c,409)
  const replyView=(await read(g)).orders.find(o=>o.id===reviewed.id)
  assert.equal(replyView.review.reply,reply.reply)
  assert.equal(replyView.review.repliedAt,undefined)
  assert.ok((await read(c)).journal.some(n=>n.text.includes('谢谢反馈')))
  const deduction={orderId:'1',items:[{name:'鸡蛋',unit:'个',amount:4}],revision:(await read(c)).orders.find(o=>o.id===1).revision}
  await post('inventory/deduct',deduction,g,403)
  await post('inventory/deduct',deduction,c)
  await post('inventory/deduct',{...deduction,revision:deduction.revision+1},c,409)
  assert.equal((await read(c)).stock[0].qty,0)
  const backup=await (await get('backup',c)).json()
  backup.studio.stock[0].qty=8
  const restore={backup,mode:'replace'}
  const apply={...restore,dryRun:false,confirm:true}
  await post('restore',restore,g,403)
  await post('restore',apply,c,409)
  await post('restore',restore,c)
  assert.equal((await read(c)).stock[0].qty,0)
  await post('restore',{...apply,confirm:false},c,422)
  await post('restore',apply,c)
  assert.equal((await read(c)).stock[0].qty,8)
  assert.ok((await read(g)).orders.length)
  await post('logout',{},c)
  assert.equal((await read(c)).role,null)
}
