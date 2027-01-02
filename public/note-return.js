// Only the original HTTPS note URL and import fields survive a round trip.
// Never read a third-party session or track whether verification succeeded.
export function noteUrl(value){
  const link=String(value??'').match(/https?:\/\/[^\s，。！、）)】"<>]+/i)?.[0]?.replace(/^http:/i,'https:')
  if(!link||/[\x00-\x1f]/.test(link)||link.length>2048)return ''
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
    if(d&&role&&d.role===role&&d.until>Date.now()&&noteUrl(d.url)===d.url&&d.url&&typeof d.text==='string'&&d.text.length<=12000&&typeof d.ai==='boolean'&&Number.isFinite(d.until))return d
  }catch{}
  forgetNote()
}

// The Safari share action supplies a fragment, never an authenticated request.
// Accept only canonical note paths. Do not trust the fragment as HTML or consent.
export function readShare(hash){
  if(!hash?.startsWith('#recipe='))return null
  const invalid={warning:'没有收到有效笔记。请在 Safari 打开小红书笔记详情，选中菜谱正文后重新分享。'}
  try{
    if(hash.length>120000)return invalid
    const data=JSON.parse(decodeURIComponent(hash.slice(8)))
    const url=new URL(data.url)
    if(noteUrl(data.url)!==data.url||url.search||url.hash||
       !['www.xiaohongshu.com','xiaohongshu.com','www.rednote.com','rednote.com'].includes(url.hostname)||
       !/^\/(explore|discovery\/item|search_result)\/[a-f0-9]{24}\/?$/i.test(url.pathname))return invalid
    if(typeof data.text!=='string'||data.text.length>12000)return invalid
    const text=data.text.trim()
    if(!text)return {url:data.url,warning:data.problem==='long'?'正文太长，请只选中配料和步骤再分享。':'没有读到菜谱文字。请展开正文并选中后分享，图片菜谱可直接选择截图。'}
    return {url:data.url,text,warning:'已收到 Safari 分享的正文。请核对后生成预览，自动提取配料和步骤请勾选 Gemini。'}
  }catch{return invalid}
}
