import test from 'node:test'
import assert from 'node:assert/strict'
import {change,visible,dictionary} from './kitchen.js'
import {studio} from './studio.js'
import {recipe} from './public/recipe.js'
import {amount,scaled,presets,summarize,estimate} from './public/quantities.js'
import {parseDrafts} from './imports.js'
import {wav} from './public/video.js'

const dish={name:'水果茶',category:'饮品',subCategory:'水果茶',ingredients:'苹果 100 克、牛奶 0.5 L、糖 1 勺',steps:'拌匀',pic:0,time:15,active:true}
const create=()=>({menu:[],orders:[],favorites:[],version:1})
test('weight, volume, different currencies and missing units are never combined blindly',()=>{
  const rates=new Map([['苹果',{currency:'RM',unitPrice:12,baseQty:1,unit:'斤'}],['牛奶',{currency:'¥',unitPrice:2,baseQty:250,unit:'ml'}],['糖',{unitPrice:1,baseQty:1,unit:'kg'}]])
  const stock=new Map([['苹果',{qty:.05,unit:'公斤',min:0}]])
  assert.deepEqual(estimate(dish,rates,stock),{cost:'RM2.40 + ¥4.00',missing:['糖'],low:['苹果']})
  assert.equal(amount('1/2'),.5)
  assert.equal(amount('1/0'),null)
  assert.equal(scaled(recipe({ingredients:'米 半斤、鸡蛋 两个、盐 1-2 克、少许糖'}).ingredientsList,2).trim(),'米 1斤\n鸡蛋 4个\n盐 2-4克\n少许糖')
  assert.equal(summarize([dish,{ingredients:'苹 果 1 公斤'}])[0].total,1100)
})
test('catalog tracks subcategories across rename, hides empty choices and protects inactive dishes',()=>{
  assert.equal(Object.keys(presets).length,9)
  const s=create()
  change(s,'guest','/dish',{...dish,help:'切水果',difficulty:'进阶'})
  change(s,'guest','/order',{key:'old',note:'',items:[{id:1,qty:1}]})
  const edit=children=>change(s,'chef','/catalog',{categories:[{from:'饮品',name:'饮品',children}],revision:s.catalog.revision,ids:[1]})
  edit([{name:'奶昔'},{from:'水果茶',name:'果汁'}])
  assert.equal(s.menu[0].subCategory,'果汁')
  assert.deepEqual(visible(structuredClone(s),'guest').catalog.tree[0].children,['果汁'])
  assert.equal(s.orders[0].items[0].subCategory,'水果茶')
  change(s,'chef','/dish',{...s.menu[0],active:false})
  assert.throws(()=>edit([]),e=>e===412)
  assert.equal(dictionary(s)[0].children.length,2)
})
test('batch adds normalized new ingredients and retains price across edits',()=>{
  const s=create()
  change(s,'guest','/dish/batch',{items:[dish,{...dish,name:'热牛奶',ingredients:'牛 奶 250 ml'}]})
  const t=studio(s)
  assert.equal(t.prices.length,3)
  const p=t.prices.find(p=>p.id==='牛奶')
  assert.equal(p.unit,'L')
  assert.throws(()=>change(s,'chef','/material',{...p,baseQty:0}),e=>e===400)
  change(s,'chef','/material',{...p,unitPrice:8})
  change(s,'guest','/dish',{...s.menu[0],ingredients:'牛奶 250 ml、红茶 1 包'})
  assert.equal(t.prices.length,4)
  assert.equal(visible(structuredClone(s),'guest').menu.find(d=>d.id===s.menu[0].id).cost,'RM2.00')
})
test('opt-in video includes audio, taxonomy and ten frames, returns independent cover choices',async t=>{
  const audio=Buffer.from(await wav(new Float32Array([0,.2]),16000).arrayBuffer()).toString('base64')
  const b={text:'',images:Array(10).fill('/9j/'),audio,ai:true}
  const tree=[{name:'饮品',children:['水果茶']}]
  const env={GEMINI_API_KEY:'mock'}
  let parts
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    parts=JSON.parse(opts.body).contents[0].parts
    const text=JSON.stringify([{...dish,cover:1},{...dish,name:'奶茶',cover:10,subCategory:'不存在'}])
    return Response.json({candidates:[{content:{parts:[{text}]}}]})
  })
  await assert.rejects(parseDrafts(env,{...b,ai:false},false,tree,true),e=>e===400)
  assert.equal(parts,undefined)
  const {drafts}=await parseDrafts(env,b,false,tree,true)
  assert.equal(parts.length,12)
  assert.ok(parts[0].text.includes('水果茶'))
  assert.equal(parts.at(-1).inlineData.mimeType,'audio/wav')
  assert.deepEqual(drafts.map(d=>[d.sourceType,d.subCategory,d.coverIndex]),[['video','水果茶',0],['video','',9]])
})

test('CHF-04 moves only categories, including legacy incomplete dishes, and rejects stale or invalid batches',()=>{
  const s=create()
  change(s,'chef','/dish',{...dish})
  change(s,'chef','/dish',{...dish,name:'草稿',active:false})
  change(s,'guest','/order',{key:'snapshot',note:'',items:[{id:1,qty:1}]})
  s.menu[1].ingredients='苹果'
  const before=structuredClone(s)
  const categories=[{from:'饮品',name:'饮品',children:[{from:'水果茶',name:'水果茶'},{name:'热饮/花茶'}]},{name:'甜品',children:[{name:'冰品/慕斯'}]}]
  const apply=moves=>change(s,'chef','/catalog',{categories,moves,revision:before.catalog.revision,ids:[2,1]})
  const move={id:1,revision:1,category:'饮品',subCategory:'热饮/花茶'}
  const other={id:2,revision:1,category:'甜品',subCategory:'冰品/慕斯'}
  assert.throws(()=>apply([move,{...other,revision:99}]),e=>e===409)
  assert.throws(()=>apply([move,{...other,subCategory:'热饮/花茶'}]),e=>e===400)
  assert.deepEqual(s,before)
  apply([move,other])
  assert.equal(s.menu[0].active,false)
  assert.equal(s.menu[1].active,true)
  assert.equal(s.menu[1].ingredients,'苹果')
  assert.deepEqual(s.orders,before.orders)
  assert.deepEqual(visible(structuredClone(s),'guest').catalog.tree,[{name:'饮品',children:['热饮/花茶']}])
})
