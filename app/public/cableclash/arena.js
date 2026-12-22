// Shared by the server, bot search and client collision warning.
export const arenaFlags=['wrap','tunnels','obstacles']
export function adjacent({w,h},cell,d,wrap=false){
  if(cell<0)return -1
  if(d===0)return cell%w===w-1?(wrap?cell-w+1:-1):cell+1
  if(d===2)return cell%w===0?(wrap?cell+w-1:-1):cell-1
  const to=cell+(d===1?w:-w)
  if(to<0||to>=w*h)return wrap?(to+w*h)%(w*h):-1
  return to
}
export function move(s,cell,d){
  const c=adjacent(s,cell,d,s.options.wrap)
  if(c<0||s.blocks.includes(c))return -1
  const [a,b]=s.portals
  return c===a?b:c===b?a:c
}
