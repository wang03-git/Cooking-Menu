// Store only an unsubmitted guest draft, never recipes or credentials.
const slot='yaoyao.guest.bag.v1'
export function readDraft(){
  try{
    const raw=JSON.parse(localStorage.getItem(slot))
    if(!raw||typeof raw.cart!=='object')return
    const cart={}
    for(const [id,n] of Object.entries(raw.cart))
      if(/^[1-9]\d*$/.test(id)&&Number.isInteger(n)&&n>0&&n<=20)cart[id]=n
    return {cart,coupon:raw.coupon||'',custom:raw.custom||{},scene:raw.scene||'日常用餐',when:raw.when||'',note:typeof raw.note==='string'?raw.note.slice(0,200):'',key:typeof raw.key==='string'?raw.key:null}
  }catch{return null}
}

export function saveDraft(cart,note,key,custom,scene,when,coupon){
  try{
    if(!note&&!Object.values(cart).some(Boolean))localStorage.removeItem(slot)
    else localStorage.setItem(slot,JSON.stringify({cart,note,key,custom,scene,when,coupon}))
    return true
  }catch{return false}
}
