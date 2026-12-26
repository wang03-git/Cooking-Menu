// Resolve roles on the server. Never trust a role submitted by a public client.
export function accountRole(username,env){
  if(typeof username!=='string')return null
  const name=username.trim().toLowerCase()
  if(name===(env.GUEST_USERNAME||'cym'))return 'guest'
  if(name===(env.CHEF_USERNAME||'wtw'))return 'chef'
  return null
}
