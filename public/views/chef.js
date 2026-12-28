import {nearest} from '../state.js'
import {deductionRows} from '../quantities.js'
import {timeline} from '../timeline.js'

export function reminder(state,esc,mini){
  const m=nearest(state.kitchen.milestones,state.day)
  if(!m||state.festival.theme!=='日常')return ''
  try{if(localStorage.getItem('hide-milestone')===String(state.day))return ''}catch{}
  return '<section class="occasion">'+(m.left?'还有 '+m.left+' 天是':'今天是')+esc(m.label)+'，要开启限定菜单吗？<div class="tools">'+mini('enableDay','一键开启')+mini('hideDay','今天不再提醒')+'</div></section>'
}
export function deduction(o,stock,esc,mini,open){
  if(o.inventoryDeductedAt!=null)return '<small>已按本单扣减库存</small>'
  const rows=deductionRows(o,stock)
  const checks=rows.map((r,i)=>r.reason?'<small>'+esc(r.name)+' · '+r.reason+'，跳过</small>':
    `<label><input type="checkbox" checked value="${i}"> ${esc(r.name)} · ${r.amount}${esc(r.unit)}</label>`).join('')
  return `<details class="deduct" ${open?'open':''}><summary>按本单用量扣减库存（可跳过）</summary>
    ${checks}<div class="tools">${rows.some(r=>!r.reason)?mini('deduct:'+o.id,'确认扣减'):''}${mini('skipStock','跳过')}</div></details>`
}
export function planView(orders,esc,mini){
  const rows=timeline(orders)
  return '<h2>多菜并做</h2><p>按各单出餐时间倒推，未指定时按最耗时的菜安排。</p><ol class="timeline">'+rows.map(r=>
    `<li><b>T-${r.minutes}m · ${new Date(r.start).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</b>
    <small>#${r.id} · ${esc(r.name)} · ${['','备菜','长时烹煮','出锅'][r.stage]}</small>${esc(r.text)}
    ${r.duration?mini('clock:'+r.duration+':'+r.stepNo,'倒计时 '+r.duration+' 分钟'):''}</li>`).join('')+'</ol>'
}
