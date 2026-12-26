import {readDraft,saveDraft} from './draft.js'
import {modes,scenes,spice,portions,avoid} from './options.js'
const $=s=>document.querySelector(s), modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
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
const pic=d=>`<img src="/${d.pic}.webp" alt="">`
const kitty='<img class="kitty" src="/kitty.webp" alt="Hello Kitty">'
const signature='<div class="signature">Made with love by WTW for CYM ♡</div>'
const logo=`<strong><img class="brand" src="/192.png" alt="">瑶瑶小厨</strong>`
const statuses=['待接单','制作中','已做好']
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
  modal.scrollTop=0
}
async function refresh(force=false){
  const request=++seq
  try{
    const response=await fetch(!force&&state.role?'/state?v='+state.version+'&role='+state.role:'/state')
    if(response.status===204){$('#offline').hidden=true;return}
    if(!response.ok)throw Error()
    const next=await response.json()
    if(request!==seq)return
    $('#offline').hidden=true
    if(!force&&next.role===state.role&&next.version===state.version)return
    if(next.role!==state.role){
      modal.close()
      clearDraft();cat='全部';prepOpen=false
      if(next.role==='guest'){
        const draft=readDraft()
        if(draft)({cart,note,key,custom,scene,when}=draft)
      }
      chef=next.role==='chef'
      page=chef?'orders':'menu'
    }
    const wasClosed=closed()
    state=next
    if(next.role==='guest'&&key&&next.orders.some(o=>o.key===key)){
      clearDraft();persist();modal.close();page='orders'
    }
    for(const id in cart)if(!state.menu?.some(d=>d.id==id)){
      delete cart[id];delete custom[id];key=null;persist();modal.close();tell('菜品已下架，餐袋已更新')
    }
    render()
    if(cartOpen()&&wasClosed!==closed())bag()
  }catch(e){$('#offline').hidden=false;console.error(e)}
}
async function post(path,data={},after=()=>{}){
  if(busy)return
  busy=true
  try{
    const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    if(!r.ok){
      tell(({401:path==='login'?'账号或密码不正确':'请重新登录',503:'厨房尚未配置登录密码',423:'厨房已打烊，餐袋已保留',422:'请重新选择未来的就餐时间',409:'内容已更新，请重新打开',429:'请稍后再试'})[r.status]||'操作失败，请检查填写内容')
    }else{modal.close();after()}
    await refresh(true)
  }catch{tell('网络异常，请重试')}
  finally{busy=false}
}
const chosen=()=>state.menu.filter(d=>cart[d.id])
function step(d){
  const n=cart[d.id]
  return `<div class="step">${n?button('minus:'+d.id,icon('minus'),'round light','减少'+d.name)+n:''}${button('plus:'+d.id,icon('plus'),'round','添加'+d.name)}</div>`
}
function card(d){
  const liked=state.favorites.includes(d.id)
  return `<article>
    <button class="photo" data-act="detail:${d.id}" aria-label="查看${esc(d.name)}">${pic(d)}</button>
    ${chef?'':button('fav:'+d.id,icon('heart'),'fav '+(liked?'liked':''),liked?'取消收藏':'收藏')}
    <h3>${esc(d.name)}</h3><small>${esc(d.desc)}</small>
    <footer><span>${icon('clock')}${d.time} 分钟</span>${chef?button('edit:'+d.id,d.active?'编辑':'已下架 · 编辑','pill'):step(d)}</footer>
  </article>`
}
function order(o){
  return `<section><footer><b>订单 #${o.id} · ${new Date(o.date).toLocaleString('zh-CN')}</b><mark>${statuses[o.status]}</mark></footer>
    ${o.scene?'<p class="reservation">'+esc(o.scene)+' · '+(o.scheduled?'预约 '+new Date(o.scheduled).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'}):'尽快做好')+'</p>':''}
    ${o.items.map((d,i)=>`<div class="line">${pic(d)}<b>${esc(d.name)} × ${d.qty}${d.options?'<small class="taste">'+esc(preference(d.options))+'</small>':''}</b>${chef?button('recipe:'+o.id+':'+i,'制作教程','pill'):''}</div>`).join('')}
    ${o.note?'<p>留言 · '+esc(o.note)+'</p>':''}
    ${chef&&o.status<2?button('status:'+o.id+':'+(o.status+1),o.status?'做好啦':'接单并开始制作','primary'):''}</section>`
}
function render(){
  if(!state.role){
    $('#root').innerHTML=`<main class="login">${kitty}<strong>瑶瑶小厨</strong><b class="english">Cooking for You</b><details><summary>安装到 iPhone 主屏幕</summary><p>在 Safari 打开本页，点分享，选择「添加到主屏幕」，如有「作为网页 App 打开」请开启。添加后从主屏幕登录。</p></details><form id="login"><input name="username" aria-label="账号" placeholder="输入账号" required autocomplete="username" autocapitalize="none" spellcheck="false"><input name="password" type="password" required placeholder="输入专属密码" autocomplete="current-password"><button class="primary">进入厨房</button></form>${signature}</main>`
    if(state.demo)post('login',{role:'guest'})
    return
  }
  const tabs=[['menu','food',chef?'菜品管理':'点餐'],['orders','order',chef?'接单台':'我的订单']]
  if(!chef)tabs.push(['likes','heart','收藏'])
  const cats=['全部',...new Set(state.menu.map(d=>d.category).filter(c=>c!=='全部'))]
  if(!cats.includes(cat))cat='全部'
  const items=state.menu.filter(d=>page==='likes'?state.favorites.includes(d.id):cat==='全部'||d.category===cat)
  const count=Object.values(cart).reduce((a,b)=>a+b,0)
  $('#root').innerHTML=`<header><div>${logo}<nav>${tabs.map(([p,k,t])=>button(p,icon(k)+t,page===p?'on':'')).join('')}</nav>
    ${button('profile',icon('cat')+(chef?'大厨':'宝贝')+icon('down'),'profile')}</div></header>
    <main>${page==='menu'&&!chef?`<aside><div><b>♥ &nbsp; Cooking for You</b><h1>瑶瑶公主想要吃什么？</h1>${signature}</div>${kitty}</aside>`:''}
    ${page==='orders'?`<h2>${chef?'接单台':'我的订单'}</h2>${chef?kitchenPanel()+shoppingPanel():''}${state.orders.map(order).join('')||empty('还没有订单')}`:
    `${chef?'':kitchenPanel()}<div class="title"><h2>${page==='likes'?'我的收藏':chef?'菜品管理':'今日菜单'}</h2>${chef?button('edit',icon('plus')+'新增菜品','pill'):''}</div>
    ${page==='menu'?'<div class="cats">'+cats.map((c,i)=>button('cat:'+i,esc(c),c===cat?'on':'')).join('')+'</div>':''}
    <div class="grid">${items.map(card).join('')||empty('点一下爱心，收藏喜欢的菜')}</div>`}
    ${count?button('bag',icon('bag')+' 已选 '+count+' 份　 查看餐袋 →','bag'):''}</main>`
  function empty(t){return '<center>'+kitty+'<p>'+t+'</p></center>'}
}
const cartOpen=()=>modal.open&&$('#order')
let custom={},scene=scenes[0],when='',prepOpen=false
function clearDraft(){
  cart={};note='';key=null;custom={};scene=scenes[0];when=''
}
function persist(){
  if(!saveDraft(cart,note,key,custom,scene,when))tell('浏览器未能保存草稿')
}
const closed=()=>state.kitchen?.mode===modes[2]
const select=(name,label,choices,current)=>`<label>${label}<select name="${name}">${choices.map(v=>`<option ${current===v?'selected':''}>${v}</option>`).join('')}</select></label>`
function preference(o={}){
  return [o.spice,o.portion,...(Array.isArray(o.avoid)?o.avoid:[]),o.extra&&'加料：'+o.extra,o.note].filter(Boolean).join(' · ')
}
function customize(d){
  const o=custom[d.id]||{}
  show(`<h2>${esc(d.name)}</h2><form id="taste" data-id="${d.id}">
    <div class="pair">${select('spice','辣度',spice,o.spice)}${select('portion','分量',portions,o.portion)}</div>
    <label>加料<input maxlength="60" name="extra" placeholder="例如多加一个蛋" value="${esc(o.extra)}"></label>
    忌口与偏好<div class="checks">${avoid.map(v=>`<label><input type="checkbox" name="avoid" value="${v}" ${o.avoid?.includes?.(v)?'checked':''}>${v}</label>`).join('')}</div>
    <label>其他要求<input maxlength="80" name="note" value="${esc(o.note)}" placeholder="只针对这道菜"></label>
    <small>同一道菜的所有份数使用相同口味。</small>
    <button class="primary">${cart[d.id]?'保存口味':'加入餐袋'}</button></form>`)
}
function kitchenPanel(){
  const k=state.kitchen||{mode:modes[0]}
  const pending=state.orders.filter(o=>o.status===0).length
  const cooking=state.orders.filter(o=>o.status===1).length
  return `<div class="kitchen ${closed()?'rest':''}"><div><b>${esc(k.mode)}</b>${chef?`<span>待接单 ${pending}　制作中 ${cooking}</span>`:''}
    ${k.announcement?`<p>${esc(k.announcement)}</p>`:''}
    ${closed()?'<small>暂停接单，已提交的订单仍会继续处理。</small>':''}</div>
    ${chef?button('settings','厨房设置','pill'):''}</div>`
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
    ${rows.length?`<p>按未完成订单的菜谱和份数汇总。分量、加料与忌口请对照订单调整。</p>
    ${rows.map((i,n)=>`<label><input type="checkbox" data-prep="${n}" ${i.ready?'checked':''}><b>${esc(i.text)}</b><small>${i.orders.map(id=>'#'+id).join(' ')}</small></label>`).join('')}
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
    ${button('taste:'+d.id,esc(preference(custom[d.id])||'选择口味、分量和忌口')+' ›','customize')}`).join('')}
    <form id="order">${select('scene','用餐场景',scenes,scene)}
    <label>预约就餐时间（留空表示尽快）<input type="datetime-local" name="when" value="${esc(when)}"></label>
    <label>给大厨留言<textarea name="note" maxlength="200" placeholder="比如，今天想多加一个蛋～">${esc(note)}</textarea></label>
    <button class="primary" ${closed()?'disabled':''}>${closed()?'已打烊，餐袋已保留':'确认下单'}</button></form>`)
  modal.scrollTop=top
}
function detail(d,live){
  show(`<div class="detail">${pic(d)}<h2>${esc(d.name)}</h2>${d.time} 分钟 · ${esc(d.category)}<p>${esc(d.desc)}</p></div>
    ${chef?`<h3>食材</h3><p>${esc(d.ingredients)}</p><h3>制作步骤</h3><ol>${d.steps.split('\n').filter(Boolean).map(t=>'<li>'+esc(t)+'</li>').join('')}</ol>${live?button('edit:'+d.id,'编辑菜谱','primary'):''}`:button('taste:'+d.id,cart[d.id]?'修改口味':'选口味并加入餐袋','primary')}`)
}
function edit(d={pic:0,time:20,active:true}){
  editing=d
  const field=(k,t,n,area=false)=>`<label>${t}${area?`<textarea name="${k}" maxlength="${n}" required>${esc(d[k])}</textarea>`:`<input name="${k}" maxlength="${n}" value="${esc(d[k])}" ${k==='time'?'type="number" min="1" max="999"':''} ${k==='desc'?'':'required'}>`}</label>`
  show(`<h2>${d.id?'编辑菜谱':'新增菜品'}</h2><form id="dish">
    ${field('name','菜名',30)}<div class="pair">${field('category','分类',10)}${field('time','用时（分钟）',3)}</div>
    ${field('desc','简介',80)}封面<div class="covers">${Array.from({length:9},(_,i)=>`<label><input type="radio" name="pic" value="${i}" ${d.pic===i?'checked':''}>${pic({pic:i})}</label>`).join('')}</div>
    ${field('ingredients','食材和用量',1000,true)}${field('steps','制作步骤（每行一步）',5000,true)}
    <label><input type="checkbox" name="active" ${d.active?'checked':''}> 在菜单上架</label><button class="primary">保存菜谱</button></form>`)
}
document.addEventListener('click',e=>{
  const act=e.target.closest('[data-act]')?.dataset.act
  if(!act||busy)return
  const [a,x,y]=act.split(':'),id=Number(x),d=state.menu.find(item=>item.id===id)
  switch(a){
    case 'close':if($('#taste')&&chosen().length)return bag();return modal.close()
    case 'taste':return customize(d)
    case 'settings':return settings()
    case 'copy':return copyList()
    case 'profile':return show(`<h2>${chef?'大厨':'宝贝'}</h2>${state.demo?'<p>本机体验模式</p>'+button('switch',chef?'切换到宝贝点餐':'切换到大厨接单','primary'):button('logout','退出登录','primary')}`)
    case 'switch':return post('login',{role:chef?'guest':'chef'})
    case 'logout':return post('logout',{},()=>{if(!chef){clearDraft();persist()}})
    case 'detail':return detail(d,true)
    case 'recipe':return detail(state.orders.find(o=>o.id===id).items[+y],false)
    case 'status':return post('status',{id,status:+y})
    case 'edit':return edit(d)
    case 'fav':return post('favorite',{id})
    case 'bag':return bag()
    case 'cat':cat=[...document.querySelectorAll('.cats button')][id].textContent;break
    case 'plus':case 'minus':
      if(a!=='minus'&&cart[id]>=20)return tell('每道菜最多 20 份')
      cart[id]=(cart[id]||0)+(a==='minus'?-1:1)
      if(!cart[id]){delete cart[id];delete custom[id]}
      key=null;persist()
      if(cartOpen())bag()
      break
    default:page=a;cat='全部';window.scrollTo(0,0)
  }
  render()
})
document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.shopping')&&e.target.isConnected)prepOpen=e.target.open
},true)
document.addEventListener('change',e=>{
  if(e.target.matches('[data-prep]')){
    const row=state.shopping[+e.target.dataset.prep]
    if(busy){e.target.checked=row.ready;return}
    prepOpen=true
    post('prep',{key:row.key,ready:e.target.checked})
  }
})
document.addEventListener('input',e=>{
  if(!e.target.closest('#order'))return
  const b=new FormData($('#order'))
  note=b.get('note');scene=b.get('scene');when=b.get('when');key=null;persist()
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const b=Object.fromEntries(new FormData(e.target))
  if(busy)return
  if(e.target.id==='settings')return post('kitchen',{...b,revision:+e.target.dataset.rev},()=>tell('厨房设置已更新'))
  if(e.target.id==='taste'){
    const id=+e.target.dataset.id
    if(!state.menu.some(d=>d.id===id)){modal.close();return tell('菜品已下架')}
    custom[id]={...b,avoid:new FormData(e.target).getAll('avoid')}
    cart[id]||=1
    key=null;persist();render();return bag()
  }
  if(e.target.id==='login')post('login',b)
  if(e.target.id==='dish')post('dish',{...editing,...b,time:+b.time,pic:+b.pic,active:!!b.active},()=>tell('菜谱已保存'))
  if(e.target.id==='order'){
    const scheduled=b.when?new Date(b.when).getTime():null
    if(scheduled!==null&&(!Number.isFinite(scheduled)||scheduled<=Date.now()))return tell('请选择未来的就餐时间')
    if(closed())return tell('厨房已打烊，餐袋已保留')
    note=b.note;scene=b.scene;when=b.when
    key??=crypto.randomUUID();persist()
    post('order',{key,note,scheduled,scene,items:chosen().map(({id})=>({id,qty:cart[id],options:custom[id]}))},()=>{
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
