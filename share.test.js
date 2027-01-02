import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {readShare} from './public/note-return.js'
import {parseDrafts} from './imports.js'
const script=readFileSync('shortcuts/share.js','utf8')
const url='https://www.xiaohongshu.com/explore/'+'a'.repeat(24)
function share(selected,body='',link=url+'?private=discard'){
  let result
  runInNewContext(script,{
    location:new URL(link),window:{getSelection:()=>selected},
    document:{querySelectorAll:selector=>selector.includes('#detail-desc')?[{getClientRects:()=>[1],innerText:body}]:[]},
    completion:value=>{result=new URL(value)}
  })
  assert.equal(result.origin,'https://wtwcym.hellokitty-kitchen.workers.dev')
  assert.equal(result.search,'?import=xhs')
  assert.ok(!result.href.includes('discard'))
  return readShare(result.hash)
}
test('Safari selected recipe returns structured preview with no second note request',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected request')})
  const text='菜名：蒸蛋\n用时：12\n食材：鸡蛋 2 个、水 100 毫升\n步骤：打散\n蒸熟'
  const note=share(text,'ignore')
  assert.equal(note.url,url)
  assert.equal(note.text,text)
  const {drafts}=await parseDrafts({},{link:note.url,text:note.text,images:[]},false)
  assert.equal(drafts[0].recipeStatus,'complete')
  assert.equal(drafts[0].ingredientsList.length,2)
  assert.equal(drafts[0].stepsList.length,2)
  assert.equal(globalThis.fetch.mock.calls.length,0)
})
test('Safari visible body, image-only notes, untrusted locations and oversized text',()=>{
  assert.equal(share('','配料 & 步骤 #1').text,'配料 & 步骤 #1')
  assert.match(share('','').warning,/截图/)
  assert.match(share('a'.repeat(12001)).warning,/太长/)
  assert.equal(share('ignored','','https://example.org/').text,undefined)
  assert.equal(readShare('#recipe='+encodeURIComponent(JSON.stringify({url:url+'?token=private',text:'hi'}))).url,undefined)
  assert.equal(readShare('#recipe=%FF').url,undefined)
  assert.equal(readShare(''),null)
})

test('manual Safari return prefers selected text and strips query and fragment',()=>{
  const item=share('酱汁：生抽 少许','无关文字',url+'?xsec_token=discard#fragment')
  assert.equal(item.url,url)
  assert.equal(item.text,'酱汁：生抽 少许')
})
