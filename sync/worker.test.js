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

test('large Google exports split embedded images before the Markdown limit and reuse unchanged files',async()=>{
  const image=Buffer.alloc(720000,42).toString('base64')
  let page=body+'\n![][image1]\n[image1]: <data:image/png;base64,'+image+'>\n'
  let current=content,asset='',writes=0
  const request=async(url,opts)=>{
    if(url.startsWith('https://docs.google.com/'))return new Response(page)
    const doc=url.includes('/requirements.md')
    if(opts.method==='PUT'){
      writes++
      const change=JSON.parse(opts.body)
      if(doc){
        assert.ok(asset)
        assert.ok(Buffer.from(change.content,'base64').toString().includes('[image1]: '+asset))
        current=change.content
      }else{
        assert.equal(change.content,image)
        asset=url.split('/docs/')[1]
        assert.match(asset,/^requirements-assets\/[a-f0-9]{64}\.png$/)
      }
      return Response.json({})
    }
    if(!doc&&!asset)return new Response('',{status:404})
    return Response.json({type:'file',sha:'old',content:current,encoding:'base64'})
  }
  assert.equal(await sync('mock',request),'updated')
  assert.equal(await sync('mock',request),'unchanged')
  page+='下一版'
  assert.equal(await sync('mock',request),'updated')
  assert.equal(writes,3)
})

test('an image upload failure leaves the current Markdown untouched',async()=>{
  const page=body+'\n[image1]: <data:image/png;base64,YWJj>\n'
  const writes=[]
  await assert.rejects(sync('mock',async(url,opts)=>{
    if(url.startsWith('https://docs.google.com/'))return new Response(page)
    if(url.includes('/requirements.md'))return Response.json({type:'file',sha:'old',content,encoding:'base64'})
    if(opts.method==='PUT'){writes.push(url);return new Response('',{status:403})}
    return new Response('',{status:404})
  }),/PUT HTTP 403/)
  assert.equal(writes.length,1)
  assert.match(writes[0],/requirements-assets/)
})
