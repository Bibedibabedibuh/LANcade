// One byte per cell. Keep a separate bit for green and use three bits for
// the four connector directions, so detached green pieces are never empty.
export const W=9,H=14,SIZE=W*(H+2),BUG=4,LINK=56,GREEN=64,COLOR=3|GREEN,JUNK=128
export const offset=[1,-W,-1,W],wire=[8,24,16,32]
export const hues=four=>four?[1,2,3,GREEN]:[1,2,3]
export const remaining=p=>p.targets?p.targets.filter(i=>p.grid[i]&BUG).length:p.left
export const goal=o=>o.mode==='focus'?3:o.bugs
export const warningMs=2500,protectionMs=10000
export const closingMs=3600,fuseMs=3000
export const stride=grid=>grid.length/(H+2)
export const delta=(d,w)=>d===1?-w:d===3?w:offset[d]
export const partner=(v,w=W)=>delta(wire.indexOf(v&LINK),w)||0
export const coop=mode=>['shared','swap','boss'].includes(mode)
export const survival=mode=>mode==='last'||mode==='royale'
export const continuous=mode=>survival(mode)||mode==='rush'||mode==='boss'
export const newModes={shared:'Shared Memory',swap:'Hot Swap',boss:'Boss Infection',last:'Last System Standing',rush:'Virus Rush',royale:'Infection Royale'}
export const swapMs=15000
export function compareRace(a,b,mode){
 const exited=Number(!!a.quit)-Number(!!b.quit)
 if(exited||coop(mode))return exited
 if(mode==='rush')return b.kills-a.kills||a.faults-b.faults
 if(survival(mode))return (b.outAt??Infinity)-(a.outAt??Infinity)||b.kills-a.kills
 return (a.finish??Infinity)-(b.finish??Infinity)||remaining(a)-remaining(b)||(remaining(a)?a.faults-b.faults:0)
}
export const defaults={mode:'sprint',bugs:15,speed:650,seconds:120,wins:1,hold:false,four:false,repeat:false}
export const choices={mode:['sprint','short','focus',...Object.keys(newModes)],bugs:[9,15,24],speed:[900,650,425],seconds:[60,120,180,300,420,600,0],wins:[1,2,3,4,5],hold:[false,true],four:[false,true],repeat:[false,true]}
export function fits(grid,i,d){
 const W=stride(grid),j=i+delta(d,W)
 return i>=0&&i<grid.length&&j>=0&&j<grid.length&&Math.abs(i%W-j%W)<=1&&!grid[i]&&!grid[j]
}
export function move(grid,p,a){
 const {i,d}=p,W=stride(grid)
 if(a==='cw'||a==='ccw'){
  const dir=(d+(a==='cw'?1:3))%4
  // i follows the first colour. The footprint stays anchored at bottom left.
  const base=Math.min(i,i+delta(d,W))
  const j=base-Math.min(0,delta(dir,W))
  if(fits(grid,j,dir))return {...p,i:j,d:dir}
  if(!(dir%2)&&base%W&&fits(grid,j-1,dir))return {...p,i:j-1,d:dir}
 }else if(a==='left'||a==='right'||a==='down'){
  const k=a==='left'?-1:a==='right'?1:-W
  if(Math.abs((i+k)%W-i%W)<=1&&fits(grid,i+k,d))return {...p,i:i+k}
 }
 return p
}
export function land(grid,p){
 const W=stride(grid)
 let i=p.i
 while(fits(grid,i-W,p.d))i-=W
 return [i,i+delta(p.d,W)]
}
export function place(g,p){
 const cells=land(g,p)
 const [i,j]=cells
 g[i]=p.a|wire[p.d]
 g[j]=p.b|wire[(p.d+2)%4]
 return cells
}
