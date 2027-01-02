import {weekKey} from './state.js'
import {restoreView} from './studio.js'
import {events,normalize} from './quantities.js'
const date=day=>new Date(day*86400000).toISOString().slice(0,10)
import {units} from './recipe.js'
const unitList='<datalist id="units">'+units.map(u=>'<option>'+u+'</option>').join('')+'</datalist>'
export function workbench({state,matches,esc,show,post,tell,select,modal}){
  const $=s=>modal.querySelector(s)
  const input=(key,label,value='',attrs='')=>`<label>${label}<input name="${key}" value="${esc(value)}" ${attrs}></label>`
  const num=(key,label,value,optional=false)=>input(key,label,value,`type="number" step="any" min="0" max="100000000" ${optional?'':'required'}`)
  const unit=(v,required=true)=>input('unit','单位',v,'list="units" maxlength="12"'+(required?' required':''))
  const submit=label=>`<button class="primary">${label}</button>`
  const action=(key,label)=>`<button type="button" class="pill" data-work="${key}">${esc(label)}</button>`
  const choices=ids=>state.menu.filter(d=>d.active).map(d=>`<label><input type="checkbox" name="ids" value="${d.id}" ${ids.includes(d.id)?'checked':''}> ${esc(d.name)}</label>`).join('')
  const ids=form=>new FormData(form).getAll('ids').map(Number)
  function bind(callback){
    $('form').onsubmit=e=>{
      e.preventDefault()
      e.stopPropagation()
      callback(Object.fromEntries(new FormData(e.target)),e.target)
    }
  }
  async function get(path){
    const r=await fetch('/'+path,{cache:'no-store'})
    if(!r.ok)throw Error('读取失败，请重新登录')
    return r.json()
  }
  let prices=[],query='',status='全部',scope=null
  function pending(id){
    status='待定价'
    scope=state.menu.find(d=>d.id===id)?.unpriced?.map(normalize)
    show('<h2>正在读取待定价物料…</h2>')
    return materials()
  }
  async function materials(){
    prices=await get('materials')
    if(!modal.open)return
    show(`<h2>物料价格单</h2>${scope?action('allPrices','显示所有物料'):''}<p>仅估算原料成本。单位不同且无法换算时保留待定。</p>
      <div class="pair">${input('search','搜索物料',query)}${select('status','定价状态',['全部','待定价','已定价'],status)}</div><div id="prices"></div>`)
    function list(){
      query=$('[name=search]').value
      status=$('[name=status]').value
      $('#prices').innerHTML=prices.map((p,i)=>{
        if(scope&&!scope.includes(p.id)&&!scope.includes(normalize(p.name)))return ''
        const priced=p.unitPrice!=null
        if(!normalize(p.name).includes(normalize(query))||status!=='全部'&&priced!==(status==='已定价'))return ''
        return `<div class="line"><b>${esc(p.name)}</b>${action('price:'+i,priced?p.currency+p.unitPrice+' / '+p.baseQty+p.unit:p.unit?'待定价 · '+p.unit:'待定价')}</div>`
      }).join('')||'<p>没有匹配的物料，请核对是否已定价或需要调整单位</p>'
    }
    $('[name=search]').oninput=list
    $('[name=status]').onchange=list
    list()
  }
  function price(p){
    show(`<h2>物料定价</h2>${action('materials','返回价格单')}<p>配料名 · ${esc(p.name)} · ${p.updatedAt?new Date(p.updatedAt).toLocaleDateString():'尚未定价'}</p>
    <form>${input('name','显示名称',p.name,'required maxlength="1000"')}
    <div class="pair">${num('baseQty','计价基准量',p.baseQty)}${unit(p.unit,false)}</div>
    <div class="pair">${num('unitPrice','价格（留空待定）',p.unitPrice,true)}${select('currency','币种',['RM','¥'],p.currency)}</div>
    ${input('note','备注',p.note,'maxlength="120"')}${submit('保存定价')}</form>${unitList}`)
    bind(b=>{
      if(!(Number(b.baseQty)>0))return tell('基准量须大于零')
      if(b.unitPrice!==''&&!b.unit.trim())return tell('请先填写计价单位')
      post('material',{...b,id:p.id,revision:p.revision,baseQty:+b.baseQty,unitPrice:b.unitPrice===''?null:+b.unitPrice},()=>tell('定价已保存'),next=>{if(next.role==='chef')run('materials')})
    })
  }
  function inventory(p={}){
    show(`<h2>冰箱库存</h2><p>余量不高于提醒值，或不足一份时，点餐页会提示。用完请填 0。</p>
      <form>${input('name','食材或调料',p.name,'required maxlength="60" list="ingredients" '+(p.id?'readonly':''))}
      <datalist id="ingredients">${[...new Set(state.menu.flatMap(d=>d.ingredientsList.map(i=>i.name)))].map(n=>'<option>'+esc(n)+'</option>').join('')}</datalist>
      <div class="pair">${num('qty','余量',p.qty)}${unit(p.unit||'克')}</div>
      ${num('min','提醒值',p.min??0)}${submit('保存库存')}</form>${unitList}
      <div class="tools">${state.stock.map((v,i)=>action('stock:'+i,(v.qty<=v.min?'⚠ ':'')+v.name+' '+v.qty+v.unit)+(v.qty<=v.min?action('purchase:'+i,'加入采购 · '+v.name):'')).join('')}</div>`)
    bind(b=>{
      if(!p.id&&state.stock.some(v=>v.id===normalize(b.name)))return tell('已记录，请点下方食材修改')
      post('inventory',{...b,qty:+b.qty,min:+b.min,revision:p.revision||0})
    })
  }
  function journal(id){
    const n=state.journal.find(n=>n.id===id)
    show(`<h2>主厨私房笔记</h2><form><label>仅大厨可见 · ${esc(state.menu.find(d=>d.id===id)?.name)}<textarea rows="10" name="text" maxlength="3000" placeholder="这次的火候、盐量和她喜欢的口味…">${esc(n?.text)}</textarea></label>${submit('保存笔记')}</form>`)
    bind(b=>post('journal',{...b,id,revision:n?.revision||0}))
  }
  function festival(){
    const p=state.festival
    show(`<h2>限定菜单</h2>${action('dates','纪念日提醒')}<form>${select('theme','主题',events,p.theme)}${input('title','横幅寄语',p.title,'maxlength="48"')}
      <h3>精选菜品</h3><p>选「日常」可关闭专题。</p>
      <div class="pair">${input('search','搜索菜品','','placeholder="菜名、食材、拼音"')}<label>分类<select name="category"><option value="">全部</option>${state.catalog.categories.map(n=>'<option>'+esc(n)+'</option>').join('')}</select></label></div>
      <div id="selected"></div><div class="festivalList"></div>${submit('保存限定菜单')}</form>`)
    const chosen=new Set(p.ids.filter(id=>state.menu.some(d=>d.id===id&&d.active)))
    const list=$('.festivalList'),category=$('[name=category]'),search=$('[name=search]')
    function refresh(){
      const rows=state.menu.filter(d=>(!category.value||d.category===category.value)&&matches(d,search.value))
      const scroll=list.scrollTop
      list.innerHTML=rows.map((d,i)=>`${rows[i-1]?.category!==d.category?'<h4>'+esc(d.category)+'</h4>':''}
        <label><input type="checkbox" value="${d.id}" ${chosen.has(d.id)?'checked':''} ${d.active?'':'disabled'}>
        ${esc(d.name)} · ${esc(d.subCategory)} ${!d.active?'草稿':d.soldOut?'今日售罄':'已上架'}</label>`).join('')||'暂无匹配菜品'
      list.scrollTop=scroll
      $('#selected').innerHTML='已选 '+chosen.size+' 道 '+state.menu.filter(d=>chosen.has(d.id)).map(d=>`<button type="button" class="pill" value="${d.id}">${esc(d.name)} ×</button>`).join('')
    }
    list.onchange=e=>{
      const el=e.target
      if(el.checked)chosen.add(+el.value)
      else chosen.delete(+el.value)
      refresh()
    }
    $('#selected').onclick=e=>{if(e.target.matches('button')){chosen.delete(+e.target.value);refresh()}}
    search.oninput=category.onchange=refresh
    refresh()
    bind(b=>post('festival',{theme:b.theme,title:b.title,ids:[...chosen],revision:p.revision}))
  }
  let monday=state.day-(state.day+3)%7,meals,revision,dirty=false
  function week(shift=0,keep=false){
    if(!keep){
      if(dirty&&!confirm('离开将放弃本周未保存的修改，继续吗？'))return
      monday+=shift
      const w=state.weeks.find(v=>v.id===monday)
      meals=w?.meals.slice()||Array.from({length:21},()=>[])
      revision=w?.revision||0
      dirty=false
    }
    const w=state.weeks.find(v=>v.id===monday)
    const names=keys=>keys.map(id=>state.menu.find(d=>d.id===id)?.name).filter(Boolean).join('、')
    show(`<h2>一周食谱</h2>${action('vote','本周投票')}<div class="tools">${action('prev','上周')}${date(monday)}${action('next','下周')}</div>
      <p>点每餐选菜，保存后双方共享。排期不会自动下单。</p>
      ${w?.removed?'<p>已排除下架或删除的菜，请重新选菜。</p>':''}
      <div class="mealgrid">${meals.map((m,i)=>(i%3?'':'<b>'+date(monday+i/3).slice(5)+' 周'+'一二三四五六日'[i/3]+'</b>')+action('meal:'+i,'早午晚'[i%3]+' · '+(names(m)||'＋'))).join('')}</div>
      <button type="button" class="primary" data-work="saveWeek">保存并汇总采购</button>
      <h3 id="purchases">本周采购清单</h3>${dirty?'请先保存查看最新清单':w?.shopping.map(i=>'<p>'+esc(i.name)+' · '+esc(i.unknown?(i.raw+i.unit+' × '+i.total+' 份'):Number(i.total.toFixed(3))+i.unit)+'</p>').join('')||'还没有安排菜品'}`)
  }
  function meal(i){
    show(`<h2>${date(monday+Math.floor(i/3))} · ${'早午晚'[i%3]}餐</h2><form>${choices(meals[i])}${submit('确定选菜')}</form>`)
    bind((b,f)=>{meals[i]=ids(f);dirty=true;week(0,true)})
  }
  async function backup(format){
    const data=await get('backup')
    const json=JSON.stringify(data,null,2)
    const readable=['# 瑶瑶小厨',data.exportedAt,'## 菜谱',...data.menu.map(d=>`### ${d.name}\n\n${d.ingredients}\n\n${d.sauce?'酱汁 · '+d.sauce+'\n\n':''}${d.steps}`),'## 订单',...data.orders.map(o=>'### #'+o.id+' · '+new Date(o.date).toLocaleDateString()+'\n\n'+o.items.map(i=>i.name+' × '+i.qty).join('、'))]
    const file=new Blob([format==='json'?json:readable.join('\n\n')+'\n\n## 完整记录\n\n'+json.split('\n').map(l=>'    '+l).join('\n')],{type:'text/plain;charset=utf-8'})
    const a=document.createElement('a')
    a.download='瑶瑶小厨-'+date(state.day)+'.'+format
    a.href=URL.createObjectURL(file)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function dates(){
    const k=state.kitchen,days=k.milestones||[]
    show(`<h2>纪念日提醒</h2><p>按吉隆坡时间提前三天提醒大厨。</p>
      ${days.map((m,i)=>'<p>'+esc(m.label)+' · '+(m.year||'每年')+' / '+m.month+' / '+m.day+' '+action('removeDate:'+i,'移除')+'</p>').join('')}
      <form>${input('label','名称','','required maxlength="16"')}${input('date','日期','','type="date" required')}
      <label><input type="checkbox" name="yearly" checked> 每年重复</label>${submit('添加纪念日')}</form>`)
    bind(b=>{
      const [year,month,day]=b.date.split('-').map(Number)
      saveDays([...days,{id:crypto.randomUUID(),label:b.label,month,day,year,repeat:b.yearly?'yearly':'once'}])
    })
  }
  function saveDays(milestones){
    post('kitchen',{...state.kitchen,milestones},()=>tell('提醒已更新'),next=>{state=next;dates()})
  }
  async function vote(){
    const key=weekKey(monday)
    show('<h2>正在读取投票…</h2><div id="voteWait"></div>')
    const wait=$('#voteWait')
    const v=await get('vote?week='+key)
    if(!wait.isConnected)return
    const mine=v[state.role]?.dishIds.map(Number)||[]
    const names=ids=>ids.map(id=>esc(state.menu.find(d=>d.id===+id)?.name||'已下架')).join('、')
    if(v.reveal){
      const common=mine.filter(id=>v.guest.dishIds.includes(String(id))&&v.chef.dishIds.includes(String(id))&&state.menu.some(d=>d.id===id&&d.active))
      show(`<h2>本周投票 · 已揭晓</h2><p>宝贝 · ${names(v.guest.dishIds)}</p><p>大厨 · ${names(v.chef.dishIds)}</p>
      <p class="diet">都想吃 · ${names(common)||'暂时没有共同的在售菜品'}</p>
      ${common.length?'<form><label>选择餐位<select name="slot">'+meals.map((_,i)=>'<option value="'+i+'">'+date(monday+Math.floor(i/3))+' '+ '早午晚'[i%3]+'餐</option>').join('')+'</select></label>'+submit('一键写入一周食谱')+'</form>':''}
      ${action('backWeek','返回食谱')}`)
      if(common.length)bind(b=>{
        meals[b.slot]=[...new Set([...meals[b.slot],...common])]
        dirty=true
        actions.saveWeek()
      })
      return
    }
    show(`<h2>本周投票 · ${date(monday)}</h2><p>双方投完自动揭晓，每人选 1–3 道。${v.partnerVoted?'对方已投票':mine.length?'已投票，等待对方':'对方还没投票'}</p>
      ${action('vote','刷新结果')}${action('backWeek','返回食谱')}<form>${choices(mine)}${submit('提交投票')}</form>`)
    if(mine.length){
      const form=$('form')
      form.dataset.watchVote='1'
      form.addEventListener('sync',async()=>{
        try{
          const updated=await get('vote?week='+key)
          if(updated.reveal&&form.isConnected)await vote()
        }catch{ /* manual refresh remains available */ }
      })
    }
    bind((b,f)=>{
      const dishIds=ids(f).map(String)
      if(!dishIds.length||dishIds.length>3)return tell('请选择 1–3 道菜')
      post('vote',{weekKey:key,dishIds,revision:v.revision},()=>tell('已投票'),next=>{state=next;run('vote')})
    })
  }
  const actions={dates,removeDate:i=>saveDays(state.kitchen.milestones.filter((_,j)=>i!==j)),
    vote,backWeek:()=>week(0,true),pending,allPrices:()=>{scope=null;status='全部';return materials()},
    purchase:i=>post('buy',{names:[state.stock[i].name]},()=>tell('已加入采购清单')),
    restore:()=>restoreView({show,post,tell,modal}),materials,price:i=>price(prices[i]),inventory,stock:i=>inventory(state.stock[i]),journal,festival,
    week,prev:()=>week(-7),next:()=>week(7),meal,saveWeek:()=>post('week',{id:monday,meals,revision},()=>tell('排期已同步'),next=>{
      state=next
      dirty=false
      week()
      $('#purchases').scrollIntoView?.({block:'start'})
    }),
    backup:()=>show('<h2>导出私人备份</h2><p>包含菜谱、订单、私房笔记和价格等私人数据。媒体只保留链接，请妥善保管。</p>'+action('json','下载 JSON')+action('md','下载 Markdown')+action('restore','导入恢复')),
    json:()=>backup('json'),md:()=>backup('md')}
  async function run(key,i){
    try{
      if(key==='materials')show('<h2>正在读取物料…</h2>')
      await actions[key](i)
    }catch(e){tell(e.message)}
  }
  modal.onclick=e=>{
    const key=e.target.closest('[data-work]')?.dataset.work
    if(key){
      const [a,i]=key.split(':')
      run(a,i===undefined?undefined:+i)
    }
  }
  return run
}
