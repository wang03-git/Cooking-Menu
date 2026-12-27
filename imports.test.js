import test from 'node:test'
import assert from 'node:assert/strict'
import {parseDrafts,safeLink} from './imports.js'
import {similar} from './public/recipe.js'

test('multi-dish paste, source retention, incomplete quantities and duplicates',async()=>{
  const {drafts}=await parseDrafts({},{
    link:'分享 http://xhslink.com/a/abc 快来看看',images:[],
    text:'菜名：炒鸡蛋\n食材：鸡蛋2个、盐 1 克\n步骤：小火炒2分钟\n菜名：汤\n配料：水'
  },false)
  assert.equal(drafts.length,2)
  assert.equal(drafts[0].sourceUrl,'https://xhslink.com/a/abc')
  assert.equal(drafts[0].recipeStatus,'complete')
  assert.equal(drafts[0].stepsList[0].durationMin,2)
  assert.equal(drafts[1].recipeStatus,'incomplete')
  assert.ok(similar('香葱炒鸡蛋','炒鸡蛋'))
  assert.ok(!similar('番茄汤','炒鸡蛋'))
})
test('public note redirects stay on allowed domains, Gemini only after opt-in',async t=>{
  for(const url of ['https://xhslink.com.fake.test','https://xhslink.com@localhost','https://xhslink.com:8080','file:///tmp/foo'])assert.ok(!safeLink(url))
  const b={link:'https://xhslink.com/example',text:'',images:[]}
  const env={GEMINI_API_KEY:'mock'}
  let calls=0
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls++
    if(calls===1)return Response.redirect('https://example.net/')
    if(url===b.link)return new Response('<meta property="og:title" content="煎蛋"><meta property="og:image" content="https://test.xhscdn.com/photo">')
    if(url==='https://test.xhscdn.com/photo')return new Response(new Uint8Array([255,216,255]))
    assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com')
    assert.equal(JSON.parse(opts.body).contents[0].parts[1].inlineData.mimeType,'image/jpeg')
    const text=JSON.stringify([{name:'煎蛋',ingredients:'鸡蛋1个',steps:'小火煎熟',time:5,cover:1}])
    return Response.json({candidates:[{content:{parts:[{text}]}}]})
  })
  assert.equal((await parseDrafts(env,b,true)).fallback,true)
  assert.equal(calls,1)
  await parseDrafts(env,b,true)
  assert.equal(calls,2)
  const result=await parseDrafts(env,{...b,ai:true},true)
  assert.equal(result.drafts[0].name,'煎蛋')
  assert.equal(calls,5)
})

test('RedNote international redirect, restricted notes and pasted recipes',async t=>{
  const link='https://xhslink.com/o/example'
  const body={link,text:'',images:[]}
  let blocked=false
  t.mock.method(globalThis,'fetch',async url=>{
    switch(url){
      case link:return Response.redirect('https://www.xiaohongshu.com/discovery/item/example')
      case 'https://www.xiaohongshu.com/discovery/item/example':return Response.redirect('https://www.rednote.com/discovery/item/example')
      case 'https://www.rednote.com/discovery/item/example':return blocked?
        Response.redirect('https://www.rednote.com/website-login/error'):
        new Response('<meta property="og:title" content="蒸蛋">')
      default:throw Error('unexpected destination')
    }
  })
  assert.equal(safeLink('https://www.rednote.com.fake.test/'),false)
  assert.equal((await parseDrafts({},body,true)).drafts[0].name,'蒸蛋')
  blocked=true
  const limited=await parseDrafts({},body,true)
  assert.equal(limited.sourceUrl,link)
  assert.equal(limited.fallback,true)
  assert.match(limited.warning,/登录或验证/)
  const pasted=await parseDrafts({},{...body,link:'菜名：蒸蛋\n食材：鸡蛋 2 个\n步骤：蒸熟\n'+link},true)
  assert.equal(pasted.drafts[0].sourceUrl,link)
  assert.equal(pasted.drafts[0].steps,'蒸熟')
  assert.equal(pasted.drafts[0].recipeStatus,'complete')
})

test('all ten photos reach recognition in order, including the last cover candidate',async t=>{
  const images=Array.from({length:10},(_,i)=>Buffer.from([255,216,255,i]).toString('base64'))
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const parts=JSON.parse(opts.body).contents[0].parts.slice(1)
    assert.deepEqual(parts.map(p=>p.inlineData.data),images)
    const text=JSON.stringify([{name:'蒸蛋',cover:10}])
    return Response.json({candidates:[{content:{parts:[{text}]}}]})
  })
  const data={images,text:'',ai:true}
  const result=await parseDrafts({GEMINI_API_KEY:'mock'},data,false)
  assert.equal(result.drafts[0].coverIndex,9)
  await assert.rejects(parseDrafts({}, {...data,images:[...images,images[0]]},false),e=>e===400)
})

import {cropRect} from './public/photo.js'
test('one collage yields distinct dish crops and invalid references use presets',async t=>{
  const rows=[
    {name:'汤',cover:1,coverBox:[0,0,500,1000]},
    {name:'粥',cover:1,coverBox:[500,0,1000,1000]},
    {name:'无图',cover:2,coverBox:[0,0,500,1000]},
    {name:'全图',cover:1,coverBox:[0,0,1000,1000]},
    {name:'越界',cover:1,coverBox:[-1,0,1000,1100]}
  ]
  t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify(rows)}]}}]}))
  const {drafts}=await parseDrafts({GEMINI_API_KEY:'mock'},{text:'',ai:true,images:['/9j/']},false)
  assert.deepEqual(drafts.map(d=>d.coverIndex),[0,0,-1,0,0])
  assert.deepEqual(drafts.map(d=>cropRect(d.coverBox,600,1000)),[[0,0,600,500],[0,500,600,500],null,null,null])
  assert.equal(cropRect([0,0,10,10],600,1000),null)
})
