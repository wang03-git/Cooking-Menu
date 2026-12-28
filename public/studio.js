export function restoreView({show,post,tell,modal}){
  const warning='<p class="warn">恢复仅覆盖结构化数据，R2 媒体文件需单独在 yaoyao-kitchen-media 桶同步。替换会移除备份以外的菜品、订单和工作台数据，请先导出当前备份。</p>'
  show('<h2>导入恢复</h2>'+warning+'<form><label>JSON 备份<input type="file" name="file" required accept=".json,application/json"></label><select name="mode"><option value="merge">合并 · 保留同版本或较新的本地记录</option><option value="replace">替换 · 使用备份内容</option></select><button class="primary">预览差异</button></form>')
  modal.querySelector('form').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation()
    const form=e.target,values=new FormData(form),file=values.get('file')
    try{
      if(file.size>5000000)return tell('文件超过 5 MB')
      const body={backup:JSON.parse(await file.text()),mode:values.get('mode')}
      const r=await fetch('/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,dryRun:true})})
      if(!r.ok)return tell(r.status===413?'请求超过 5 MB':'无法预览，请核对文件和登录状态')
      const v=await r.json()
      if(!form.isConnected)return
      if(v.invalid)return tell('备份格式或内容无效，未写入数据')
      show('<h2>恢复预览 · '+(body.mode==='merge'?'合并':'替换')+'</h2>'+warning+
        '<p>新增 '+v.added+' · 更新 '+v.updated+' · 跳过 '+v.skipped+' · 移除 '+v.removed+' · 无效 '+v.invalid+'</p><form><label><input type="checkbox" required> 已核对差异，确认恢复</label><button class="primary">执行恢复</button></form>')
      modal.querySelector('form').onsubmit=ev=>{
        ev.preventDefault();ev.stopPropagation()
        post('restore',{...body,dryRun:false,confirm:true},()=>tell('已恢复，请核对菜单和订单'))
      }
    }catch{tell('无法读取，请检查 JSON 备份和网络')}
  }
}
