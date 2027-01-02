export const units='瓶|盒|听|桶|支|盘|碟|束|捆|棵|株|节|串|头|两|扎|小袋|大袋|小包|大包|小瓶|小盒|小碗|大碗|小杯|大杯|oz|lb|公斤|千克|毫升|克|升|斤|个|颗|片|碗|勺|把|只|根|块|杯|枚|匙|条|小勺|大勺|汤匙|茶匙|瓣|粒|滴|袋|罐|包|张|朵|段|撮|份|kg|g|ml|L'.split('|')
const quantity=new RegExp(String.raw`^(.+?)\s*(\d+(?:[./]\d+)?(?:[-~到]\d+)?|半|[一二两三四五六七八九十]+)\s*(${units.join('|')})$`,'i')
const vague=/(?:少许|适量|一点|若干|按需|酌情)(?:即可)?/g
const fuzzyEnd=new RegExp(`^(.+?)\\s*(${vague.source})$`)
export const cleanPrice=value=>value.replace(vague,'').trim()

export function ingredient(line){
  const fuzzy=line.match(fuzzyEnd)
  if(fuzzy)return {name:fuzzy[1].trim(),amount:fuzzy[2],unit:''}
  const parts=line.match(quantity)
  return parts?{name:parts[1].trim(),amount:parts[2],unit:parts[3]}:{name:line,amount:'',unit:''}
}

// Keep editable text as the canonical representation for legacy menus and prep.
export function recipe({ingredients='',steps=''}){
  const ingredientsList=ingredients.split(/[、，,；;\n]/).map(t=>t.trim()).filter(Boolean).map(ingredient)
  const stepsList=steps.split('\n').map(t=>t.trim()).filter(Boolean).map((text,i)=>{
    const time=text.match(/(\d+)\s*分钟/)
    return {stepNo:i+1,text,...(time?{durationMin:Number(time[1])}:{})}
  })
  const missing=ingredientsList.filter(i=>!i.amount).map(i=>i.name+'的用量')
  if(!ingredientsList.length)missing.push('配料与用量')
  if(!stepsList.length)missing.push('制作步骤')
  return {ingredientsList,stepsList,missing,recipeStatus:missing.length?'incomplete':'complete'}
}
export function similar(a,b){
  const clean=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  a=clean(a);b=clean(b)
  if(!a||!b)return false
  if(a===b)return true
  const pairs=t=>new Set(Array.from(t.slice(1),(_,i)=>t.slice(i,i+2)))
  const x=pairs(a),y=pairs(b)
  return Math.min(a.length,b.length)>=3 && (a.includes(b)||b.includes(a)||
    2*[...x].filter(p=>y.has(p)).length/(x.size+y.size)>=.7)
}
