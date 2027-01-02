import test from 'node:test'
import assert from 'node:assert/strict'
import {recipe,units} from './public/recipe.js'
import {materialNames,scaled} from './public/quantities.js'
import {subject} from './public/photo.js'
import {privateData,updateStudio} from './studio.js'
import {change,visible} from './kitchen.js'
import {shopping} from './prep.js'
import {prepareRestore} from './restore.js'

const state=ingredients=>{
  const s={menu:[],orders:[],favorites:[],version:1}
  change(s,'chef','/dish',{name:'试菜',category:'饮品',ingredients,steps:'搅拌',time:5,pic:0,active:true})
  return s
}
const prices=s=>privateData(s,'chef','/materials')
test('container units publish, scale, combine and price consistently',()=>{
  for(const unit of units)assert.equal(recipe({ingredients:'牛奶 1'+unit}).ingredientsList[0].unit,unit)
  const s=state('可乐 1瓶、啤酒 半瓶、酸奶 2盒、大蒜 1头、香菜 1捆')
  const d=s.menu[0]
  assert.equal(recipe(d).recipeStatus,'complete')
  assert.equal(scaled(recipe(d).ingredientsList,2),'可乐 2瓶\n啤酒 1瓶\n酸奶 4盒\n大蒜 2头\n香菜 2捆')
  assert.deepEqual(shopping([{id:1,status:0,items:Array(2).fill({...d,qty:1})}]).map(x=>x.text),['可乐 2 瓶','啤酒 1 瓶','酸奶 4 盒','大蒜 2 头','香菜 2 捆'])
  updateStudio(s,'chef','/material',{...prices(s)[1],unitPrice:4})
  assert.equal(visible(structuredClone(s),'guest').menu[0].cost,'RM2.00')
})
test('price normalization leaves recipes and shopping intact',()=>{
  const ingredients='清水 500ml、水 适量、新鲜薄荷叶 5片、去骨鸡腿 2个、葱蒜末 适量、蒜末 2瓣'
  const s=state(ingredients)
  assert.deepEqual(prices(s).map(p=>[p.name,p.unit]),[['薄荷叶','片'],['鸡腿','个'],['葱',''],['蒜','瓣']])
  assert.deepEqual(visible(structuredClone(s),'chef').menu[0].unpriced,['薄荷叶','鸡腿','葱','蒜'])
  assert.equal(s.menu[0].ingredients,ingredients)
  assert.equal(shopping([{id:1,status:1,items:[{ingredients,qty:1}]}])[4].text,'葱蒜末 适量 × 1 份')
  for(const n of '生姜 生抽 老抽 熟油辣子 大葱 小葱 小米辣 嫩豆腐 老豆腐 冰糖 冷水鱼'.split(' '))assert.deepEqual(materialNames(n),[n])
  for(const n of '水 清水 温水 冷水 热水 开水 冰水 饮用水 自来水 煮面水 淘米水'.split(' '))assert.deepEqual(materialNames(n),[])
  assert.deepEqual(materialNames('姜葱蒜末'),['葱','姜','蒜'])
  assert.deepEqual(materialNames('葱花香菜'),['葱','香菜'])
  assert.deepEqual(materialNames('姜葱'),['葱','姜'])
})
test('legacy price view preserves manual prices, revisions and backup',async()=>{
  const s=state('盐 少许、胡椒粉 适量、香菜 若干')
  const old={...s.studio.prices[0],id:'盐少许',name:'盐少许',unit:'克',revision:2,unitPrice:1}
  s.studio.prices.push(old)
  s.studio.prices[1].unit='适量即可'
  assert.deepEqual(prices(s).map(p=>[p.name,p.unit,p.unitPrice]),[['盐','克',1],['胡椒粉','',null],['香菜','',null]])
  assert.throws(()=>updateStudio(s,'chef','/material',{...old,unit:'若干'}),e=>e===400)
  updateStudio(s,'chef','/material',{...old,unitPrice:2})
  assert.equal(prices(s)[0].unitPrice,2)
  assert.throws(()=>updateStudio(s,'chef','/material',old),e=>e===409)
  assert.throws(()=>privateData(s,'guest','/materials'),e=>e===403)
  const preview=await prepareRestore('chef','test',{mode:'merge',backup:privateData(s,'chef','/backup')})
  assert.equal(preview(s).invalid,0)
})
test('local framing tracks subject size and ignores corner marks',()=>{
  function region(size){
    const pixels=new Uint8ClampedArray(64*64*4)
    for(let y=0;y<64;y++)for(let x=0;x<64;x++)
      if((x-22)**2+(y-32)**2<size**2||x>59||y<5)pixels.set([240,70,0,255],4*(64*y+x))
    return subject(pixels)
  }
  assert.ok(region(6)[2]<region(17)[2])
  assert.ok(Math.abs(region(6)[0]-.35)<.04)
})
test('legacy container quantities merge with normalized priced names',()=>{
  const s=state('新鲜牛奶 2瓶、冰水 1杯')
  s.studio.prices=[{id:'牛奶1瓶',name:'牛奶 1瓶',unit:'瓶',unitPrice:3,baseQty:1,currency:'RM',revision:1}]
  assert.deepEqual(prices(s).map(p=>p.name),['牛奶'])
  const view=visible(structuredClone(s),'chef')
  assert.equal(view.menu[0].cost,'RM6.00')
  assert.equal(view.counts.pendingMaterials,0)
})
