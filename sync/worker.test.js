import test from 'node:test'
import assert from 'node:assert/strict'
import {sync} from './worker.js'
const body='瑶瑶小厨\n'+'正文'.repeat(80)
const content=Buffer.from(body).toString('base64')
test('skip unchanged exports and update only the expected file with a revision guard',async()=>{
  let writes=0,current='old'
  async function request(url,options){
    if(url.startsWith('https://docs.google.com/')){
      assert.equal(options.headers.Authorization,undefined)
      return new Response(body)
    }
    assert.equal(options.redirect,'manual')
    assert.equal(new URL(url).pathname,'/repos/wang03-git/Cooking-Menu/contents/docs/requirements.md')
    if(options.method==='PUT'){
      const change=JSON.parse(options.body)
      assert.equal(change.sha,'old-sha')
      assert.equal(change.branch,'main')
      assert.equal(change.content,content)
      current=content
      writes++
      return Response.json({})
    }
    return Response.json({sha:'old-sha',content:current,type:'file',encoding:'base64'})
  }
  assert.equal(await sync('mock',request),'updated')
  assert.equal(await sync('mock',request),'unchanged')
  assert.equal(writes,1)
})
test('fail closed for revoked access, login pages, and missing token',async()=>{
  await assert.rejects(sync('mock',async()=>new Response('<html>login</html>')))
  await assert.rejects(sync('mock',async()=>new Response('',{status:403})))
  await assert.rejects(sync(''))
})
