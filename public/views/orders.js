export function progress(o){
  if(o.status>2)return ''
  const index={pending:0,preparing:1,cooking:1,ready:2,completed:3,reviewed:3}[o.phase]
  const steps=['待接单',o.preparing?'备菜中':'制作中','待收餐',o.phase==='completed'?'待评价':'已评价']
  return '<ol class="progress">'+steps.map((s,i)=>`<li class="${i<index||o.phase==='reviewed'?'done':i===index?'now':''}">${s}</li>`).join('')+'</ol>'
}
