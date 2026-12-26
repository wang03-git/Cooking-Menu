import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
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
  await post('dish',first,g,403)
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
  await post('logout',{},c)
  assert.equal((await read(c)).role,null)
}
