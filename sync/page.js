export const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#eff7ce">
<title>瑶瑶小厨 · 同步设置</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;background:linear-gradient(145deg,#fff1a4,#d5efac);color:#284627;font:16px/1.6 system-ui;display:grid;place-items:center;padding:20px}
main{width:min(100%,430px);min-width:0;padding:26px 22px;border-radius:26px;background:#fffefa;box-shadow:0 12px 45px #345e1715}
small{font-weight:650;color:#557739}h1{font-size:26px;margin:4px 0 10px}
p{font-size:14px;overflow-wrap:anywhere}
label{font-weight:650}input,button{font:inherit;width:100%;padding:14px;border-radius:14px}
input{border:1px solid #8b9e69;margin:8px 0;background:#fffef6}
input:focus{outline:3px solid #d0ea95}
button{border:none;background:#386033;color:white;font-weight:650}button:disabled{opacity:.55}
#note{color:#824207}
</style>
<main><small>瑶瑶小厨　♡　Cooking for You</small><h1>文档同步设置</h1>
<p>Google Docs → wang03-git/Cooking-Menu<br>Cloudflare · yaoyao-doc-sync</p>
<div id="unlock" hidden><label for="code">一次性设置码</label><input id="code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false"><button id="open">继续</button></div>
<div id="panel" hidden><label for="value">Value · GitHub 令牌</label>
<input id="value" type="password" placeholder="长按粘贴 github_pat_…" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="260">
<p>请使用仅授权此仓库的 Contents 读写令牌。保存时会向 GitHub 验证读取权限，再加密存储到你的 Cloudflare 同步服务。</p>
<button id="save">保存并开启同步</button></div>
<p id="note" role="status">正在检查设置入口…</p></main>
<script src="/setup.js"></script></html>`

export const script=`
const el=id=>document.getElementById(id)
let code=location.hash.slice(1)
history.replaceState(null,'','/')
const messages={
  expired:'设置码无效或已过期，请重新获取。',
  locked:'已保存令牌，设置入口已锁定。',
  denied:'GitHub 未授权，请检查令牌是否有效，且已选择 Cooking-Menu 仓库。',
  invalid:'请粘贴完整的 GitHub 细粒度令牌，以 github_pat_ 开头。',
  saved:'保存成功！已通过 GitHub 读取验证。每分钟检查一次，有变化才提交。可以关闭本页。',
  retry:'同步服务暂时不可用，请稍后再试。',
  network:'手机未能连接同步服务，请检查网络后重试。',
  ready:''
}
async function send(path,token){
  try{
    const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Setup-Code':code},body:JSON.stringify({token}),redirect:'error'})
    const result=await r.text()
    return Object.hasOwn(messages,result)?result:'retry'
  }catch{return 'network'}
}
function display(result){
  const done=result==='locked'||result==='saved'
  if(done)code=''
  el('note').textContent=messages[result]
  el('unlock').hidden=done||result==='ready'||!['expired','retry','network','start'].includes(result)
  el('panel').hidden=done||!el('unlock').hidden
}
async function check(){
  el('open').disabled=true
  if(code)display(await send('/check'))
  else{el('note').textContent='请使用专属二维码扫码，或输入设置码。';el('unlock').hidden=false}
  el('open').disabled=false
}
el('open').onclick=()=>{code=el('code').value.trim()||code;el('code').value='';check()}
el('save').onclick=async()=>{
  const token=el('value').value.trim()
  if(!/^github_pat_[a-zA-Z0-9_]{25,240}$/.test(token))return display('invalid')
  el('save').disabled=true
  el('note').textContent='正在验证并保存…'
  const result=await send('/save',token)
  if(result==='retry'||result==='network'){
    el('note').textContent=messages[result]+' 可直接再次点击保存。'
  }else{
    el('value').value=''
    display(result)
  }
  el('save').disabled=false
}
check()
`
