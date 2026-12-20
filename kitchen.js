export function check(ok,status=400){if(!ok)throw status}
function field(v,max=100,optional=false){
  check(typeof v==='string' && v.length<=max && (optional||v.trim()))
  return v.trim()
}
export function change(s,role,path,b){
  const find=id=>s.menu.find(d=>d.id===id)
  if(path==='/order'){
    check(role==='guest',403)
    check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100)
    const key=field(b.key)
    if(s.orders.some(o=>o.key===key))return
    const items=b.items.map(({id,qty})=>{
      const dish=find(id)
      check(dish?.active && Number.isInteger(qty)&&qty>=1&&qty<=20)
      return {...dish,qty}
    })
    s.orders.unshift({id:s.orders.length+1,key,items,note:field(b.note,200,true),date:Date.now(),status:0})
  }else if(path==='/favorite'){
    check(role==='guest',403)
    check(find(b.id)?.active)
    s.favorites=s.favorites.includes(b.id)?s.favorites.filter(id=>id!==b.id):[...s.favorites,b.id]
  }else{
    check(role==='chef',403)
    if(path==='/status'){
      const order=s.orders.find(o=>o.id===b.id)
      check(order && order.status<2 && b.status===order.status+1,409)
      order.status++
    }else if(path==='/dish'){
      check(Number.isInteger(b.time)&&b.time>0&&b.time<=999&&Number.isInteger(b.pic)&&b.pic>=0&&b.pic<=8)
      const dish={name:field(b.name,30),category:field(b.category,10),desc:field(b.desc,80,true),time:b.time,pic:b.pic,ingredients:field(b.ingredients,1000),steps:field(b.steps,5000),active:!!b.active}
      if(!b.id)s.menu.unshift({...dish,id:s.menu.length+1})
      else{
        const old=find(b.id)
        check(old && old.revision===b.revision,409)
        Object.assign(old,dish,{revision:(old.revision||0)+1})
      }
    }else throw 404
  }
  s.version++
}

export function visible(s,role){
  if(role==='guest'){
    s.menu=s.menu.filter(d=>d.active)
    for(const d of [...s.menu,...s.orders.flatMap(o=>o.items)]){
      delete d.ingredients
      delete d.steps
    }
  }
  return s
}
