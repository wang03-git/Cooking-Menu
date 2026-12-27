// Only the original HTTPS note URL and import fields survive a round trip.
// Never read a third-party session or track whether verification succeeded.
export function noteUrl(value){
  const link=String(value??'').match(/https?:\/\/[^\s，。！、）)】"<>]+/i)?.[0]?.replace(/^http:/i,'https:')
  if(!link||link.length>2048)return ''
  try{
    const u=new URL(link)
    const allowed=['xhslink.com','xiaohongshu.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d))
      ||['rednote.com','www.rednote.com'].includes(u.hostname)
    if(!allowed||u.username||u.password||u.port||u.protocol!=='https:')return ''
    return link
  }catch{return ''}
}

const slot='yaoyao.note.return.v1'
export function forgetNote(){
  try{window.sessionStorage.removeItem(slot)}catch{}
}
export function rememberNote(role,link,text,ai){
  const url=noteUrl(link)
  if(!url)return
  try{
    window.sessionStorage.setItem(slot,JSON.stringify({role,url,text,ai,until:Date.now()+1800000}))
    return true
  }catch{return false} // The form can still stay open when storage is unavailable.
}
export function pendingNote(role){
  try{
    const d=JSON.parse(window.sessionStorage.getItem(slot))
    if(d&&role&&d.role===role&&d.until>Date.now()&&noteUrl(d.url)===d.url&&d.url&&typeof d.text==='string')return d
  }catch{}
  forgetNote()
}
