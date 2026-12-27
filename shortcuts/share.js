// Run only when the user shares a note from Safari. No network requests.
(function(){
  const target='https://wtwcym.hellokitty-kitchen.workers.dev/?import=xhs#recipe='
  const host=location.hostname
  const match=location.pathname.match(/^\/(?:explore|discovery\/item|search_result)\/([a-f0-9]{24})\/?$/i)
  if(location.protocol!=='https:'||!['www.xiaohongshu.com','xiaohongshu.com','www.rednote.com','rednote.com'].includes(host)||!match){
    completion(target+'unsupported')
    return
  }
  const visible=selectors=>{
    for(const node of document.querySelectorAll(selectors)){
      if(node.getClientRects().length&&node.innerText?.trim())return node.innerText.trim()
    }
    return ''
  }
  const selected=String(window.getSelection()||'').trim()
  const text=selected||visible('#detail-desc, .note-content .desc, .note-detail .desc, .note-scroller .desc, .note-text, .note-desc, .note-content .content')
  const title=visible('#detail-title, .note-content .title, .note-detail .title')
  const body=[title,text].filter(Boolean).join('\n')
  const url='https://'+host+location.pathname
  const problem=!text?'empty':body.length>12000?'long':''
  completion(target+encodeURIComponent(JSON.stringify({url,text:problem?'':body,problem})))
})()
