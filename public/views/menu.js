export function card(d,{state,esc,pic,button,icon,step}){
  const liked=state.favorites.includes(d.id)
  const price=d.cost?'参考成本约 '+d.cost+(d.pending?'*':''):'待定价'
  const spice=d.heat&&d.heat!=='不辣'?`<span class="pepper" aria-label="${esc(d.heat)}" title="${esc(d.heat)}">🌶</span>`:''
  return `<article class="dish${d.cost?' priced':''}">
    <button class="photo" data-act="detail:${d.id}" aria-label="查看${esc(d.name)}">${pic(d)}${d.videoUrl?'<span class="badge">▶</span>':''}${d.low?.length?'<span class="shortage">缺料</span>':''}</button>
    ${button('fav:'+d.id,icon('heart'),'fav '+(liked?'liked':''),liked?'取消收藏':'收藏')}
    <div class="caption"><h3>${esc(d.name)}</h3>
    <div class="meta"><small>${d.time}${d.cost?'′':'分钟'} · ${esc(price)}</small>${spice}</div>${step(d)}</div>
  </article>`
}
