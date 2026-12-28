export function adminRow(d,{esc,button,pic}){
  const status=d.missing?.length?(d.missing.some(m=>m!=='制作步骤')?'缺用量':'缺步骤'):'完整'
  return `<article class="adminRow">
    ${button('detail:'+d.id,pic(d),'thumb','查看'+d.name)}
    <div class="desc"><h3>${esc(d.name)}</h3><small>${esc([d.category,d.subCategory].filter(Boolean).join(' › '))}</small>
    <div class="flags"><b class="${status==='完整'?'ok':'missing'}">${status}</b>${d.active?button('stock:'+d.id,d.soldOut?'售罄 · 恢复':'标售罄',d.soldOut?'sold':''):'<b>草稿</b>'}</div></div>
    <div class="rowEnd"><small>${d.cost?'参考成本约 '+esc(d.cost)+(d.pending?'*':''):'待定价'}</small>
    <div>${button('edit:'+d.id,'编辑','editLink','编辑'+d.name)}
    <button data-act="publish:${d.id}" role="switch" aria-checked="${d.active}" aria-label="${d.active?'下架':'上架'}${esc(d.name)}" class="switch"></button></div></div>
  </article>`
}
