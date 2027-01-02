import {nearest,route} from './state.js'
import {deductionRows} from './quantities.js'
import {remembered} from './options.js'
import {poster} from './insights.js'
import {reminder,deduction,planView} from './views/chef.js'
import {card} from './views/menu.js'
import {progress} from './views/orders.js'
import {adminRow} from './views/manage.js'
import {videoForm} from './views/import.js'
import {scaled,events,presets,difficulty} from './quantities.js'
import {workbench} from './workbench.js'
import {extract} from './video.js'
import {coupons,ratings,wishStates,heat,due} from './options.js'
import {maxPhotos} from './import-limits.js'
import {readShare,noteUrl,rememberNote,pendingNote,forgetNote} from './note-return.js'
import {charts,insights,ring,soundChoice} from './insights.js'
import {recipe,similar} from './recipe.js'
import {coverEditor,compress,upload,encode,encodeCanvas} from './photo.js?v=dish-cover'
import {readDraft,saveDraft} from './draft.js'
import {modes,scenes,spice,portions,avoid} from './options.js'
const $=s=>document.querySelector(s), modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 bell:'M4 17c4-4-1-13 8-13s4 9 8 13H4M10 20q2 3 4 0M12 2v2',
 dice:'M3 9l9-5 9 5v9l-9 4-9-4ZM3 9l9 4 9-4M12 13v9M7 14v.5m9 2v.5m2-4v.5M11 8h1M4 2v3M2.5 3.5h3',
 fridge:'M5 2h12q2 0 2 2v16q0 2-2 2H5q-2 0-2-2V4q0-2 2-2M3 10h16M6 6v2m0 5v3M16 16q-4-4-5 0t4 5q5 1 5-4 0-4-4-1M16 15q0-3 2-3',
 wish:'M5 2h15v20H5zM3 6h4m-4 6h4m-4 6h4M13 16l-3-4c-2-4 2-5 3-2 2-3 6-2 4 2z',
 calendar:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
 chef:'M6 14C0 14 1 5 7 6q5-8 10 0c6-1 7 8 1 8v7H6zM6 17h12m-8-3v-3m4 3v-3',
 stats:'M3 20V9h4v11zM10 20V4h4v16zM17 20v-7h4v7z',
 box:'M2 8l10-5 10 5-10 5zM2 8v9l10 5 10-5V8M12 13v9M7 6l10 5',
 tag:'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 folder:'M2 6h8l2 2h10v12H2zM2 11h20',
 photo:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M17 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 link:'M10 7l3-3c5-5 12 2 7 7l-3 3M7 10l-3 3c-5 5 2 12 7 7l3-3M8 16l8-8',
 video:'M2 5h13v14H2zM15 10l7-4v12l-7-4M7 9l4 3-4 3z',
 tiles:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 sort:'M5 3v18l-3-4m3 4 3-4M11 5h10m-10 7h7m-7 7h4',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 broom:'M20 2L10 12M8 10l6 6-4 6H2l3-9zM5 13l6 6',
 spark:'M11 3q0 8 8 9-8 1-8 9-1-8-9-9 8-1 9-9M19 2v5m-2.5-2.5h5M4 18v4m-2-2h4',
 notice:'M3 9h5l11-5v16l-11-5H3zM8 9v6m-3 0 2 6h3l-2-6M22 10v4',

 cat:'M3 12V3l6 4q3-1 6 0l6-4v10q0 8-9 8t-9-9 M8 12v1m8-1v1m-5 3q1 1 2 0',
 heart:'M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 bag:'M4 7h16l1 14H3ZM8 9V6a4 4 0 0 1 8 0v3',
 order:'M6 4H4v18h16V4h-2 M8 2h8v4H8ZM8 11h8m-8 5h6',
 food:'M2 13h20M3 13q2 8 9 8t9-8M7 9q-2-2 0-5m5 5q-2-2 0-7m5 7q-2-2 0-5',
 down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18 18 6',plus:'M4 12h16M12 4v16',minus:'M4 12h16'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const button=(act,title,cls='',label='')=>`<button type="button" data-act="${act}" class="${cls}" ${label?'aria-label="'+esc(label)+'"':''}>${title}</button>`
const managing=()=>chef||(page==='manage'&&state.manage)
const proxyMedia=(url,d,kind='image',idx=0)=>{
  if(!url)return ''
  if(url.startsWith('/media/'))return url
  const q=new URLSearchParams({url})
  if(d?.id){q.set('dish',d.id);q.set('kind',kind);q.set('idx',idx)}
  return '/media/proxy?'+q
}
const coverSrc=d=>d.coverUrl||(d.pic===null?"/empty.svg":null)||(!d.builtin&&d.images?.[0]?proxyMedia(d.images[0],d,'image',0):'/'+d.pic+'.webp')
const pic=d=>`<img loading="lazy" class="${d.coverUrl||d.images?.[0]?'real':''}" src="${esc(coverSrc(d))}" data-fallback="${d.pic===null?'/empty.svg':'/'+d.pic+'.webp'}" alt="">`
const kitty='<img class="kitty" src="/kitty.webp" alt="Hello Kitty">'
const signature='<div class="signature">Made with love by WTW for CYM ♡</div>'
const phases={pending:'待接单',preparing:'备菜中',cooking:'制作中',ready:'已做好 · 待收餐',
  completed:'已完成',reviewed:'已完成 · 已评价',cancelled:'已取消',rejected:'已拒单'}
let state={},chef=false,page='menu',cat='全部',cart={},note='',timer,busy=false,editing,key,seq=0
function tell(msg){
  ;(modal.open?modal:document.body).append($("#toast"))
  $('#toast').textContent=msg
  clearTimeout(timer)
  timer=setTimeout(()=>$('#toast').textContent='',2800)
}
function show(html){
  document.body.append($("#toast"))
  modal.innerHTML=button('close',icon('close'),'close','关闭')+html
  if(!modal.open)modal.showModal()
  modal.insertAdjacentHTML('beforeend','<div id="dialogClock"></div>')
  for(const parent of modal.querySelectorAll(':is(#dish,.draft) select[name=category]')){
    const form=parent.form,child=form.elements.subCategory
    const reset=()=>{
      child.innerHTML=categoryOptions(childrenOf(form.elements.newCategory.disabled?parent.value:form.elements.newCategory.value.trim()),'',true)
      form.elements.newSubCategory.disabled=true
      form.elements.newSubCategory.value=''
    }
    for(const picker of [parent,child]){
      picker.onchange=()=>{
        const input=picker.nextElementSibling
        input.disabled=!picker.selectedOptions[0].hasAttribute('data-new')
        input.value=''
        if(picker===parent)reset()
        if(!input.disabled)input.focus()
      }
    }
    form.elements.newCategory.oninput=reset
  }
  modal.scrollTop=0
}
let launch=new URLSearchParams(location.search),served=null
function bench(key,id){
  return workbench({state,matches,esc,show,post,tell,select,modal})(key,id)
}
function shortcut(q){
  if(q.get('filter')==='incomplete'&&!q.has('tab'))q.set('tab','manage')
  const r=route(q,chef)
  if(r.denied)tell('该页面仅限大厨使用')
  page=r.page
  if(page==='prep')prepOpen=true
  if(q.get('filter')==='incomplete'&&managingPage())listing='待补全'
  if(page==='manage'&&!state.manage)return refresh(true)
  render()
  if(r.open==='week'||r.open==='inventory')return bench(r.open)
  if(r.open==='materials')return bench(q.get('filter')==='pending'?'pending':'materials',Number(q.get('dish')))
  if(r.open==='wishes')wishes()
  if(r.open==='spin')spin()
  if(r.open==='fridge')fridge()
}
function managingPage(){return page==='manage'||(chef&&page==='menu')}
if(launch.has('resetNote')){forgetNote();history.replaceState(null,'',location.pathname)}
let directImport=new URLSearchParams(location.search).get('import')==='xhs'
let safariShare=directImport?readShare(location.hash):null
if(safariShare)window.history.replaceState(null,'',location.pathname+location.search)
async function refresh(force=false){
  const request=++seq,manage=page==='manage'
  force=force||manage!==state.manage
  try{
    const response=await fetch('/state?manage='+(page==='manage'?1:0)+(!force&&state.role?'&v='+state.version+'&day='+state.day+'&role='+state.role:''))
    if(response.status===204){$('#offline').hidden=true;return}
    if(!response.ok)throw Error()
    const next=await response.json()
    next.manage=manage
    if(request!==seq)return
    $('#offline').hidden=true
    if(!force&&next.role===state.role&&next.version===state.version&&next.day===state.day)return
    const resume=!state.role&&next.role?pendingNote(next.role):null
    if(next.role!==state.role){
      modal.close();served=null
      adminQuery='';listing='全部';queue=0;clearDraft();sub='';specialOnly=false;cat='全部';prepOpen=false
      if(next.role==='guest'){
        const draft=readDraft()
        if(draft)({cart,note,key,custom,scene,when,coupon=''}=draft)
      }
      chef=next.role==='chef'
      filter={query:'',time:'全部用时',heat:[]};alarms=[]
      page=chef||new URLSearchParams(location.search).has('orders')?'orders':'menu'
    }
    const wasClosed=closed()
    const changedProfile=state.profile?.revision!==next.profile?.revision
    if(next.role==='chef'&&state.role==='chef'&&next.orders[0]?.id>(state.orders[0]?.id||0)&&!document.hidden){
      tell('有新订单啦')
      ring(soundChoice()).catch(()=>{})
    }
    state=next
    if(modal.open&&state.role)modal.querySelector("[data-watch-vote]")?.dispatchEvent(new Event("sync"))
    if(next.role==='guest'&&key&&next.orders.some(o=>o.key===key)){
      clearDraft();persist();modal.close();page='orders'
    }
    for(const id in cart)if(!state.menu?.some(d=>d.id==id&&d.active&&!d.soldOut)){
      delete cart[id];delete custom[id];key=null;persist();if(cartOpen()||$('#taste'))modal.close();tell('菜品已售罄或下架，餐袋已更新')
    }
    render()
    if(next.role&&launch){
      const q=launch
      launch=null
      if(!resume&&!directImport&&(q.has('tab')||q.has('action')||q.get('filter')==='incomplete')){
        history.replaceState(null,'',location.pathname)
        return shortcut(q)
      }
    }
    if(resume||(directImport&&next.role)){
      if(directImport){
        directImport=false
        window.history.replaceState(null,'',location.pathname)
      }
      if(safariShare){
        forgetNote()
        importer(!safariShare.url,safariShare.url||'',false,safariShare)
        safariShare=null
      }else if(!resume)importer(true)
      else {try{importer(false,resume.url,resume.ai,{text:resume.text,warning:'已恢复原笔记，请粘贴正文或选择截图。如之前选过照片，请重新选择。'})}catch{forgetNote();modal.close();render();return}}
      page=chef?'menu':'manage'
      if(!chef)return refresh(true)
      render()
    }
    if(cartOpen()&&(changedProfile||wasClosed!==closed()))bag()
  }catch(e){
    $('#offline').hidden=false
    if(!$('#root').children.length)$('#root').innerHTML='<main><p>页面未能恢复</p><a href="/?resetNote=1">清除导入暂存并重试</a></main>'
    console.error(e)
  }
}
async function post(path,data={},after=()=>{},reopen){
  if(busy)return
  busy=true
  try{
    const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    if(!r.ok){
      tell(({401:path==='login'?'账号或密码不正确':'请重新登录',503:'厨房尚未配置登录密码',423:'厨房已打烊，餐袋已保留',422:path==='review/reply'?'私房笔记过长，请取消同步或精简笔记':path==='dish'?'请补全配料和步骤或取消上架':'请重新选择未来的就餐时间',410:'菜品今日已售罄',412:'该分类仍有菜品，请先移走',409:'内容已更新，请重新打开',429:'请稍后再试'})[r.status]||'操作失败，请检查填写内容')
    }else{modal.close();after(await r.json())}
    await refresh(true)
    if(r.ok&&state.role&&!modal.open)reopen?.(state)
  }catch{tell('网络异常，请重试')}
  finally{busy=false}
}
const chosen=()=>state.menu.filter(d=>d.active&&!d.soldOut&&cart[d.id])
function step(d){
  if(d.soldOut)return '<mark>今日售罄</mark>'
  const n=cart[d.id]
  return `<div class="step">${n?button('minus:'+d.id,icon('minus'),'round light','减少'+d.name)+n:''}${button('plus:'+d.id,icon('plus'),'round','添加'+d.name)}</div>`
}
let listing='全部',adminQuery='',queue=0
const listingStates=['全部','已上架','草稿','售罄']
const listingState=d=>!d.active?'草稿':d.soldOut?'售罄':'已上架'
function matches(d,value){
  const words=[d.keywords||d.name,d.category,d.subCategory].join(' ').toLowerCase()
  return value.toLowerCase().trim().split(/\s+/).every(q=>words.includes(q)||[...q].reduce((pos,ch)=>pos<0?-1:words.indexOf(ch,pos)+1||-1,0)>0)
}
function adminList(){
  const rows=state.menu.filter(d=>matches(d,adminQuery))
  const tabs=listingStates.map((s,i)=>button('listing:'+i,s+' '+(i?rows.filter(d=>listingState(d)===s).length:rows.length),s===listing?'active':'')).join('')
  const shown=rows.filter(d=>listing==='待补全'?d.recipeStatus!=='complete':listing==='全部'||listingState(d)===listing)
  const badge=state.counts.incompleteDishes?button('incomplete','待补全 '+state.counts.incompleteDishes,'todo '+(listing==='待补全'?'active':'')):''
  return `<div class="statusTabs">${tabs}${badge}</div><div class="adminTools">
    ${button('arrange',icon('sort')+'分类排序')+button('classify',icon('tiles')+'批量分类')+button('trash',icon('trash')+'回收站')}
    ${state.cloud&&chef?button('cleanup',icon('broom'),'','清理预览图'):''}</div>
    <div class="rows">${shown.map(d=>adminRow(d,{esc,button,pic})).join('')||'<center>暂无符合条件的菜品</center>'}</div>`
}
function admin(){
  return `<div class="adminTitle"><h2>菜品管理</h2><small>共 ${state.menu.length} 道菜</small></div>
    <div class="adminSearch">${finder(true)}${button('edit',icon('plus')+'新增','new')}</div>
    <h3 class="groupTitle">${icon('spark')}智能导入</h3>
    <div class="importTiles">${tiles([['import','photo','图片 / 正文','拍照或粘贴文字'],['link','link','小红书链接','导入笔记'],['video','video','视频识别','提取菜谱']])}</div>
    <div id="adminList">${adminList()}</div>`
}
function tiles(entries){
  return entries.map(([act,k,label,hint])=>button(act,icon(k)+'<b>'+label+'</b>'+(hint?'<small>'+hint+'</small>':''))).join('')
}
const mini=(act,text)=>button(act,text,'pill')
const dishById=id=>state.menu.find(d=>d.id===id)
const orderById=id=>state.orders.find(o=>o.id===id)
const available=d=>d?.active&&!d.soldOut
let filter={query:'',time:'全部用时',heat:[]},coupon='',draw=[],suggestions=[]
let sub='',specialOnly=false,detailList=[]
const childrenOf=name=>state.catalog?.tree?.find(t=>t.name===name)?.children||[]
function costLabel(d){
  const pending=d.pending?'含 '+d.pending+' 项待定价':''
  return `<small class="cost">${esc([d.cost?'参考成本约 '+d.cost:'',pending].filter(Boolean).join(' · '))}</small>
    ${d.low?.length?'<mark class="warn">库存不足 · '+esc(d.low.join('、'))+'</mark>':''}
    ${chef&&d.unpriced?.length?'<small>请核对价格与单位 · '+esc(d.unpriced.join('、'))+'</small>':''}`
}
function balance(items){
  const hints=[]
  const meat=d=>/肉|鸡腿|鸡翅|牛|排骨|鱼|虾|海鲜|肉禽|鸭/.test(d.name+d.subCategory+d.tags)
  if(items.length>=2&&items.every(meat))hints.push('这餐都是荤菜，要不要加一道时蔬或清汤？')
  if(items.length>=2&&items.every(d=>d.heat&&d.heat!=='不辣'))hints.push('每道都带辣，可以配一道清淡的菜。')
  if(items.some(d=>d.low?.length))hints.push('库存可能不够 · '+[...new Set(items.flatMap(d=>d.low||[]))].join('、'))
  return hints.map(t=>'<p class="warn">'+esc(t)+'</p>').join('')
}
function banner(){
  const f=state.festival
  if(!f||f.theme==='日常'||managing()||page!=='menu')return ''
  return `<div class="celebrate theme${events.indexOf(f.theme)}"><b>${esc(f.theme)}限定 ♡</b> ${esc(f.title)}
    ${f.ids.some(id=>dishById(id)?.active)?mini('limited',specialOnly?'全部菜单':'只看限定'):''}</div>`
}
function childRow(box,name='',from=null){
  const el=document.createElement('div')
  el.className='sortRow'
  el.dataset.from=from||''
  el.innerHTML=button('grip','⠿','grip')+`<input placeholder="子类名称" aria-label="子类名称" maxlength="12" required value="${esc(name)}">`+button('dropGroup','×')+button('up','↑')+button('down','↓')
  box.append(el)
  if(!name)el.querySelector('input').focus()
}
function usePresets(){
  for(const [name,children] of Object.entries(presets)){
    const find=()=>[...$('#groups').children].find(el=>el.querySelector('input').value.trim()===name)
    if(!find())sortRow(name,true)
    const box=find().querySelector('.branches')
    for(const child of children)if(![...box.querySelectorAll('input')].some(el=>el.value===child))childRow(box,child)
  }
  tell('已合并预设，可调整后保存')
}
function match(d){
  if(sub&&page!=='likes'&&d.subCategory!==sub)return false
  if(specialOnly&&page==='menu'&&!managing()&&!state.festival.ids.includes(d.id))return false
  return matches(d,filter.query)&&(!filter.heat.length||filter.heat.includes(d.heat))&&
    (filter.time==='全部用时'||(filter.time==='慢炖 30 分钟以上'?d.time>30:d.time<=parseInt(filter.time)))
}
function workspace(){
  const waiting=state.orders.filter(o=>o.status===0).length
  const cooking=state.orders.filter(o=>o.status===1).length
  const prep=state.shopping.filter(i=>!i.ready).length
  const low=state.counts.lowStock
  const cards=[['queue:1','待接单',waiting,'待处理订单'],['queue:2','制作中',cooking,'含备菜中'],['prep','待备料',prep,'食材清单'],['inventory','低库存',low,'余量提醒']]
  return `${reminder(state,esc,mini)}<div class="kitchen deskNote">${button('settings',icon('notice')+esc(state.kitchen.announcement||'今天也要用心做菜呀～'),'','设置营业状态和公告')}</div>
    <div class="metrics">${cards.map(([a,t,n,h])=>button(a,'<b>'+t+'</b><strong>'+n+'</strong><small>'+h+'</small>')).join('')}</div>
    <div class="deskBox"><h3 class="groupTitle">${icon('chef')}厨房管理</h3><div class="deskTiles">${state.counts.pendingMaterials?button('pending',state.counts.pendingMaterials,'todo','待定价物料'):''}${tiles([['materials','order','价格单'],['inventory','box','库存'],['festival','tag','限定'],['backup','folder','备份']])}</div></div>`
}
function tickets(){
  const active=state.orders.filter(o=>o.status<2||o.phase==='ready')
  const history=state.orders.filter(o=>o.status>2||o.phase==='completed'||o.phase==='reviewed')
  const label=queue===1?'待接单':queue===2?'制作中':'进行中订单'
  const rows=queue?active.filter(o=>o.status===queue-1):active
  const none='<center>'+kitty+'<p>暂时没有订单</p></center>'
  return `${chef?workspace():'<div class="tools">'+mini('wishes','心愿单')+mini('week','一周食谱')+(state.cloud?mini('notifications','锁屏通知'):'')+'</div>'}
    <div id="queue" class="title"><h3>${label} (${rows.length})</h3>${queue?mini('queue:0','查看全部'):chef?mini('wishes','心愿单'):''}</div>
    ${rows.map(order).join('')||(!history.length||queue?none:'<small>没有进行中的订单</small>')}
    ${!queue&&history.length?'<h3>历史订单</h3>'+history.map(order).join(''):''}`
}
function finder(adminMode=false){
  const filtered=filter.heat.length||filter.time!=='全部用时'
  return `<div class="search19">${icon('search')}<input type="search" id="query" placeholder="搜菜名、食材、拼音" aria-label="搜索菜品" value="${esc(adminMode?adminQuery:filter.query)}">
    ${adminMode?'':button('filters',icon('sliders'),filtered?'filtered':'','筛选菜品')}</div>`
}
function menuView(){
  const menu=state.menu.filter(d=>d.active)
  const cats=['全部',...state.catalog.categories.filter(c=>menu.some(d=>d.category===c))]
  if(!cats.includes(cat))cat='全部'
  const children=childrenOf(cat)
  if(!children.includes(sub))sub=''
  if(!state.festival?.ids.some(id=>dishById(id)?.active)||state.festival.theme==='日常')specialOnly=false
  const items=menu.filter(d=>page==='likes'?state.favorites.includes(d.id):cat==='全部'||d.category===cat)
  const notice=state.kitchen.announcement||(closed()?'暂停接单，餐袋已保留':'瑶瑶公主想要吃什么？')
  return `${page==='menu'?button('announcement',icon('notice')+'<b>'+esc(notice)+'</b>','notice'):''}
    ${banner()}${finder()}
    ${page==='menu'?`<div class="shortcuts">${tiles([['spin','dice','随便点'],['fridge','fridge','清冰箱'],['wishes','wish','心愿单'],['week','calendar','一周食谱']])}</div>
    <div class="cats">${cats.map((c,i)=>button('cat:'+i,esc(c),c===cat?'on':'')).join('')}</div>
    ${children.length?'<div class="cats narrow">'+['',...children].map((n,i)=>button('sub:'+i,esc(n||'全部细分'),n===sub?'on':'')).join('')+'</div>':''}`:''}
    <div class="grid">${items.filter(match).map(d=>card(d,{state,esc,pic,button,icon,step})).join('')||'<center>'+kitty+'<p>没有符合条件的菜品</p></center>'}</div>
    <div class="footnote">* 仅含已定价食材，详情可查看待定项。${signature}</div>`
}
function shell(){
  const tabs=chef?[['orders','chef','接单台'],['menu','food','菜品'],['prep','box','备料'],['insights','stats','统计']]:
    [['menu','food','菜单'],['likes','heart','收藏'],['orders','order','订单'],['calendar','calendar','日历']]
  const management=page==='manage'||chef&&page==='menu'
  const title=management?'瑶瑶小厨':({menu:'瑶瑶小厨',likes:'我的收藏',orders:chef?'大厨工作台':'我的订单',prep:'备料清单',calendar:'干饭日历',insights:'厨房统计'})[page]
  const nav=tabs.map(([p,k,t])=>button(p,icon(k)+t,page===p||page==='manage'&&p==='menu'?'on':'')).join('')
  const count=Object.values(cart).reduce((a,b)=>a+b,0)
  const kitchen=state.kitchen
  const status=chef?button('toggleMode',esc(kitchen.mode),'mode','切换营业或打烊'):'<b class="mode">'+esc(kitchen.mode)+'</b>'
  const bell=chef?button(state.cloud?'notifications':'sounds',icon('bell'),state.orders.some(o=>o.status===0)?'alert':'','通知设置'):''
  const actions=!chef&&page==='menu'?button('manage',icon('tiles'),'','菜品管理'):page==='manage'?button('menu','返回菜单','back'):''
  const pageBody=management?admin():page==='orders'?tickets():page==='prep'?'<div class="tools">'+mini('timeline','多菜并做')+mini('inventory','冰箱库存')+mini('week','一周食谱')+mini('fridge','清冰箱')+'</div>'+shoppingPanel():
    page==='calendar'||page==='insights'?'<div class="report"></div>':menuView()
  return `<header class="top19"><div><strong><img class="brand" src="/192.png" alt="">${title}</strong>
    <div class="topActions ${closed()?'rest':''}">${page==='menu'&&!chef||chef&&page==='orders'?status:''}${actions}${bell}
    ${button('profile',current().avatar?avatar():'<img src="/kitty.webp" alt="">','user19','个人资料 · '+current().nickname)}</div></div></header>
    <main class="v19 ${management?'management':page}"><div id="alarms"></div>${pageBody}</main>
    ${count&&!managing()?button('bag',icon('bag')+'已选 '+count+' 份<b>查看餐袋 ›</b>','basket'):''}
    <nav class="dock" aria-label="主导航">${nav}</nav>`
}
function filters(){
  show(`<h2>筛选菜品</h2><form id="filters">${select('time','用时',['全部用时','15 分钟以内','30 分钟以内','慢炖 30 分钟以上'],filter.time)}
    辣度 · 可多选<div class="checks">${heat.map(v=>`<label><input type="checkbox" name="heat" value="${v}" ${filter.heat.includes(v)?'checked':''}>${v}</label>`).join('')}</div>
    <button class="primary">查看结果</button>${mini('resetFilter','清除筛选')}</form>`)
}
function spin(n=1){
  const pool=state.menu.filter(d=>available(d)&&match(d)&&(cat==='全部'||d.category===cat))
  draw=[]
  while(pool.length&&draw.length<n)draw.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0])
  show(`<h2>今天吃什么？</h2><div class="wheel">♡</div>
    ${draw.map(d=>`<div class="line">${pic(d)}<b>${esc(d.name)}</b>${d.time} 分钟</div>`).join('')||'暂无符合条件的菜品'}
    <div class="tools">${[1,2,3].map(i=>mini('spin:'+i,'抽 '+i+' 道')).join('')}</div>
    ${!chef&&draw.length?button('drawBag','加入餐袋','primary'):''}`)
}
function refill(items,reorder=false){
  if(chef)return
  const valid=items.filter(i=>available(dishById(i.id)))
  if(!valid.length)return tell('目前没有可加购的菜品')
  if(reorder&&chosen().length&&!confirm('用此订单替换当前餐袋？'))return
  if(reorder)clearDraft()
  const repeated=new Set()
  let warn=false
  for(const item of valid){
    if(!reorder&&!cart[item.id])custom[item.id]=remembered(state,dishById(item.id))
    cart[item.id]=Math.min(20,(cart[item.id]||0)+(item.qty||1))
    if(reorder&&repeated.has(item.id))warn=true
    if(reorder&&item.options&&!repeated.has(item.id))custom[item.id]=item.options
    repeated.add(item.id)
  }
  key=null;persist();render();bag()
  if(warn)tell('重复菜品已合并，沿用首份口味，请核对份数')
  else if(valid.length!==items.length)tell('已跳过下架或售罄的菜品')
}
function fridge(){
  show(`<h2>清冰箱</h2><form id="fridge"><label>手边有什么？<textarea name="text" maxlength="400" required placeholder="鸡蛋、番茄、面条"></textarea></label>
    ${state.ai?'<label><input type="checkbox" name="ai"> 用 Gemini 匹配同义食材，向 Google 发送输入和菜单食材名称</label>':''}
    <button class="primary">看看能做什么</button></form><div id="matches"></div>`)
}
async function api(path,data){
  const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  if(!r.ok)throw Error('请求失败，请重试')
  const json=await r.json()
  if(json.error)throw Error('操作失败，请刷新后重试')
  return json
}
async function recommend(b){
  const target=$('#matches')
  target.textContent='正在比对菜单…'
  const result=await api('suggest',{text:b.text,ai:!!b.ai})
  if(!target.isConnected)return
  suggestions=result.rows.filter(r=>available(dishById(r.id)))
  target.innerHTML=`<p>${result.ai?'Gemini 语义匹配':'按食材名称匹配'} · 请核对实际用量和忌口</p>`+
    (suggestions.map((row,i)=>{
      const d=dishById(row.id)
      return `<section><b>${esc(d.name)} · ${Math.round(row.score*100)}%</b><p>${row.total?'缺 '+esc(row.missing.join('、'))+(row.total>2?' 等 '+row.total+' 种':''):'食材齐全'}</p><div class="tools">
        ${chef?'':mini('suggestBag:'+i,'加入餐袋')}${row.total?mini('buy:'+i,'采购列出的食材'):''}</div></section>`
    }).join('')||'没有匹配，换些食材再试')
}
function orderExtras(o){
  const id=o.id,btn=(act,title)=>mini(act+':'+id,title)
  let actions=''
  if(o.status===0&&!chef)actions=btn('cancel','取消订单')
  if(o.status===1){
    if(!chef){
      if(!o.extra)actions+=btn('extra','申请加菜')
      actions+=`<button class="pill" data-act="nudge:${id}" data-until="${Math.max(due(o),(o.nudgedAt||0)+300000)}">轻轻催一下</button>`
    }else{
      if(o.extra)actions+=['merge','split','decline'].map((a,i)=>mini(a+':'+id+':'+o.extra.request,['合并','另立新单','婉拒'][i])).join('')
      else if(!o.preparing&&state.media)actions+=btn('serve','拍照出餐')
    }
  }
  if(o.status===2&&!chef)actions=btn('again','再来一单')+(o.phase==='completed'?btn('review','评价'): '')
  return `${o.coupon?'<em>'+esc(o.coupon)+'</em>':''}
    ${o.reason?'<p>拒单原因 · '+esc(o.reason)+'</p>':''}
    ${o.nudgedAt&&o.status===1?'<p class="warn">已催单 · '+new Date(o.nudgedAt).toLocaleTimeString()+'</p>':''}
    ${o.extra?`<p class="diet">申请加菜 · ${esc(o.extra.name)} × ${o.extra.qty} · ${esc(preference(o.extra.options))}</p>`:esc(o.extraResult)}
    ${o.servedPhoto?`<img class="served" loading="lazy" alt="出餐实拍" src="${esc(o.servedPhoto)}">`:''}
    ${o.review?'<p>用餐反馈 · '+esc(o.review.rating)+' '+esc(o.review.comment)+'</p>':''}
    ${o.review?.reply?'<p class="diet">大厨回复 · '+esc(o.review.reply)+'</p>':''}
    ${chef&&o.review?mini('reply:'+id,o.review.reply?'编辑回复':'回复评价'):''}
    <div class="tools">${actions}</div>`
}
function specialForm(action,id,heading,html){
  show(`<h2>${heading}</h2><form id="special" data-id="${id}" data-kind="${action}">${html}<button class="primary">确认提交</button></form>`)
}
function wishes(){
  show(`<h2>想吃清单</h2>${chef?'':mini('newWish','＋ 许个愿')}
    ${(state.wishes||[]).map(w=>`<section><footer><b>${esc(w.name)}</b><mark>${esc(w.status)}</mark></footer><p>${esc(w.reason)}</p>
      ${w.image?`<img class="served" loading="lazy" alt="参考图" src="${esc(w.image)}">`:''}
      ${w.reply?'<p>大厨回复 · '+esc(w.reply)+'</p>':''}
      ${chef?mini('plan:'+w.id,'安排与回复')+(w.dishId?'<small>已转菜品 #'+w.dishId+'</small>':w.status==='安排中'?mini('wishDish:'+w.id,'转为菜谱草稿'):''):''}</section>`).join('')||'<p>暂时没有心愿</p>'}`)
}
const uploadField=(label,required=false)=>state.media?`<label>${label}<input type="file" name="photo" accept="image/*" ${required?'required':''}></label>`:''
async function submitSpecial(form,b){
  const id=+form.dataset.id,action=form.dataset.kind
  let image=''
  if(b.photo?.size){
    busy=true
    try{image=await upload(await compress(b.photo))}finally{busy=false}
    if(!modal.open||!form.isConnected)return
  }
  if(action==='review'&&!b.comment.trim()&&!b.rating)return tell('请选择评分或写下短评')
  if(action==='wish')return post('wish',{name:b.name,reason:b.reason,image},()=>tell('已收到心愿'))
  if(action==='plan')return post('wish',{id,status:b.status,reply:b.reply,revision:+b.revision},()=>tell('心愿已更新'))
  if(action==='reply')return post('review/reply',{orderId:String(id),reply:b.reply,revision:+b.revision,syncJournal:!!b.syncJournal},()=>tell('回复已保存'))
  if(action==='serve')return finish(id,image)
  if(action==='bark'){
    await api('notify',{action:'bark',key:b.key.trim(),sound:b.sound})
    return notifications()
  }
  return post('order/action',{...b,action,id,qty:+b.qty,dishId:+b.dishId})
}
function trash(){
  show('<h2>回收站</h2><p>恢复后为下架草稿，核对后再上架。</p>'+((state.trash||[]).map(d=>
    `<div class="line">${pic(d)}<b>${esc(d.name)}</b>${mini('restore:'+d.id+':'+d.revision,'恢复')}</div>`).join('')||'没有已删除的菜品'))
}
function feedback(d){
  const rows=state.orders.filter(o=>o.review&&o.items.some(item=>item.id===d.id))
  return rows.length?'<h3>用餐反馈</h3>'+rows.map(o=>'<p>#'+o.id+' · '+esc(o.review.rating)+' '+esc(o.review.comment)+'</p>').join(''):''
}
let alarms=[]
function countdown(minutes,step){
  if(!Number.isSafeInteger(minutes)||minutes<1||minutes>1440)return tell('请核对步骤时间')
  ring('soft').catch(()=>{})
  alarms.push({end:Date.now()+minutes*60000,label:'步骤 '+step})
  clocks()
}
function clocks(){
  const now=Date.now()
  for(const el of document.querySelectorAll('[data-until]')){
    const seconds=Math.ceil((+el.dataset.until-now)/1000)
    el.disabled=seconds>0
    el.textContent=seconds>0?Math.ceil(seconds/60)+' 分钟后可催单':'轻轻催一下'
  }
  const panel=modal.open?$('#dialogClock'):$('#alarms')
  if(modal.open&&$('#alarms'))$('#alarms').innerHTML=''
  if(!panel)return
  if(alarms.some(a=>a.end<=now)){
    tell('时间到 · '+alarms.filter(a=>a.end<=now).map(a=>a.label).join('、'))
    ring('bell').catch(()=>{})
    alarms=alarms.filter(a=>a.end>now)
  }
  panel.innerHTML=alarms.map((a,i)=>{
    const n=Math.ceil((a.end-now)/1000)
    return mini('stopClock:'+i,a.label+' '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' ×')
  }).join('')
}
setInterval(clocks,1000)

function memory(draw=show){
  const done=state.orders.filter(o=>o.status===2),days=new Map(),hours=new Map(),scenes=new Map()
  for(const o of done){
    const dt=new Date(o.date+8*3600000).toISOString()
    const day=dt.slice(0,10),hour=dt.slice(11,13)+':00'
    days.set(day,(days.get(day)||0)+1)
    hours.set(hour,(hours.get(hour)||0)+1)
    scenes.set(o.scene||'日常用餐',(scenes.get(o.scene||'日常用餐')||0)+1)
  }
  const ranked=m=>[...m].sort((a,b)=>b[1]-a[1])
  const medals=[done.length&&'初次掌勺',done.length>=10&&'米其林大厨',done.some(o=>o.items.every(d=>d.time<=15))&&'快手炒菜王',done.some(o=>o.items.some(d=>/甜|蛋糕/.test(d.category+d.name)))&&'甜点魔术师'].filter(Boolean)
  const lines=['瑶瑶小厨 · 我们的干饭日历',days.size+' 天一起吃饭 · 大厨完成 '+done.length+' 单','最常点餐 · '+(ranked(hours)[0]?.[0]||'暂无记录'),'最爱菜品',...insights(done).dishes.map((d,i)=>(i+1)+'  '+d.name+'  ·  '+d.count+' 单'),'用餐场景',...ranked(scenes).map(([k,n])=>k+'  ·  '+n+' 单'),'主厨勋章',...medals,'Made with love by WTW for CYM ♡']
  draw(`<h2>我们的干饭日历</h2><div class="memory">${lines.slice(1).map(t=>'<p>'+esc(t)+'</p>').join('')}</div>
    <div class="tools">${mini('saveReport','生成月度海报')}${mini('yearReport','生成年度海报')}</div><h3>用餐记录</h3><div class="tools">${mini('prevMonth','上月')}<b id="month"></b>${mini('nextMonth','下月')}</div><div id="days"></div>`)
  const now=new Date(Date.now()+28800000)
  let month=now.getUTCMonth()
  function calendar(){
    const first=new Date(Date.UTC(now.getUTCFullYear(),month,1))
    const prefix=first.toISOString().slice(0,7)
    $('#month').textContent=prefix
    const count=new Date(Date.UTC(now.getUTCFullYear(),month+1,0)).getUTCDate()
    $('#days').innerHTML=[...'日一二三四五六'].map(d=>'<b>'+d+'</b>').join('')+'<i></i>'.repeat(first.getUTCDay())+
      Array.from({length:count},(_,i)=>{
        const n=days.get(prefix+'-'+String(i+1).padStart(2,'0'))
        return n?'<mark>'+(i+1)+'<small>'+n+'单</small></mark>':'<div>'+(i+1)+'</div>'
      }).join('')
  }
  if(page==='calendar'){
    const grid=$('#days'),tools=grid.previousElementSibling
    tools.previousElementSibling.remove()
    $('.report').prepend(tools,grid)
  }
  calendar()
  $('[data-act=prevMonth]').onclick=()=>{month--;calendar()}
  $('[data-act=nextMonth]').onclick=()=>{month++;calendar()}
  async function exportPeriod(length){
    const file=await poster(state,$('#month').textContent.slice(0,length))
    const url=URL.createObjectURL(file)
    show('<h2>干饭纪念海报</h2><div class="tools"><a class="pill" download="'+file.name+'" href="'+url+'">下载 PNG</a></div><img style="width:100%" alt="纪念海报" src="'+url+'">')
    if(navigator.canShare?.({files:[file]})){
      const share=document.createElement('button')
      share.className='pill';share.textContent='分享或保存到相册'
      share.onclick=()=>navigator.share({files:[file]}).catch(()=>{})
      modal.querySelector('.tools').append(share)
    }
    modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})
  }
  $('[data-act=saveReport]').onclick=()=>exportPeriod(7).catch(fail)
  $('[data-act=yearReport]').onclick=()=>exportPeriod(4).catch(fail)
}
let publicKey=''
async function notifications(){
  const prefs=await api('notify',{action:'get'})
  publicKey=prefs.publicKey
  show(`<h2>锁屏通知</h2><p>每个账号保存一台设备的订阅。仅发送订单编号和进度，启用 Bark 后通过其服务发送。</p>
    <p>Web Push · ${prefs.web?'已开启':'未开启'}　Bark · ${prefs.bark?'已开启':'未开启'}</p>
    <small>iPhone 请从主屏幕启动小厨，并允许通知。</small>
    <div class="tools">${mini('webPush','启用本机 Web Push')+mini('bark','配置 Bark')+mini('testPush','发送测试')+mini('noPush','关闭通知')}</div>`)
}
async function subscribe(){
  if(!('Notification' in window)||!navigator.serviceWorker||!window.PushManager)throw Error('请在支持通知的主屏幕 App 中启用')
  if(await Notification.requestPermission()!=='granted')throw Error('没有通知权限')
  const registration=await navigator.serviceWorker.ready
  const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey})
  await api('notify',{action:'web',subscription})
  return notifications()
}
async function cleanup(){
  const plan=await api('cleanup',{})
  show(`<h2>清理临时预览图</h2><p>仅处理超过 24 小时、带临时标记且没有引用的预览图。每次最多 100 张，删除后无法恢复。</p>
    <p>本次可清理 ${plan.count} 张</p>
    ${plan.count?mini('purge:'+plan.id,'清理本批图片'):''}
    ${mini('daily:'+(plan.daily?'off':'on'),plan.daily?'关闭每日自动清理':'启用每日自动清理')}`)
}
const fail=e=>tell(e.message||'操作失败')

function finish(id,photo){
  return post('status',{id,status:2,photo},()=>{served=id;queue=0},()=>$('.deduct[open]')?.scrollIntoView({block:'center'}))
}
function order(o){
  return `<section><footer><b>订单 #${o.id} · ${new Date(o.date).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</b>${chef&&o.status===0?button('reject:'+o.id,'拒单','reject'):''}<mark>${phases[o.phase]}</mark></footer>
    ${progress(o)}
    ${chef&&o.status<2?mini('timeline:'+o.id,'多菜并做'):''}
    ${chef&&o.status===2?deduction(o,state.stock,esc,mini,o.id===served):''}
    ${o.guest?'<p>'+esc(o.guest.nickname)+' 的订单</p>'+dietNote(o.guest):''}
    ${o.status===1&&o.readyAt?'<p>预计出餐 · '+new Date(o.readyAt).toLocaleString('zh-CN',{dateStyle:'short',timeStyle:'short'})+'</p>':''}
    ${o.scene&&(o.scheduled||o.scene!=='日常用餐')?'<p class="reservation">'+esc(o.scene)+' · '+(o.scheduled?'预约 '+new Date(o.scheduled).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'}):'尽快做好')+'</p>':''}
    ${o.items.map((d,i)=>`<div class="line">${pic(d)}<b>${esc(d.name)} × ${d.qty}${d.options?'<small class="taste">'+esc(preference(d.options))+'</small>':''}</b>${chef?button('recipe:'+o.id+':'+i,'制作教程','pill'):''}</div>`).join('')}
    ${o.receivedAt!=null?'<small>已收餐 · '+new Date(o.receivedAt).toLocaleString('zh-CN')+'</small>':''}
    ${orderExtras(o)}
    ${o.note?'<p>留言 · '+esc(o.note)+'</p>':''}
    ${!chef&&o.phase==='ready'?button('received:'+o.id,'确认收餐','primary'):''}
    ${chef&&o.status===0?'<div class="orderBtns">'+button('estimate:'+o.id,'先备菜','secondary')+button('status:'+o.id+':1','接单制作','primary')+'</div>':''}
    ${chef&&o.preparing?button('cook:'+o.id,'开始制作','primary'):chef&&o.status===1&&!o.extra?button('status:'+o.id+':2','做好啦','primary'):''}</section>`
}
function render(){
  if(!state.role){
    $('#root').innerHTML=`<main class="login">${kitty}<strong>瑶瑶小厨</strong><b class="english">Cooking for You</b><details><summary>安装到 iPhone 主屏幕</summary><p>在 Safari 打开本页，点分享，选择「添加到主屏幕」，如有「作为网页 App 打开」请开启。添加后从主屏幕登录。</p></details><form id="login"><input name="username" aria-label="账号" placeholder="输入账号" required autocomplete="username" autocapitalize="none" spellcheck="false"><input name="password" type="password" required placeholder="输入专属密码" autocomplete="current-password"><button class="primary">进入厨房</button></form>${signature}</main>`
    if(state.demo)post('login',{role:'guest'})
    return
  }
  const scrolls=[...document.querySelectorAll('.cats')].map(el=>el.scrollLeft)
  $('#root').innerHTML=shell()
  document.querySelectorAll('.cats').forEach((el,i)=>{
    el.scrollLeft=scrolls[i]||0
    const on=el.querySelector('.on')
    if(on&&(on.offsetLeft<el.scrollLeft||on.offsetLeft+on.offsetWidth>el.scrollLeft+el.clientWidth))el.scrollLeft=on.offsetLeft-12
  })
  const report=html=>$('.report').innerHTML=html
  if(page==='calendar')memory(report)
  if(page==='insights')stats(html=>report(html+mini('memory','干饭日历')))
  clocks()
}
const cartOpen=()=>modal.open&&$('#order')
let custom={},scene=scenes[0],when='',prepOpen=false
function clearDraft(){
  coupon='';cart={};note='';key=null;custom={};scene=scenes[0];when=''
}
function persist(){
  if(!saveDraft(cart,note,key,custom,scene,when,coupon))tell('浏览器未能保存草稿')
}
const closed=()=>state.kitchen?.mode===modes[2]
const select=(name,label,choices,current)=>`<label>${label}<select name="${name}">${choices.map(v=>`<option ${current===v?'selected':''}>${v}</option>`).join('')}</select></label>`
function preference(o={}){
  return [o.spice,o.portion,...(Array.isArray(o.avoid)?o.avoid:[]),o.extra&&'加料：'+o.extra,o.note].filter(Boolean).join(' · ')
}
const current=()=>state.profile||{nickname:chef?'大厨':'宝贝',avoid:[],revision:0}
const avatar=()=>current().avatar?`<img class="avatar" src="${esc(current().avatar)}" alt="">`:icon('cat')
const dietNote=p=>p?.diet||p?.allergies?`<div class="diet">${p.allergies?'<b>过敏原 · '+esc(p.allergies)+'</b>':''}${p.diet?'<div>忌口 · '+esc(p.diet)+'</div>':''}</div>`:''
const tags=d=>[d.difficulty,d.subCategory,...(d.tags||[])].filter(Boolean).map(t=>'<em>'+esc(t)+'</em>').join('')
function account(){
  const p=current()
  if(!state.profile)return tell('资料正在同步，请稍后重新打开')
  show(`<h2 class="pair">${avatar()}${esc(p.nickname)}</h2>
    <div class="tools">${state.cloud?mini('notifications','锁屏通知'):''}${button('stats','用餐统计','pill')}${chef?button('sounds','新单提示音','pill'):''}</div>
    <form id="account" data-rev="${p.revision}">
    <label>昵称<input name="nickname" value="${esc(p.nickname)}" required maxlength="16"></label>
    ${state.media?'<label>更换头像<input name="photo" type="file" accept="image/*"></label>':''}
    ${p.avatar?'<label><input name="clear" type="checkbox"> 恢复默认头像</label>':''}
    ${chef?'':`<p>默认口味</p><div class="checks">${avoid.map(v=>`<label><input type="checkbox" name="avoid" value="${v}" ${p.avoid.includes(v)?'checked':''}>${v}</label>`).join('')}</div>
    <label>其他忌口<input name="diet" maxlength="100" value="${esc(p.diet)}" placeholder="例如不吃内脏"></label>
    <label>过敏原<input name="allergies" maxlength="100" value="${esc(p.allergies)}" placeholder="请写明需要避开的食材"></label>
    <small>忌口和过敏原会随订单发给大厨。默认口味可在每道菜中调整。</small>`}
    <button class="primary">保存资料</button></form>
    ${state.demo?button('switch',chef?'切换到宝贝点餐':'切换到大厨接单','pill'):button('logout','退出登录','danger')}`)
}
async function saveAccount(form){
  const data=new FormData(form),file=data.get('photo')
  let avatar=data.has('clear')?'':current().avatar
  busy=true
  try{
    if(file?.size)avatar=await upload(await compress(file))
    if(!form.isConnected||!modal.open)return
    busy=false
    await post('profile',{avatar,nickname:data.get('nickname'),diet:data.get('diet'),allergies:data.get('allergies'),
      avoid:data.getAll('avoid'),revision:+form.dataset.rev},()=>tell('资料已保存'))
  }catch(e){tell(e.message)}
  finally{busy=false}
}
function stats(draw=show){
  const v=insights(state.orders)
  draw(`<h2>用餐统计</h2>${chef?charts(state,esc):''}<p>已做好 <strong>${v.count} 单</strong></p>
    ${chef?`<p>平均接单到出餐 · ${v.samples?v.minutes+' 分钟（'+v.samples+' 单）':'暂无计时记录'}</p>`:''}
    <h3>常点菜品</h3>${v.dishes.map(d=>`<div class="rank"><b>${esc(d.name)}</b><meter value="${d.count}" max="${v.count}"></meter>${d.count} 单</div>`).join('')||'做好第一单后就能看到统计啦'}
    <h3>常选口味</h3>${v.tastes.map(([name,n])=>'<em>'+esc(name)+' · '+n+' 次</em>').join('')||'暂无口味记录'}
    <p><small>仅统计已做好的订单。菜品按订单数，口味按单品选择次数统计。</small></p>`)
}
function sounds(){
  show(`<h2>新单提示音</h2><p>仅在本机前台接到新单时播放，请先点选试听。静音模式或系统限制可能影响播放。</p>
    ${Object.entries({off:'关闭',bell:'风铃',bird:'小鸟',soft:'轻柔'}).map(([key,label])=>button('tone:'+key,label+(soundChoice()===key?' ✓':''),'pill')).join('')}`)
}
function classify(){
  const {catalog,menu}=state
  const categories=catalog.tree.map(({name,children})=>({
    name,from:name,children:children.map(name=>({name,from:name}))
  }))
  const choices=catalog.tree.flatMap(({name,children})=>['',...children].map(subCategory=>({category:name,subCategory})))
  const options=choices.map(({category,subCategory},i)=>'<option value="'+i+'">'+esc(category+' › '+(subCategory||'未细分'))+'</option>').join('')
  const rows=menu.map(d=>'<label>'+esc(d.name)+(d.active?'':' · 已下架')+'<select>'+options+'</select></label>')
  show('<h2>批量分类</h2><p>只修改分类，保留菜谱、排序和上架状态。新增子类请先在「分类与排序」保存。</p><form id="classify">'+rows.join('')+'<button class="primary">保存菜品分类</button></form>')
  const form=$('#classify'),inputs=[...form.querySelectorAll('select')]
  inputs.forEach((input,i)=>{
    const d=menu[i]
    input.selectedIndex=choices.findIndex(v=>v.category===d.category&&v.subCategory===(d.subCategory||''))
  })
  form.onsubmit=e=>{
    e.preventDefault()
    e.stopPropagation()
    const moves=[]
    for(const [i,d] of menu.entries()){
      const target=choices[inputs[i].selectedIndex]
      if(!target)return tell('请为每道菜选择分类')
      if(target.category!==d.category||target.subCategory!==(d.subCategory||''))moves.push({id:d.id,revision:d.revision,...target})
    }
    if(!moves.length)return tell('没有修改分类')
    post('catalog',{revision:catalog.revision,categories,ids:menu.map(d=>d.id),moves},()=>tell('已更新 '+moves.length+' 道菜的分类'))
  }
}
function arrange(){
  const c=state.catalog
  if(!c)return tell('菜单正在更新，请稍后重新打开')
  show(`<h2>分类与排序</h2><p>拖动左侧手柄或用箭头调整顺序。保存后双方同步。</p>
    <form id="arrange" data-rev="${c.revision}">
      <h3>分类</h3>${mini('presets','合并 9 大类预设')}<div id="groups"></div>${button('newGroup','＋ 添加分类','pill')}
      <button class="primary">保存顺序与分类</button>
    </form>`)
  $('#arrange').addEventListener('invalid',e=>{
    const box=e.target.closest('details')
    if(box)box.open=true
  },true)
  c.categories.forEach(name=>sortRow(name))
}
function sortRow(name='',fresh=false){
  const row=document.createElement('div')
  row.className='sortRow'
  const used=state.menu.some(d=>d.category===name)
  row.dataset.from=fresh?'':name
  row.innerHTML=`${button('grip','⠿','grip','拖动排序')}
    <input value="${esc(name)}" required maxlength="10" aria-label="分类名称" placeholder="新分类">${used?'<small>使用中</small>':button('dropGroup','×','danger','删除分类')}
    ${button('up','↑','','上移')}${button('down','↓','','下移')}`
  {
    row.classList.add('branch')
    row.insertAdjacentHTML('beforeend','<details><summary>二级分类</summary><div class="branches"></div>'+mini('child','添加子类')+'</details>')
    if(!fresh)for(const n of childrenOf(name))childRow(row.querySelector('.branches'),n,n)
  }
  $('#groups').append(row)
  if(!name)row.querySelector('input').focus()
}
document.addEventListener('pointerdown',e=>{
  const grip=e.target.closest('.grip')
  if(!grip||busy)return
  const row=grip.parentElement,box=row.parentElement
  grip.setPointerCapture(e.pointerId)
  row.classList.add('moving')
  grip.onpointermove=event=>{
    const r=modal.getBoundingClientRect()
    if(event.clientY<r.top+50)modal.scrollTop-=14
    if(event.clientY>r.bottom-50)modal.scrollTop+=14
    const hit=document.elementFromPoint(event.clientX,event.clientY)?.closest('.sortRow')
    if(hit&&hit!==row&&hit.parentElement===box){
      const rect=hit.getBoundingClientRect()
      box.insertBefore(row,event.clientY<rect.top+rect.height/2?hit:hit.nextSibling)
      grip.setPointerCapture(event.pointerId)
    }
  }
  grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;row.classList.remove('moving')}
})
function saveArrangement(form){
  const categories=[...$('#groups').children].map(row=>({from:row.dataset.from||null,name:row.querySelector('input').value.trim(),
    children:[...row.querySelector('.branches').children].map(el=>({from:el.dataset.from||null,name:el.querySelector('input').value.trim()}))}))
  const names=categories.map(c=>c.name)
  if(names.includes('全部')||names.includes('')||new Set(names).size!==names.length)return tell('请使用不重复的分类名，不能取名为全部')
  return post('catalog',{revision:+form.dataset.rev,categories},()=>tell('分类和顺序已更新'))
}
function customize(d){
  if(!d?.active||d.soldOut)return tell('该菜品暂不可点')
  const o=custom[d.id]||remembered(state,d)||{avoid:current().avoid}
  show(`<h2>${esc(d.name)}</h2><form id="taste" data-id="${d.id}">
    <div class="pair">${select('spice','辣度',spice,o.spice)}${select('portion','分量',portions,o.portion)}</div>
    <label>加料<input maxlength="60" name="extra" placeholder="例如多加一个蛋" value="${esc(o.extra)}"></label>
    忌口与偏好<div class="checks">${avoid.map(v=>`<label><input type="checkbox" name="avoid" value="${v}" ${o.avoid?.includes?.(v)?'checked':''}>${v}</label>`).join('')}</div>
    <label>其他要求<input maxlength="80" name="note" value="${esc(o.note)}" placeholder="只针对这道菜"></label>
    <small>同一道菜的所有份数使用相同口味。</small>
    <button class="primary">${cart[d.id]?'保存口味':'加入餐袋'}</button></form>`)
}
function settings(){
  const k=state.kitchen
  show(`<h2>厨房设置</h2><form id="settings" data-rev="${k.revision}">
    ${select('mode','厨房状态',modes,k.mode)}
    <label>今日公告<textarea maxlength="120" name="announcement" placeholder="今晚六点开饭～">${esc(k.announcement)}</textarea></label>
    <small>营业中和备菜中都可以下单。打烊时保留餐袋。</small><button class="primary">保存设置</button></form>`)
}
function shoppingPanel(){
  const rows=state.shopping||[]
  const left=rows.filter(i=>!i.ready).length
  return `<details class="shopping" ${prepOpen?'open':''}><summary>备料清单 · 已备齐 ${rows.length-left}/${rows.length}</summary>
    ${state.orders.filter(o=>o.status<2).flatMap(o=>o.items.filter(d=>d.sauce).map(d=>'<p>#'+o.id+' '+esc(d.name)+' · 酱汁 · '+esc(d.sauce)+'</p>')).join('')}
    ${rows.length?`<p>按未完成订单的菜谱和份数汇总。分量、加料与忌口请对照订单调整。</p>
    ${rows.map((i,n)=>`<label><input type="checkbox" data-prep="${n}" ${i.ready?'checked':''}><b>${esc(i.text)}</b><small>${i.orders.map(id=>'#'+id).join(' ')}</small></label>`).join('')}
    ${rows.map((i,n)=>i.key.startsWith('buy:')?mini('removeBuy:'+n,'移除 '+esc(i.text)):'').join('')}
    ${left?button('copy','复制待采购清单 · '+left,'pill'):'全部备齐啦！'}`:'<p>收到订单后，所需食材会出现在这里。</p>'}</details>`
}
async function copyList(){
  const text=state.shopping.filter(i=>!i.ready).map(i=>i.text).join('\n')
  try{await navigator.clipboard.writeText(text);tell('已复制待采购清单')}
  catch{show('<h2>请手动复制</h2><textarea readonly>'+esc(text)+'</textarea>');modal.querySelector('textarea').select()}
}
function bag(){
  if(!chosen().length)return modal.close()
  const top=cartOpen()?modal.scrollTop:0
  show(`<h2>我的餐袋</h2>${chosen().map(d=>`<div class="line">${pic(d)}<b>${esc(d.name)}</b>${step(d)}</div>
    ${custom[d.id]?.autoMild?'<small class="diet">上次反馈少辣，已按微辣预选 · '+mini('original:'+d.id,'改回原味')+'</small>':''}
    ${button('taste:'+d.id,esc(preference(custom[d.id]||{avoid:current().avoid})||'选择口味、分量和忌口')+' ›','customize')}`).join('')}
    ${balance(chosen())}${dietNote(current())}<form id="order" data-profile="${current().revision}">${select('scene','用餐场景',scenes,scene)}
    ${select('coupon','赠送一张趣味券（可选）',['',...coupons],coupon)}
    <label>预约就餐时间（留空表示尽快）<input type="datetime-local" name="when" value="${esc(when)}"></label>
    <label>给大厨留言<textarea name="note" maxlength="200" placeholder="比如，今天想多加一个蛋～">${esc(note)}</textarea></label>
    <button class="primary" ${closed()?'disabled':''}>${closed()?'已打烊，餐袋已保留':'确认下单'}</button></form>`)
  modal.scrollTop=top
}
function detailMedia(d){
  const parts=[]
  const poster=d.pic===null||d.builtin?coverSrc(d):d.coverUrl||(d.images?.[0]?proxyMedia(d.images[0],d,'image',0):'')
  if(d.videoUrl){
    parts.push(`<video class="dish-video" controls playsinline webkit-playsinline preload="metadata" ${poster?`poster="${esc(poster)}"`:''} src="${esc(proxyMedia(d.videoUrl,d,'video',0))}"></video>`)
  }
  if(!d.videoUrl)parts.push(pic(d))
  const gallery=d.images?.map((u,i)=>{
    if(u===d.coverUrl||(!i&&!d.coverUrl&&!d.builtin&&d.pic!==null&&!d.videoUrl))return ''
    return `<img class="real" loading="lazy" data-hide-err="1" src="${esc(proxyMedia(u,d,'image',i))}" alt="教程配图 ${i+1}">`
  }).join('')
  if(gallery)parts.push('<div class="gallery">'+gallery+'</div>')
  return parts.join('')
}
function detail(d,live){
  const info=managing()?recipe(d):null
  detailList=info?.ingredientsList||[]
  show(`<div class="detail">${detailMedia(d)}<h2>${esc(d.name)}</h2>${d.time} 分钟 · ${esc(d.category)}<p>${esc(d.desc)}</p>${tags(d)}${costLabel(d)}</div>
    ${d.help?'<p>可以帮忙 · '+esc(d.help)+'</p>':''}${chef?mini('journal:'+d.id,'主厨私房笔记'):''}
    ${chef&&d.unpriced?.length?mini('pending:'+d.id,'去补定价'):''}${feedback(d)}${info?`${info.missing.length?'<mark class="warn">待完善配料/步骤</mark>':''}
    <h3>食材与用量</h3><div class="tools">${[.5,1,2,3].map(n=>mini('scale:'+n,'× '+n)).join('')}</div><p class="ingredients">${esc(d.ingredients)||'待补充'}</p>
    ${d.sauce?'<h3>酱汁</h3><p class="ingredients">'+esc(d.sauce)+'</p>':''}
    <h3>制作步骤</h3><ol>${info.stepsList.map(t=>'<li>'+esc(t.text)+(chef&&t.durationMin?mini('clock:'+t.durationMin+':'+t.stepNo,'倒计时 '+t.durationMin+' 分钟'):'')+'</li>').join('')}</ol>
    ${d.sourceUrl?'<a target="_blank" rel="noopener noreferrer" href="'+esc(d.sourceUrl)+'">查看小红书原文 ↗</a>':''}
    ${live?button('edit:'+d.id,info.missing.length?'补全菜谱':'编辑菜谱','primary'):''}`:d.soldOut?'<mark>今日售罄 · 明天恢复</mark>':button('taste:'+d.id,cart[d.id]?'修改口味':'选口味并加入餐袋','primary')}`)
}
function coverChoices(d){
  const remoteUrls=Array.isArray(d.images)?d.images:[]
  if(d.id||(!photos.length&&!remoteUrls.length&&!d.coverUrl))return ''
  const n=d.coverIndex
  const usePhotos=state.media&&photos.length>0
  const caption=d.coverUrl?'已选 · 笔记原图':(usePhotos&&photos[n])?'已选 · 原图 '+(n+1):remoteUrls.length?'已选 · 链接图 '+((n>=0&&remoteUrls[n]?n:0)+1):'未匹配成品图，可手动选择'
  const option=(value,src,label,checked)=>`<label>
    <input type="radio" name="pic" value="${value}" data-label="已选 · ${label}" ${checked?'checked':''}>
    <img src="${esc(src)}" loading="lazy" alt="${label}"><span>${label}</span></label>`
  const defaultRemote=!d.coverUrl&&!(usePhotos&&photos[n])?(n>=0&&remoteUrls[n]?n:0):-1
  return `<div class="coverPick"><b>${caption}</b>
    <div class="photoChoices">
    ${usePhotos?photos.map((p,i)=>option('file:'+i,p.preview,'原图 '+(i+1),i===n)).join(''):''}
    ${remoteUrls.map((u,i)=>option('remote:'+i,proxyMedia(u,d,'image',i),'链接图 '+(i+1),i===defaultRemote)).join('')}
    </div><small>点击原图可重新裁剪，请核对主体。</small>
    ${usePhotos&&photos.length>1&&d.sourceType!=='video'?`<label><input type="checkbox" name="keepPhotos" checked> 将这批 ${photos.length} 张原图保存到本菜教程，双方可见</label>`:''}</div>`
}
function importedMediaHtml(d){
  const remoteUrls=Array.isArray(d.images)?d.images:[]
  if(!d.videoUrl&&(!d.id||!remoteUrls.length))return ''
  return `<div class="importedMedia">
    ${d.videoUrl?`<div class="videoPrev"><video class="dish-video" controls playsinline webkit-playsinline preload="metadata" src="${esc(proxyMedia(d.videoUrl,d,'video',0))}"></video>${button('rmVideo','移除视频','pill')}</div>`:''}
    ${d.id&&remoteUrls.length?`<div class="thumbs">${remoteUrls.map((u,i)=>`<div class="thumb"><img src="${esc(proxyMedia(u,d,'image',i))}" alt="">${button('rmImg:'+i,'×','rm','移除图片')}</div>`).join('')}</div>`:''}
  </div>`
}
function categoryOptions(names,current,sub=false){
  const options=new Set(names)
  if(current)options.add(current)
  return `<option value="">${sub?'未细分':'请选择分类'}</option>`+
    [...options].map(n=>`<option value="${esc(n)}" ${current===n?'selected':''}>${esc(n)}</option>`).join('')+
    `<option value="__new_category__" data-new>＋ 新增${sub?'二级':''}分类</option>`
}
function fields(d){
  const field=(k,t,n,area=false)=>`<label>${t}${area?`<textarea name="${k}" maxlength="${n}">${esc(d[k])}</textarea>`:`<input name="${k}" maxlength="${n}" value="${esc(d[k])}" ${k==='time'?'type="number" min="1" max="999"':''} ${k==='desc'?'':'required'}>`}</label>`
  const hasAutoCover=d.coverUrl||(state.media&&photos[d.coverIndex])||(!d.id&&d.images?.length)
  return `${field('name','菜名',30)}<div class="pair"><label>分类<select name="category" required>${categoryOptions(state.catalog.categories,d.category)}</select>
      <input name="newCategory" aria-label="新增分类" placeholder="输入新分类" maxlength="10" required disabled></label>${field('time','用时（分钟）',3)}</div>
    <label>二级分类（可选）<select name="subCategory">${categoryOptions(childrenOf(d.category),d.subCategory,true)}</select>
      <input name="newSubCategory" aria-label="新增二级分类" placeholder="输入新二级分类" maxlength="12" required disabled></label>
    ${select('difficulty','难度',difficulty,d.difficulty??(d.time<=15?'快手':d.time>45?'大工程':'进阶'))}<label>可以帮忙的步骤<input name="help" maxlength="100" placeholder="第 1 步洗菜、第 4 步摆盘" value="${esc(d.help)}"></label>
    ${select('heat','辣度',heat,d.heat)}<label>特色标签（最多 8 个，用逗号分隔）<input name="tags" value="${esc(d.tags?.join('，'))}" placeholder="低脂，快手菜，私房招牌"></label>
    ${field('desc','简介',80)}${importedMediaHtml(d)}${coverChoices(d)}内置封面<label><input type="radio" name="pic" value="none" ${d.pic===null&&!d.coverUrl?'checked':''}> 清除封面</label><div class="covers">${Array.from({length:9},(_,i)=>`<label><input type="radio" name="pic" value="${i}" ${!hasAutoCover&&d.pic===i?'checked':''}>${pic({pic:i})}</label>`).join('')}</div>
    ${d.coverUrl?`<label class="original"><input type="radio" name="pic" value="custom" data-label="已选笔记原图" checked>${pic(d)} ${d.id?'保留原封面':'笔记原图'}</label>`:''}
    ${state.media?'<label>更换为照片<input type="file" accept="image/*" name="photo"></label>':''}
    ${field('ingredients','食材和用量（如 鸡蛋 2 个）',1000,true)}${field('sauce','酱汁（选填）',500,true)}${field('steps','制作步骤（每行一步，注明火候和时间）',5000,true)}
    <p class="warn" role="status"></p>
    <label><input type="checkbox" name="active" ${d.active?'checked':''}> 在菜单上架</label>`
}
function edit(d={pic:0,time:20,active:true}){
  editing={...d,images:[...(d.images||[])],videoUrl:d.videoUrl||''}
  show(`<h2>${d.id?'编辑菜谱':'新增菜品'}</h2>${d.id?'':`<div class="tools">${button('link','从小红书链接导入','pill')}</div>`}<form id="dish">${fields(editing)}
    <button class="primary">保存菜谱</button>${d.id?button('remove','删除菜品','danger'):''}</form>`)
  if(d.id)validate($('#dish'))
}
function validate(form){
  const b=Object.fromEntries(new FormData(form)),missing=recipe(b).missing
  const error=form.querySelector('.warn')
  error.textContent=missing.length?'请补充'+missing.join('、')+'。取消上架可暂存。':''
  for(const k of ['ingredients','steps'])form.elements[k].classList.toggle('invalid',k==='steps'?!b.steps.trim():missing.some(t=>t!=='制作步骤'))
  return !missing.length||!b.active
}
document.addEventListener('input',e=>{
  const form=e.target.closest('#dish,.draft')
  if(!form)return
  validate(form)
  if(form.matches('.draft')&&e.target.name==='name')duplicate(form)
})
async function payload(form,d){
  const {photo,pic,active,name,time,desc,ingredients,steps,tags,...values}=Object.fromEntries(new FormData(form))
  const category=(values.newCategory??values.category).trim()
  const subCategory=(values.newSubCategory??values.subCategory).trim()
  const labels=tags.split(/[、,，]/).map(t=>t.trim()).filter(Boolean)
  if(labels.length>8||labels.some(t=>t.length>12))throw Error('标签最多 8 个，每个最多 12 字')
  if(!category||category==='全部'||subCategory==='全部'||(values.newSubCategory!=null&&!subCategory))throw Error('请填写有效的分类名称')
  let coverUrl=pic==='custom'?d.coverUrl:''
  if(form.coverCanvas){
    const canvas=form.coverCanvas,revision=form.cropRevision
    const blob=await encodeCanvas(canvas,true)
    if(canvas!==form.coverCanvas||revision!==form.cropRevision)throw Error('封面已调整，请重新保存')
    coverUrl=await upload(blob)
  }else if(photo?.size)throw Error('请先确认封面裁剪')
  else if(pic?.startsWith('file:')){
    if(!form.original)throw Error('请等待裁剪完成或改选其他图片')
    const file=photos[Number(pic.split(':')[1])]
    coverUrl=file.url??=await upload(file.blob)
  }
  else if(pic?.startsWith('remote:')){
    const idx=Number(pic.split(':')[1])
    const remoteUrl=d.images?.[idx]
    if(remoteUrl&&state.media){
      try{
        const r=await fetch(proxyMedia(remoteUrl,d,'image',idx))
        if(r.ok)coverUrl=await upload(await compress(await r.blob()))
      }catch{}
    }
  }
  const images=[...(d.images||[])]
  if(form.elements.keepPhotos?.checked){
    if(images.length+photos.length>maxPhotos)throw Error('教程配图超过上限，请取消保留整批原图')
    for(const file of photos)images.push(file.url??=await upload(file.blob))
  }
  return {subCategory,difficulty:form.elements.difficulty.value,help:form.elements.help.value,heat:form.elements.heat.value,tags:labels,id:d.id,revision:d.revision,name,category,time:+time,desc,ingredients,steps,active:!!active,
    builtin:!photo?.size&&Number.isInteger(+pic)&&(!!d.builtin||form.changedPic===true),sauce:form.elements.sauce.value,pic:pic==='none'?null:Number.isInteger(+pic)?+pic:d.pic??0,coverUrl,images,videoUrl:d.videoUrl||'',sourceType:d.sourceType,sourceUrl:d.sourceUrl}
}
async function saveDish(form){
  if(!validate(form))return tell('请补全后上架，或取消上架暂存')
  busy=true
  try{
    const data=await payload(form,editing)
    busy=false
    await post('dish',data,()=>tell('菜谱已保存'))
  }catch(e){tell(e.message)}
  finally{busy=false}
}
let drafts=[],photos=[]
function clearPhotos(){
  for(const photo of photos)if(photo.preview)URL.revokeObjectURL(photo.preview)
  photos=[]
}
modal.addEventListener('close',()=>{
  if(!modal.open){awaitingNote=false;forgetNote();clearPhotos();drafts=[];editing=null;document.body.append($('#toast'));modal.replaceChildren()}
})
let awaitingNote=false
function importer(link,source='',ai=false,fallback={}){
  awaitingNote=false
  const note=link||!!noteUrl(source)
  show(`<h2>${note?'小红书导入':'图片 / 正文导入'}</h2><form id="importer" data-link="${link}">
    <label>小红书分享链接或口令${link?'':'（选填）'}<textarea id="source" name="link" maxlength="16000" ${link?'required':''} placeholder="可粘贴完整分享文案和链接">${esc(source)}</textarea></label>
    ${note?`<details class="shareGuide"><summary>推荐 · Safari 送到瑶瑶小厨</summary>
      <p>首次使用请<a href="/recipe.shortcut" download="送到瑶瑶小厨.shortcut">下载快捷指令</a>，打开下载文件并添加。按系统提示允许在该网页运行脚本。</p>
      <p>在 Safari 打开已登录的笔记详情，展开或选中菜谱文字，点「分享 → 送到瑶瑶小厨」。正文会带回小厨供你核对，不会发送登录信息。图片内的文字请用截图导入。</p>
      </details>`:''}
    ${fallback.warning&&!source?'<p class="warn">'+esc(fallback.warning)+'</p>':''}
    <div id="noteActions" ${note?'':'hidden'}>
      <p class="noteStatus" role="status">${esc(fallback.warning||'公开笔记可直接生成预览。遇到登录提示时，请在小红书完成验证。')}</p>
      <a id="openNote" target="_blank" rel="noopener noreferrer">去小红书登录 / 验证 ↗</a>
      <a id="sameTab" target="_self" rel="noreferrer">当前页打开 · 须手动返回</a>
      <small>请手动切回小厨。直接跳转不会带回正文或登录状态，请使用 Safari 快捷指令、粘贴正文或上传截图。</small>
    </div>
    ${link?button('fallback','改用正文或截图','pill'):''}
    <div id="noteContent" ${link?'hidden':''}>
      <div class="tools">${button('pasteNote','一键粘贴剪贴板正文','pill')}${button('chooseNote','选择截图','pill')}</div>
      <label>菜谱正文 · 多道菜请分别以「菜名：」开头<textarea name="text" maxlength="12000" rows="5" placeholder="菜名：番茄炒蛋&#10;用时：10分钟&#10;食材：番茄 2 个、鸡蛋 3 个&#10;步骤：鸡蛋打散……">${esc(fallback.text)}</textarea></label>
      <label>相册或截图（最多 ${maxPhotos} 张）<input type="file" multiple accept="image/*" name="gallery"></label>
      <label>拍一张<input type="file" accept="image/*" capture="environment" name="camera"></label>
    </div>
    ${state.ai?'<label><input type="checkbox" name="ai"> 使用 Gemini 识别，所选图文将发给 Google，免费服务可能用于改进产品。</label>':'<p>Gemini 尚未连接，可按正文分栏或手动补录图片内容。</p>'}
    ${state.media?'':'<small>云端相册尚未连接，保存时使用内置封面。</small>'}
    <p class="warn" role="status"></p><button class="primary">生成预览</button>
    ${button('retryNote','仅重试公开链接','pill')}</form>`)
  const form=$('#importer'),input=form.elements.link
  if(form.elements.ai)form.elements.ai.checked=ai
  function syncLink(){
    const url=noteUrl(input.value)
    $('#noteActions').hidden=!note&&!url
    for(const el of form.querySelectorAll('#noteActions a')){
      if(url)el.href=url
      else el.removeAttribute('href')
      el.setAttribute('aria-disabled',String(!url))
    }
    $('[data-act=retryNote]').hidden=!url||form.dataset.link==='true'
  }
  input.addEventListener('input',()=>{
    forgetNote()
    syncLink()
    $('.noteStatus').textContent=noteUrl(input.value)?'可直接生成预览，或打开原笔记完成验证。':'请粘贴小红书或 RedNote 分享链接。'
  })
  input.addEventListener('change',syncLink)
  syncLink()
  for(const el of form.querySelectorAll('#noteActions a'))el.addEventListener('click',e=>{
    syncLink()
    if(busy||!noteUrl(input.value)){
      e.preventDefault()
      if(!busy){input.focus();tell('请先粘贴有效的小红书分享链接')}
      return
    }
    if(el.id==='sameTab'&&(form.elements.gallery.files.length||form.elements.camera.files.length)){
      e.preventDefault()
      return tell('已选图片，请使用上方新页面验证以保留文件')
    }
    expandNote()
    awaitingNote=true
    const saved=rememberNote(state.role,input.value,form.elements.text.value,!!form.elements.ai?.checked)
    if(!saved&&el.id==='sameTab'){
      e.preventDefault()
      awaitingNote=false
      tell('当前浏览器无法暂存，请改用上方新页面验证')
    }
  })
}
function expandNote(){
  const form=$('#importer')
  form.dataset.link='false'
  form.elements.link.required=false
  $('#noteContent').hidden=false
  form.querySelector('[data-act=fallback]')?.remove()
  $('[data-act=retryNote]').hidden=!noteUrl(form.elements.link.value)
}
function backToNote(){
  if(document.hidden||!state.role)return
  if(!modal.open&&awaitingNote){
    try{
      const d=pendingNote(state.role)
      if(d)importer(false,d.url,d.ai,{text:d.text,warning:'已恢复链接，请补充正文或截图。'})
    }catch{forgetNote();modal.close();render()}
  }
  if(!awaitingNote||!$('#importer')||!$('.noteStatus'))return
  awaitingNote=false
  $('.noteStatus').textContent='继续导入 · 请粘贴笔记正文或选择截图。仅重试链接仍需笔记公开可读。'
  modal.scrollTop=0
}
window.addEventListener('focus',backToNote)
window.addEventListener('pageshow',backToNote)
document.addEventListener('visibilitychange',backToNote)
async function pasteNote(){
  const field=$('#importer').elements.text
  try{
    const raw=(await navigator.clipboard.readText()).trim()
    if(!field.isConnected)return
    if(!raw||noteUrl(raw)===raw)throw Error()
    if(raw.length>12000)return tell('正文过长，请分批粘贴')
    if(field.value.trim()&&!confirm('用剪贴板内容替换当前正文吗？'))return
    field.value=raw
  }catch{tell('请长按正文输入框，选择粘贴')}
  field.focus()
}
async function parseForm(form,retry=false,framesOnly=false){
  busy=true
  const msg=form.querySelector('p.warn:last-of-type')
  try{
    const b=Object.fromEntries(new FormData(form)),link=retry||form.dataset.link==='true'
    const video=form.id==='video'
    let audio='',notice='',files=[]
    if(video){
      if(!framesOnly&&!b.ai)throw Error('请先同意识别，或选仅抽帧后手填')
      if(b.clip?.size&&b.clipUrl)throw Error('请只选一种视频来源')
      const clip=await extract(b.clipUrl||b.clip,framesOnly,t=>{msg.textContent=t})
      if(!form.isConnected||!modal.open)return
      files=clip.frames
      audio=clip.audio
      if(!audio)notice='仅提取画面，请核对口播内容。'
    }else files=link?[]:[...form.elements.gallery.files,...form.elements.camera.files]
    if(!link&&files.length===0&&b.text.trim()===noteUrl(b.text)){
      if(b.text.trim())throw Error('正文中只有链接，请分享实际的配料和步骤。')
    }
    if(retry&&!noteUrl(b.link))throw Error('请先填写小红书链接')
    if(!link&&!files.length&&!b.text.trim()&&noteUrl(b.link))throw Error('请粘贴正文或选择截图。若只想读取链接，请点「仅重试公开链接」。')
    if(!video&&!link&&files.length&&!b.ai&&!b.text.trim()&&state.ai)throw Error('识别截图请先勾选「使用 Gemini 识别」，也可以直接填写正文。')
    if(files.length>maxPhotos)throw Error(`相册、截图和拍照合计最多 ${maxPhotos} 张，请减少后重试`)
    if(!link&&!files.length&&!b.text.trim())throw Error(`请提供正文或 1–${maxPhotos} 张图片`)
    msg.textContent='正在整理菜谱…'
    clearPhotos()
    for(const file of files){
      msg.textContent=`正在处理第 ${photos.length+1} / ${files.length} 张图片…`
      const blob=video?file:await compress(file)
      photos.push({blob,data:await encode(blob)})
    }
    msg.textContent='正在整理菜谱…'
    const r=await fetch(video?'/dish/parse-video':link?'/dish/parse-link':'/dish/parse-image',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({audio,text:link?'':b.text||'',link:b.link,images:photos.map(p=>p.data),ai:!!b.ai})})
    if(link&&r.status===400){expandNote();$('.noteStatus').textContent='请检查分享链接';throw Error('链接无效，请粘贴完整分享链接或改用正文、截图。')}
    if(!r.ok)throw Error(r.status===413?'请分批导入，每批最多 12 道。':'请检查小红书链接和图片格式，或稍后再试')
    const result=await r.json()
    if(!modal.open||!form.isConnected)return
    if(result.fallback){
      if(retry){
        $('.noteStatus').textContent=result.warning
        msg.textContent='已保留输入，可直接补充正文或截图。'
        return
      }
      expandNote()
      form.elements.text.value ||= result.text||''
      $('.noteStatus').textContent=result.warning
      msg.textContent=''
      return
    }
    if(!link&&b.ai&&result.warning?.includes('识别暂时不可用')){
      msg.textContent=video?'识别失败。请尝试仅抽帧，或取消勾选后补充文字。':'识别暂时不可用，已保留原文和图片。请稍后重试，或取消勾选后按正文分栏。'
      return
    }
    forgetNote()
    for(const photo of photos){photo.preview=URL.createObjectURL(photo.blob);delete photo.data}
    drafts=result.drafts
    if(state.media&&photos.length>1){
      for(const d of drafts)if(!d.coverUrl&&!photos[d.coverIndex])d.coverIndex=0
    }
    if(modal.open&&form.isConnected)review(notice+result.warning)
  }catch(e){msg.textContent=e.message}
  finally{busy=false}
}
function duplicate(form){
  const matches=state.menu.filter(d=>similar(d.name,form.elements.name.value))
  form.querySelector('.duplicate').innerHTML=matches.length?`<label>已有相似菜名，请选择
    <select name="resolve" required><option value="">请选择处理方式</option><option value="new">仍作为新菜添加</option>
    ${matches.map(d=>`<option value="${d.id}:${d.revision}">覆盖更新「${esc(d.name)}」</option>`).join('')}
    <option value="skip">跳过</option></select></label>`:''
}
function review(warning){
  show(`<h2>核对菜谱 · ${drafts.length} 道</h2><p>${esc(warning)} 请核对配料和做法后保存。</p>
    ${drafts.map((d,i)=>`<form class="draft" data-index="${i}">
      <footer><label><input name="include" type="checkbox" checked> 第 ${i+1} 道</label>${button('discard','移除','danger')}</footer>
      <div class="duplicate"></div>${fields({...d,active:!d.missing.length})}
      <b class="outcome"></b></form>`).join('')}
    <p id="summary" role="status"></p>${button('saveAll','保存选中菜品','primary')}`)
  for(const form of document.querySelectorAll('.draft')){
    duplicate(form);validate(form)
    startCrop(form)
  }
}
async function startCrop(form){
  if(!state.media)return
  const d=drafts[form.dataset.index],choice=form.elements.pic.value
  if(!d)return
  const local=choice.startsWith('file:'),index=Number(choice.split(':')[1])
  if(!local&&!(choice==='custom'&&d.coverBox))return
  const source=local?photos[index].blob:d.coverUrl
  const request=form.cropRequest=Symbol()
  try{
    const file=local?source:await (await fetch(source)).blob()
    if(form.cropRequest!==request||!form.isConnected||form.elements.pic.value!==choice||form.elements.photo.files.length)return
    await coverEditor(form,file,!local||index===d.coverIndex?d.coverBox:null,true)
    if(form.coverCanvas)form.querySelector('.coverPick b').textContent=local?'已选 · 原图 '+(index+1)+' · 自动裁剪':'已选 · 笔记实图 · 自动裁剪'
  }catch{if(form.isConnected)form.querySelector('.coverPick b').textContent='取景失败，请重新选图'}
}
async function saveAll(){
  busy=true
  const forms=[],items=[],summary=$('#summary')
  let errors=0
  try{
    for(const form of document.querySelectorAll('.draft')){
      const choice=form.elements.resolve?.value
      if(form.dataset.done||!form.elements.include.checked||choice==='skip')continue
      const outcome=form.querySelector('.outcome')
      if(!form.checkValidity()||!validate(form)||[...form.elements].some(el=>el.maxLength>0&&el.value.length>el.maxLength)){outcome.textContent='请检查必填项、上架状态或重名选项';errors++;continue}
      try{
        const row=await payload(form,drafts[+form.dataset.index])
        if(choice&&choice!=='new')[row.id,row.revision]=choice.split(':').map(Number)
        items.push(row);forms.push(form)
      }catch(e){outcome.textContent=e.message;errors++}
    }
    if(!items.length){summary.textContent=errors?'请检查标记的菜品':'请勾选要保存的菜品';return}
    const r=await fetch('/dish/batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})})
    if(!r.ok)throw Error()
    const rows=await r.json()
    rows.forEach((row,i)=>{
      const form=forms[i]
      form.querySelector('.outcome').textContent=row.ok?(row.recipeStatus==='complete'?'已保存':'已暂存 · 待完善配料/步骤'):row.status===409?'菜品已更新，请刷新后重试':'保存失败，请检查字段长度和用量'
      if(row.ok){
        form.dataset.done='1'
        for(const el of form.elements)el.disabled=true
      }else errors++
    })
    summary.textContent='本次保存 '+rows.filter(r=>r.ok).length+' 道，失败 '+errors+' 道'
    await refresh(true)
  }catch{summary.textContent='未能确认保存结果，请先检查菜单'}
  finally{busy=false}
}
document.addEventListener('error',e=>{
  const el=e.target
  if(el?.tagName!=='IMG')return
  if(el.dataset.hideErr){el.remove();return}
  if(el.dataset.fallback){
    el.classList.remove('real')
    el.src=el.dataset.fallback
    delete el.dataset.fallback
  }
},true)
document.addEventListener('click',e=>{
  const act=e.target.closest('[data-act]')?.dataset.act
  if(!act||busy)return
  const [a,x,y]=act.split(':'),id=Number(x),d=state.menu.find(item=>item.id===id)
  switch(a){
    case 'close':if($('#taste')&&chosen().length)return bag();return modal.close()
    case 'incomplete':listing=listing==='待补全'?'全部':'待补全';$('#adminList').innerHTML=adminList();return
    case 'pending':
      page='orders';queue=0;render();window.scrollTo(0,0)
      return bench(a,id)
    case 'original':custom[id]={...custom[id],spice:'按原味',autoMild:false};key=null;persist();return bag()
    case 'hideDay':
      try{localStorage.setItem('hide-milestone',String(state.day))}catch{}
      return $('.occasion')?.remove()
    case 'enableDay':{
      const m=nearest(state.kitchen.milestones,state.day)
      if(m)return post('festival',{theme:'周年纪念',title:m.label,ids:[],revision:state.festival.revision},()=>tell('已开启限定菜单，可在「限定」选择菜品'))
      return
    }
    case 'timeline':{
      const choices=state.orders.filter(o=>o.status<2)
      if(!choices.length)return tell('目前没有待接单或制作中的订单')
      show('<h2>厨房统筹</h2><form id="plan">'+choices.map(o=>`<label><input type="checkbox" name="ids" value="${o.id}" ${o.status===1||id===o.id?'checked':''}> #${o.id} · ${esc(o.items.map(d=>d.name).join('、'))}</label>`).join('')+'<button class="primary">生成时间线</button></form>')
      return
    }
    case 'reply':{
      const o=orderById(id)
      return specialForm(a,id,'回复评价',`<p>${esc(o.review.rating)} ${esc(o.review.comment)}</p><input type="hidden" name="revision" value="${o.revision}"><label>回复<textarea name="reply" maxlength="120" required>${esc(o.review.reply)}</textarea></label><label><input name="syncJournal" type="checkbox"> 同时追加到本单各菜的私房笔记</label>`)
    }
    case 'skipStock':served=null;e.target.closest('details').open=false;return
    case 'deduct':{
      const o=orderById(id),rows=deductionRows(o,state.stock)
      const items=[...e.target.closest('details').querySelectorAll('input:checked')].map(el=>rows[el.value])
      if(!items.length)return tell('请勾选要扣减的食材')
      return post('inventory/deduct',{orderId:String(id),revision:o.revision,items},v=>{served=null;tell('已扣减 '+v.deducted+' 项，跳过 '+v.skipped.length+' 项')})
    }
    case 'taste':return customize(d)
    case 'publish':
      if(!d)return tell('菜品已更新，请刷新')
      if(!d.active&&d.recipeStatus!=='complete'){edit(d);return tell('请补全食材用量和步骤，再上架')}
      return post('dish/availability',{id,revision:d.revision,active:!d.active},()=>tell(d.active?'已下架':'已上架'))
    case 'listing':listing=listingStates[id];$('#adminList').innerHTML=adminList();return
    case 'announcement':return show('<h2>'+esc(state.kitchen.mode)+'</h2><p>'+esc(state.kitchen.announcement||'瑶瑶公主想要吃什么？')+'</p>'+signature)
    case 'toggleMode':{
      const mode=closed()?modes[0]:modes[2]
      if(confirm('切换至「'+mode+'」？'))return post('kitchen',{...state.kitchen,mode})
      return
    }
    case 'queue':queue=id;render();$('#queue').scrollIntoView?.({behavior:'smooth'});return
    case 'settings':return settings()
    case 'copy':return copyList()
    case 'filters':return filters()
    case 'resetFilter':filter={query:'',time:'全部用时',heat:[]};modal.close();render();return
    case 'spin':return spin(id||1)
    case 'drawBag':return refill(draw)
    case 'fridge':return fridge()
    case 'suggestBag':return refill([suggestions[id]])
    case 'buy':return post('buy',{names:suggestions[id].missing},()=>tell('已加入备料清单'))
    case 'removeBuy':return post('buy',{names:[state.shopping[id].text],remove:true})
    case 'trash':return trash()
    case 'restore':return post('dish/restore',{id,revision:+y},()=>tell('已恢复为下架草稿'))
    case 'cancel':if(confirm('确认取消这份订单？'))return post('order/action',{id,action:a});return
    case 'nudge':case 'merge':case 'split':case 'decline':return post('order/action',{id,action:a,request:y})
    case 'reject':return specialForm(a,id,'拒绝接单','<label>原因<input name="reason" maxlength="100" required></label>')
    case 'extra':return specialForm(a,id,'申请加菜',`<label>菜品<select name="dishId" required>${state.menu.filter(available).map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></label>
      <label>份数<input name="qty" type="number" min="1" max="20" value="1" required></label><label>口味要求<input name="note" maxlength="80"></label>`)
    case 'review':return specialForm(a,id,'这顿饭怎么样？',select('rating','表情评分',['',...ratings],'')+'<label>一句短评<input name="comment" maxlength="100"></label>')
    case 'serve':return specialForm(a,id,'上传出餐实拍并完成',uploadField('成品照片',true))
    case 'again':return refill(orderById(id).items,true)
    case 'wishes':return wishes()
    case 'newWish':return specialForm('wish',0,'我想吃','<label>菜名<input name="name" maxlength="30" required></label><label>想吃的理由<input name="reason" maxlength="100"></label>'+uploadField('参考截图'))
    case 'plan':{
      const w=state.wishes.find(w=>w.id===id)
      return specialForm(a,id,'安排心愿',select('status','状态',wishStates.slice(1),w.status)+`<input type="hidden" name="revision" value="${w.revision}"><label>回复<input name="reply" maxlength="100" value="${esc(w.reply)}"></label>`)
    }
    case 'wishDish':{
      const w=state.wishes.find(w=>w.id===id)
      return post('dish/wish',{id:w.id,revision:w.revision},()=>tell('已生成下架草稿，请补全菜谱'))
    }
    case 'memory':return memory()
    case 'prevMonth':case 'nextMonth':case 'saveReport':case 'yearReport':return
    case 'clock':return countdown(id,y)
    case 'stopClock':alarms.splice(id,1);return clocks()
    case 'notifications':return notifications().catch(fail)
    case 'webPush':return subscribe().catch(fail)
    case 'bark':return specialForm(a,0,'配置 Bark','<label>设备 Key<input type="password" name="key" autocomplete="off" required></label>'+select('sound','铃声',['bell','birdsong','chime','minuet'],'bell'))
    case 'testPush':return api('notify',{action:'test'}).then(r=>tell(r.sent?'通知已提交':'发送失败，请检查订阅')).catch(fail)
    case 'noPush':return api('notify',{action:'off'}).then(notifications).catch(fail)
    case 'purge':
      if(confirm('确定永久删除本批未引用的预览图？'))return api('cleanup',{confirm:x}).then(r=>{modal.close();tell('已清理 '+r.deleted+' 张')}).catch(fail)
      return
    case 'daily':
      if(x==='on'&&!confirm('启用后将每天自动删除符合条件的临时图片，确定开启？'))return
      return api('cleanup',{daily:x==='on'}).then(r=>{modal.close();tell(r.daily?'已开启每日清理':'已关闭每日清理')}).catch(fail)
    case 'cleanup':return cleanup().catch(fail)

    case 'profile':return account()
    case 'stats':return stats()
    case 'sounds':return sounds()
    case 'tone':return ring(x,true).then(sounds).catch(()=>tell('请检查声音权限'))
    case 'arrange':return arrange()
    case 'newGroup':return sortRow()
    case 'grip':return
    case 'up':case 'down':case 'dropGroup':{
      const row=e.target.closest('.sortRow')
      if(a==='dropGroup')row.remove()
      else if(a==='up')row.previousElementSibling?.before(row)
      else row.nextElementSibling?.after(row)
      return
    }
    case 'stock':return post('dish/stock',{id,revision:d.revision,soldOut:!d.soldOut})
    case 'estimate':return show(`<h2>接单 · #${id}</h2><form id="estimate" data-id="${id}">
      <label>预计几分钟后出餐（可留空）<input name="eta" type="number" min="1" max="999"></label>
      <label><input name="preparing" type="checkbox" checked> 先进入备菜中</label>
      <button class="primary">确认接单</button></form>`)
    case 'received':case 'cook':return post('phase',{id,phase:a==='received'?'received':'cooking'})
    case 'switch':return post('login',{role:chef?'guest':'chef'})
    case 'logout':forgetNote();return post('logout',{},()=>{if(!chef){clearDraft();persist()}})
    case 'detail':if(!d)return tell('菜品已更新');return detail(d,true)
    case 'recipe':return detail(state.orders.find(o=>o.id===id).items[+y],false)
    case 'status':return +y===2?finish(id):post('status',{id,status:+y})
    case 'edit':if(x&&!d)return tell('菜品已更新');return edit(d)
    case 'rmVideo':{
      const draftForm=e.target.closest('.draft')
      const target=draftForm?drafts[+draftForm.dataset.index]:editing
      if(target)target.videoUrl=''
      e.target.closest('.videoPrev')?.remove()
      return
    }
    case 'rmImg':{
      const draftForm=e.target.closest('.draft')
      const target=draftForm?drafts[+draftForm.dataset.index]:editing
      if(target?.images){
        target.images.splice(id,1)
        const box=e.target.closest('.importedMedia')
        if(box)box.outerHTML=importedMediaHtml(target)
      }
      return
    }
    case 'remove':
      if(confirm('确认删除「'+editing.name+'」吗？删除后将从菜单、收藏与当前餐袋中移除，不影响历史订单'))
        return post('dish/delete',{id:editing.id,revision:editing.revision},()=>tell('菜品已删除'))
      return
    case 'link':case 'import':return importer(a==='link')
    case 'fallback':return expandNote()
    case 'chooseNote':return $('#importer').elements.gallery.click()
    case 'pasteNote':return pasteNote()
    case 'retryNote':return parseForm($('#importer'),true)
    case 'discard':return e.target.closest('.draft').remove()
    case 'saveAll':return saveAll()
    case 'fav':return post('favorite',{id})
    case 'bag':return bag()
    case 'classify':return classify()
    case 'presets':return usePresets()
    case 'child':return childRow(e.target.closest('details').querySelector('.branches'))
    case 'limited':cat='全部';sub='';specialOnly=!specialOnly;break
    case 'sub':sub=childrenOf(cat)[id-1]||'';break
    case 'week':case 'inventory':case 'materials':case 'backup':case 'festival':case 'journal':
      return bench(a,x===undefined?undefined:id)
    case 'scale':$('.ingredients').textContent=scaled(detailList,id);return tell('用量 × '+id)
    case 'video':return videoForm(state,show)
    case 'cat':sub='';cat=[...document.querySelectorAll('.cats button')][id].textContent;break
    case 'plus':case 'minus':
      if(!d?.active||d.soldOut)return tell('该菜品暂不可点')
      if(a!=='minus'&&cart[id]>=20)return tell('每道菜最多 20 份')
      if(a==='plus'&&!cart[id])custom[id]=remembered(state,d)
      cart[id]=(cart[id]||0)+(a==='minus'?-1:1)
      if(!cart[id]){delete cart[id];delete custom[id]}
      key=null;persist()
      if(cartOpen())bag()
      break
    default:{
      const switchView=!chef&&(page==='manage'||a==='manage')
      queue=0;if(a==='prep')prepOpen=true
      page=a;sub='';specialOnly=false;cat='全部';window.scrollTo(0,0)
      if(switchView)return refresh(true)
    }
  }
  render()
})
document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.shopping')&&e.target.isConnected)prepOpen=e.target.open
},true)
document.addEventListener('click',e=>{
  if(e.target.matches('.draft [name=pic]:checked')&&e.target.form.original===e.target.value){
    e.target.form.original=false
    startCrop(e.target.form)
  }
})
document.addEventListener('change',e=>{
  const form=e.target.closest('#dish,.draft')
  if(form&&['pic','photo'].includes(e.target.name)){
    form.querySelector('.cropEditor')?.remove()
    form.coverCanvas=null
    form.original=false
    if(e.target.name==='pic'){form.changedPic=true;if(form.elements.photo)form.elements.photo.value='';startCrop(form)}
    if(e.target.name==='photo'&&e.target.files[0]){
      const radio=form.querySelector('[name=pic]:checked')
      if(radio)radio.checked=false
      coverEditor(form,e.target.files[0]).catch(fail)
    }
  }
  if(form&&['pic','photo'].includes(e.target.name)&&form.querySelector('.coverPick')){
    const chosen=form.querySelector('[name=pic]:checked')
    const caption=form.querySelector('.coverPick b')
    caption.textContent=form.elements.photo?.files.length?'将使用新上传的照片':chosen?.dataset.label||'已选内置封面'
  }
  if(e.target.matches('[data-prep]')){
    const row=state.shopping[+e.target.dataset.prep]
    if(busy){e.target.checked=row.ready;return}
    prepOpen=true
    post('prep',{key:row.key,ready:e.target.checked})
  }
})
document.addEventListener('input',e=>{
  if(e.target.id==='query'){
    if($('#adminList')){adminQuery=e.target.value;$('#adminList').innerHTML=adminList();return}
    filter.query=e.target.value
    const items=state.menu.filter(d=>(managing()||d.active)&&match(d)&&(page==='likes'?state.favorites.includes(d.id):cat==='全部'||cat===d.category))
    $('.grid').innerHTML=items.map(d=>card(d,{state,esc,pic,button,icon,step})).join('')||'<center>没有符合条件的菜品</center>'
    return
  }
  if(!e.target.closest('#order'))return
  const b=new FormData($('#order'))
  coupon=b.get('coupon');note=b.get('note');scene=b.get('scene');when=b.get('when');key=null;persist()
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const b=Object.fromEntries(new FormData(e.target))
  if(busy)return
  if(e.target.id==='plan'){
    const ids=new FormData(e.target).getAll('ids').map(Number)
    const orders=state.orders.filter(o=>o.status<2&&ids.includes(o.id))
    if(!orders.length)return tell('请选择进行中的订单')
    return show(planView(orders,esc,mini))
  }
  if(e.target.id==='filters'){
    filter.heat=new FormData(e.target).getAll('heat');filter.time=b.time;modal.close();return render()
  }
  if(e.target.id==='special')return submitSpecial(e.target,b).catch(fail)
  if(e.target.id==='fridge')return recommend(b).catch(fail)
  if(e.target.id==='account')return saveAccount(e.target)
  if(e.target.id==='arrange')return saveArrangement(e.target)
  if(e.target.id==='estimate')return post('status',{id:+e.target.dataset.id,status:1,eta:b.eta?+b.eta:null,preparing:!!b.preparing})
  if(e.target.id==='settings')return post('kitchen',{...b,revision:+e.target.dataset.rev},()=>tell('厨房设置已更新'))
  if(e.target.id==='taste'){
    const id=+e.target.dataset.id
    if(!state.menu.some(d=>d.id===id&&d.active&&!d.soldOut)){modal.close();return tell('菜品已下架')}
    custom[id]={...b,avoid:new FormData(e.target).getAll('avoid')}
    cart[id]||=1
    key=null;persist();render();return bag()
  }
  if(e.target.id==='login')post('login',b)
  if(e.target.id==='dish')return saveDish(e.target)
  if(e.target.id==='video')return parseForm(e.target,false,e.submitter?.value==='frames')
  if(e.target.id==='importer')return parseForm(e.target)
  if(e.target.id==='order'){
    const scheduled=b.when?new Date(b.when).getTime():null
    if(scheduled!==null&&(!Number.isFinite(scheduled)||scheduled<=Date.now()))return tell('请选择未来的就餐时间')
    if(closed())return tell('厨房已打烊，餐袋已保留')
    note=b.note;scene=b.scene;when=b.when
    key??=crypto.randomUUID();persist()
    post('order',{coupon:b.coupon,profileRevision:+e.target.dataset.profile,key,note,scheduled,scene,items:chosen().map(({id})=>({id,qty:cart[id],options:custom[id]}))},()=>{
      clearDraft();persist();page='orders';tell('已下单，等大厨接单啦！')
    })
  }
})
refresh()
setInterval(()=>{if(state.role!==null&&!busy&&!document.hidden)refresh()},3000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh()})
window.addEventListener('online',()=>{if(!busy)refresh(true)})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh(true)})
if(location.protocol==='https:' && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(console.error)
