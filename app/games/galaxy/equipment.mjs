import {W,H,upgrades,upgradeLimit,upgradeValue,salvageSeconds,fullUpgradePoints} from '../../public/galaxy/rules.js'

export const available=(p,slot)=>slot>=0&&upgradeValue(p,slot)<upgradeLimit(slot)

function choose(p){
  for(let n=1;n<=upgrades.length;n++){
    const slot=(p.cursor+n)%upgrades.length
    if(available(p,slot))return slot
  }
  return -1
}

// Keep a pending choice usable if a pickup, theft or recovery fills its slot.
function refresh(p){
  if(p.cursor<0||available(p,p.cursor))return
  p.cursor=choose(p)
  p.hint=p.cursor<0?null:{slot:p.cursor,t:0}
}

export function advanceUpgrade(p,cell=false){
  p.cursor=choose(p)
  if(p.cursor<0){
    if(!cell)return
    p.score+=fullUpgradePoints
    p.hint={points:fullUpgradePoints,t:0}
  }else{
    if(cell)p.score+=100
    p.hint={slot:p.cursor,t:0}
  }
}

export function gainUpgrade(p,slot,recovered=false){
  if(!available(p,slot))return false
  if(slot===5)p.nova++
  else p.up[slot]++
  const level=upgradeValue(p,slot)
  p.fx.push({type:'installed',id:++p.uid,t:0,slot,level})
  if(slot===1&&level===upgradeLimit(slot))p.fx.push({type:'maximum',id:++p.uid,t:0})
  refresh(p)
  if(recovered)p.hint={slot,recovered:true,t:0}
  return true
}

export function activateUpgrade(p){
  const slot=p.cursor
  if(!available(p,slot))return
  p.cursor=-1
  p.hint=null
  gainUpgrade(p,slot)
}

// Apply the difficulty penalty only to the five permanent systems. Nova
// is a consumable reserve and loses half its stock independently.
export function wreckage(p,difficulty){
  p.cursor=-1
  p.hint=null
  p.items=p.items.filter(item=>item.type!=='salvage')
  const lost=[]
  const total=p.up.reduce((sum,n)=>sum+n,0)
  const loss=difficulty===3?Math.ceil(total/2):Math.round(total*.35)
  for(let n=0;n<loss;n++){
    const slot=p.up.indexOf(Math.max(...p.up))
    p.up[slot]--
    lost.push(slot)
  }
  const reserve=Math.floor(p.nova/2)
  while(p.nova>reserve){p.nova--;lost.push(5)}
  const count=Math.min(3,Math.ceil(lost.length/2))
  const half=(count-1)*32
  const x=Math.max(56+half,Math.min(W-56-half,p.x))
  let y=Math.max(57,Math.min(H-51,p.y))
  // Don't give the equipment back automatically at the respawn point.
  if(Math.abs(x-W/2)<half+36&&Math.abs(y-292)<36)y=250
  for(let i=0;i<count;i++){
    const slot=lost[Math.floor(i*lost.length/count)]
    p.items.push({type:'salvage',slot,x:x-half+i*64,y,left:salvageSeconds})
  }
}
