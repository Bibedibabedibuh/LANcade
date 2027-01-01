import {sectorKit,clamp,fall,height,smooth} from './rules.js'

// Metres in road coordinates. Only the presentation uses this clock.
// The server has already frozen the final distance, controls and rank.
export const depths=[24,10,15]
export const crashHold=p=>fall(p?.cause)?70:64
const ease=x=>smooth(clamp(x,0,1))
export function descent(){
  const stride=5,points=new Float32Array(321*stride),f={}
  let id,exit,block,n
  function solve(p,b,run){
    id=p.id;exit=p.exit;block=b
    const g=b.gates.find(g=>fall(g.k)&&g.end===p.pitEnd)||
      b.gates.find(g=>fall(g.k)&&g.end>=run.d&&g.start<=run.d+1)
    const sector=sectorKit(b.sector),w=(g?.n||p.n)*2+(p.branch<0?1.25:0),end=p.pitEnd??g?.end??(run.d+run.v*.06)
    const start=g?.start??run.d,low=p.low||p.reason==='release',early=p.reason==='early'
    const damaged=!!p.crash||p.hits>1
    const sweep=p.sweep||0
    const steering=p.merge?0:Math.sign(p.to-p.x)*4*sweep*(1-sweep)
    const dir=Math.sign(steering)||Math.sign(p.crash?.side)||((p.slot&1)?-1:1)
    let z=run.d,x=p.x*4,y=.99+height(p)-(low?.5:0)
    let dx=steering*25+dir*(damaged?4.7:1.6),v=run.v/3.6
    // A forced dive still has the downward jet. Otherwise the unsupported
    // nose pitches down and deflects the remaining thrust into the shaft.
    let vy=low?-35:early?-9:p.reason==='late'?1:-1
    let graze=-1,side=0,surface
    const dt=1/240
    for(n=0;n<=320;n++){
      if(n){
        const sec=n*dt
        const thrust=Math.min(1,sec*8)*Math.max(0,1-sec*1.6)
        vy-=(9.81+thrust*(low?58:damaged?83:63))*dt
        v*=1-dt*(low?1.95:.18+thrust*.64)
        y+=vy*dt;x+=dx*dt;z+=v*dt
        // Wing envelope against the retaining wall and the hot pipe runs.
        const pipe=sector===1&&(Math.abs(y+1)<.61||Math.abs(y+5)<.61)
        const limit=w-(pipe?1.98:1.61)
        if(Math.abs(x)>limit&&Math.sign(dx)===Math.sign(x)){
          side=Math.sign(x);x=side*limit
          if(graze<0)graze=n
          dx*=-.39;v*=.84;vy-=4
        }
        // Each eight-metre cell uses the same dimensions as shaftShell.
        const cell=Math.floor(z/8)*8+4
        const near=cell>start&&cell<end
        if(near&&sector===2&&Math.abs(z-cell)<1.86&&Math.abs(Math.abs(x)-w*.37)<1.42&&y<=-2.7&&y>=-13)
          surface='reactor'
        if(near&&sector===0&&Math.abs(z-cell)<.81&&Math.abs(y+6.6)<.66)surface='girder'
        if(y<=-depths[sector]+.7)surface=sector===1?'melt':'floor'
        const nose=Math.max(.56,2.38*Math.cos(Math.atan2(-vy,v)))
        if(z+nose>=end){
          z=Math.max(run.d,end-nose)
          if(!surface)surface=y>-.85?'lip':sector===1&&Math.abs(y+2.6)<.86?'pipe':'wall'
        }
      }
      const j=n*stride
      points[j]=z-run.d;points[j+1]=x-p.x*4;points[j+2]=y
      points[j+3]=Math.atan2(vy,v);points[j+4]=Math.hypot(v,vy,dx)*3.6
      if(surface)break
    }
    n=Math.min(n,320)
    const contact=clamp(n*.25+Math.min(n*.35,11),5,30)
    f.sector=sector;f.surface=surface;f.contact=contact;f.start=start;f.end=end
    f.dir=dir;f.side=side;f.steer=steering;f.damaged=damaged
    f.view=early||Math.abs(steering)>.28||surface==='lip'?'impact':low||surface==='floor'||sector===1?'edge':'chase'
    f.graze=graze;f.width=w
  }
  return (p,t,b,run)=>{
    if(p.exit==null||!fall(p.cause)){exit=null;return null}
    if(exit!==p.exit||id!==p.id||block!==b)solve(p,b,run)
    const elapsed=Math.max(0,t-exit),u=Math.min(1,elapsed/f.contact)
    // Hermite retiming starts at real speed and slows over the last
    // ten presentation ticks. Use exactly the same sample on every client.
    const slope=clamp(f.contact*4/n,.7,2.6)
    const at=n*(smooth(u)+u*(1-u)*(slope*(1-u)-.33*u))
    const i=Math.min(n-1,Math.floor(at)),j=i*stride,k=at-i
    f.t=elapsed;f.u=u;f.age=elapsed-f.contact
    f.travel=points[j]*(1-k)+points[j+5]*k
    f.x=points[j+1]*(1-k)+points[j+6]*k
    f.y=points[j+2]*(1-k)+points[j+7]*k
    f.pitch=(points[j+3]*(1-k)+points[j+8]*k)*ease(u*3)-u*u*.26
    f.speed=f.age<0?points[j+4]*(1-k)+points[j+9]*k:0
    f.scrape=f.graze<0?-1:(at-f.graze)/4
    f.roll=f.dir*(.16+(f.damaged?1.43:.21))*u*u+f.steer*u*.66
      -(f.scrape>=0?f.side*.51*ease(f.scrape/4):0)
    f.power=(1+.47*Math.sin(Math.min(1,u*2.7)*Math.PI))*(1-ease((u-.24)*1.6))
    f.quiet=ease((f.age+7)/2.2)
    return f
  }
}
