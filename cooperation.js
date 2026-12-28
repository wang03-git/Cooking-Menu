import {studio} from './studio.js'
import {normalize,deductionRows,metric} from './public/quantities.js'
import {weekKey} from './public/state.js'
const requireValue=(value,status=400)=>{if(!value)throw status}
function validWeek(key){
  requireValue(typeof key==='string'&&/^20\d\d-\d\d$/.test(key))
  const jan4=Date.UTC(+key.slice(0,4),0,4)/86400000
  requireValue(weekKey(jan4+7*(+key.slice(5)-1))===key)
}
export function readVote(s,role,key){
  requireValue(role,401)
  validWeek(key)
  const v=s.votes?.find(row=>row.weekKey===key)
  const other=role==='guest'?'chef':'guest'
  return {weekKey:key,revision:v?.revision??0,reveal:!!v?.reveal,partnerVoted:!!v?.[other],
    [role]:v?.[role],...(v?.reveal?{[other]:v[other]}:{})}
}
export function milestones(rows){
  requireValue(Array.isArray(rows)&&rows.length<=50)
  return rows.map(({id,label,month,day,repeat,year})=>{
    requireValue(typeof id==='string'&&id.length<=64&&id&&typeof label==='string'&&label.trim()&&label.length<=16)
    requireValue(['once','yearly'].includes(repeat)&&Number.isInteger(month)&&month>0&&month<=12&&Number.isInteger(day)&&day>0)
    if(repeat==='once')requireValue(Number.isInteger(year)&&year>=1900&&year<=9999)
    requireValue(new Date(Date.UTC(repeat==='once'?year:2000,month-1,day)).getUTCMonth()===month-1&&day<=31)
    return {id,label:label.trim(),month,day,repeat,year:repeat==='once'?year:undefined}
  })
}
export function cooperate(s,role,path,b){
  const now=Date.now()
  if(path==='/vote'){
    const {weekKey:key,dishIds}=b
    validWeek(key)
    requireValue(Array.isArray(dishIds)&&dishIds.length>0&&dishIds.length<=3)
    requireValue(dishIds.every(v=>typeof v==='string'||Number.isSafeInteger(v)))
    const ids=dishIds.map(String)
    requireValue(new Set(ids).size===ids.length&&ids.every(id=>s.menu.some(d=>String(d.id)===id&&d.active&&!d.deletedAt)))
    const votes=s.votes??=[]
    const v=votes.find(row=>row.weekKey===key)||{id:'week:'+key,weekKey:key,revision:0}
    requireValue(v.revision===b.revision&&!v.reveal,409)
    if(!v.revision)votes.push(v)
    v[role]={dishIds:ids,updatedAt:now}
    v.reveal=!!(v.chef&&v.guest)
    v.revision++
    s.version++
    return readVote(s,role,key)
  }
  requireValue(role==='chef',403)
  const o=s.orders.find(o=>String(o.id)===String(b.orderId))
  requireValue(o&&o.status===2&&(o.revision??0)===b.revision,409)
  if(path==='/review/reply'){
    requireValue(o.review,409)
    requireValue(typeof b.reply==='string'&&b.reply.trim()&&[...b.reply.trim()].length<=120)
    const reply=b.reply.trim()
    if(b.syncJournal===true){
      const notes=studio(s).notes
      const edits=[...new Set(o.items.map(i=>i.id))].map(id=>{
        const prev=notes.find(n=>n.id===id)
        const text=[prev?.text,new Date(now+28800000).toISOString().slice(0,10)+' · #'+o.id+' '+reply].filter(Boolean).join('\n')
        requireValue(text.length<=3000,422)
        return {id,text,revision:(prev?.revision||0)+1,updatedAt:now}
      })
      for(const edit of edits){
        const index=notes.findIndex(n=>n.id===edit.id)
        if(index<0)notes.push(edit)
        else notes[index]=edit
      }
    }
    Object.assign(o.review,{reply,repliedAt:now,repliedByRole:role})
  }else{
    requireValue(o.inventoryDeductedAt==null,409)
    requireValue(Array.isArray(b.items)&&b.items.length&&b.items.length<=1000)
    const stock=studio(s).stock,rows=deductionRows(o,stock)
    const seen=new Set(),skipped=[]
    const changes=[]
    for(const i of b.items){
      requireValue(typeof i.name==='string'&&typeof i.unit==='string'&&Number.isFinite(i.amount)&&i.amount>0)
      const key=normalize(i.name),item=stock.find(v=>v.id===key)
      const row=rows.find(r=>normalize(r.name)===key&&!r.reason)
      const [u,f]=metric(i.unit),[unit,factor]=metric(item?.unit||'')
      if(!item||!row||unit!==u){skipped.push(i.name);continue}
      const qty=i.amount*f/factor
      requireValue(!seen.has(key)&&qty<=row.amount+1e-8)
      seen.add(key)
      changes.push({item,qty})
    }
    if(!changes.length)return {skipped,deducted:0}
    for(const {item,qty} of changes){
      item.qty=Math.max(0,+(item.qty-qty).toFixed(8))
      item.updatedAt=now
      item.revision++
    }
    o.inventoryDeductedAt=now
    o.revision=b.revision+1
    s.version++
    return {skipped,deducted:changes.length}
  }
  o.revision=b.revision+1
  s.version++
}
