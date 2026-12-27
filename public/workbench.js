import {events,normalize} from './quantities.js'
const date=day=>new Date(day*86400000).toISOString().slice(0,10)
const units=['克','g','kg','斤','ml','L','个','颗','勺','份','瓶','袋']
const unitList='<datalist id="units">'+units.map(u=>'<option>'+u+'</option>').join('')+'</datalist>'
export function workbench({state,esc,show,post,tell,select,modal}){
  const $=s=>modal.querySelector(s)
  const input=(key,label,value='',attrs='')=>`<label>${label}<input name="${key}" value="${esc(value)}" ${attrs}></label>`
  const num=(key,label,value,optional=false)=>input(key,label,value,`type="number" step="any" min="0" max="100000000" ${optional?'':'required'}`)
  const unit=v=>input('unit','单位',v,'list="units" maxlength="12" required')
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
  let prices=[],query='',status='全部'
  async function materials(){
    prices=await get('materials')
    if(!modal.open)return
    show(`<h2>物料价格单</h2><p>仅估算原料成本。单位不同且无法换算时保留待定。</p>
      <div class="pair">${input('search','搜索物料',query)}${select('status','定价状态',['全部','待定价','已定价'],status)}</div><div id="prices"></div>`)
    function list(){
      query=$('[name=search]').value
      status=$('[name=status]').value
      $('#prices').innerHTML=prices.map((p,i)=>{
        const priced=p.unitPrice!=null
        if(!normalize(p.name+p.id).includes(normalize(query))||status!=='全部'&&priced!==(status==='已定价'))return ''
        return `<div class="line"><b>${esc(p.name)}</b>${action('price:'+i,priced?p.currency+p.unitPrice+' / '+p.baseQty+p.unit:'待定价 · '+p.unit)}</div>`
      }).join('')||'<p>没有匹配的物料</p>'
    }
    $('[name=search]').oninput=list
    $('[name=status]').onchange=list
    list()
  }
  function price(p){
    show(`<h2>物料定价</h2>${action('materials','返回价格单')}<p>配料名 · ${esc(p.id)} · ${p.updatedAt?new Date(p.updatedAt).toLocaleDateString():'尚未定价'}</p>
    <form>${input('name','显示名称',p.name,'required maxlength="1000"')}
    <div class="pair">${num('baseQty','计价基准量',p.baseQty)}${unit(p.unit)}</div>
    <div class="pair">${num('unitPrice','价格（留空待定）',p.unitPrice,true)}${select('currency','币种',['RM','¥'],p.currency)}</div>
    ${input('note','备注',p.note,'maxlength="120"')}${submit('保存定价')}</form>${unitList}`)
    bind(b=>{
      if(!(Number(b.baseQty)>0))return tell('基准量须大于零')
      post('material',{...b,id:p.id,revision:p.revision,baseQty:+b.baseQty,unitPrice:b.unitPrice===''?null:+b.unitPrice},()=>tell('定价已保存'),next=>{if(next.role==='chef')run('materials')})
    })
  }
  function inventory(p={}){
    show(`<h2>冰箱库存</h2><p>余量不高于提醒值，或不足一份时，点餐页会提示。用完请填 0。</p>
      <form>${input('name','食材或调料',p.name,'required maxlength="60" list="ingredients" '+(p.id?'readonly':''))}
      <datalist id="ingredients">${[...new Set(state.menu.flatMap(d=>d.ingredientsList.map(i=>i.name)))].map(n=>'<option>'+esc(n)+'</option>').join('')}</datalist>
      <div class="pair">${num('qty','余量',p.qty)}${unit(p.unit||'克')}</div>
      ${num('min','提醒值',p.min??0)}${submit('保存库存')}</form>${unitList}
      <div class="tools">${state.stock.map((v,i)=>action('stock:'+i,(v.qty<=v.min?'⚠ ':'')+v.name+' '+v.qty+v.unit)).join('')}</div>`)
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
    show(`<h2>限定菜单</h2><form>${select('theme','主题',events,p.theme)}${input('title','横幅寄语',p.title,'maxlength="48"')}
      <h3>精选菜品</h3><p>选「日常」可关闭专题。</p>${choices(p.ids)}${submit('保存限定菜单')}</form>`)
    bind((b,f)=>post('festival',{...b,ids:ids(f),revision:p.revision}))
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
    show(`<h2>一周食谱</h2><div class="tools">${action('prev','上周')}${date(monday)}${action('next','下周')}</div>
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
    const readable=['# 瑶瑶小厨',data.exportedAt,'## 菜谱',...data.menu.map(d=>`### ${d.name}\n\n${d.ingredients}\n\n${d.steps}`),'## 订单',...data.orders.map(o=>'### #'+o.id+' · '+new Date(o.date).toLocaleDateString()+'\n\n'+o.items.map(i=>i.name+' × '+i.qty).join('、'))]
    const file=new Blob([format==='json'?json:readable.join('\n\n')+'\n\n## 完整记录\n\n'+json.split('\n').map(l=>'    '+l).join('\n')],{type:'text/plain;charset=utf-8'})
    const a=document.createElement('a')
    a.download='瑶瑶小厨-'+date(state.day)+'.'+format
    a.href=URL.createObjectURL(file)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  const actions={materials,price:i=>price(prices[i]),inventory,stock:i=>inventory(state.stock[i]),journal,festival,
    week,prev:()=>week(-7),next:()=>week(7),meal,saveWeek:()=>post('week',{id:monday,meals,revision},()=>tell('排期已同步'),next=>{
      state=next
      dirty=false
      week()
      $('#purchases').scrollIntoView?.({block:'start'})
    }),
    backup:()=>show('<h2>导出私人备份</h2><p>包含菜谱、订单、私房笔记和价格等私人数据。媒体只保留链接，请妥善保管。</p>'+action('json','下载 JSON')+action('md','下载 Markdown')),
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
