import test from 'node:test'
import assert from 'node:assert/strict'
import {noteUrl,pendingNote,rememberNote,forgetNote} from './public/note-return.js'

test('login link only opens matching HTTPS note hosts',()=>{
  assert.equal(noteUrl('分享 http://xhslink.com/o/example 复制到小红书'),'https://xhslink.com/o/example')
  assert.equal(noteUrl('https://www.rednote.com/discovery/item/demo'),'https://www.rednote.com/discovery/item/demo')
  for(const url of ['javascript:alert(0)','https://xhslink.com@fake.example/','https://xhslink.com.fake.example/',
    'https://a:x@www.xiaohongshu.com/','https://xhslink.com:9999/','https://example.com/'])assert.equal(noteUrl(url),'')
})

test('import return state is temporary, scoped to current account and clearable',t=>{
  t.mock.timers.enable({apis:['Date'],now:1000})
  const store=new Map()
  globalThis.window={sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)}}
  t.after(()=>{delete globalThis.window})
  const remember=()=>rememberNote('guest','分享 https://xhslink.com/o/example','蒸蛋',true)
  assert.equal(remember(),true)
  assert.equal(pendingNote('guest').text,'蒸蛋')
  assert.equal(pendingNote('guest').ai,true)
  assert.equal(pendingNote('chef'),undefined)
  assert.equal(store.size,0)
  assert.equal(remember(),true)
  t.mock.timers.tick(1800000)
  assert.equal(pendingNote('guest'),undefined)
  assert.equal(remember(),true)
  forgetNote()
  assert.equal(store.size,0)
  delete globalThis.window
  assert.equal(remember(),false)
})

test('damaged return state is cleared even when storage is unavailable',t=>{
  t.after(()=>{delete globalThis.window})
  let removed=0
  globalThis.window={sessionStorage:{getItem:()=>'{',removeItem:()=>removed++}}
  assert.equal(pendingNote('guest'),undefined)
  assert.equal(removed,1)
  Object.defineProperty(window,'sessionStorage',{get(){throw Error('unavailable')}})
  assert.equal(pendingNote('guest'),undefined)
  assert.equal(noteUrl('分享 https://xhslink.com/a?xsec_token=a%2Bb&x=1，复制'),'https://xhslink.com/a?xsec_token=a%2Bb&x=1')
})
