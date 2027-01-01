import {trailEdge,meshBase} from './alpine.js'
import {trapMesh,rottenSpan,boards,deck,crossings,bogSlot,trapCount,bog,bogCenter,bogDepth,fractures,supportSlot} from './alpine-traps.js'

export function trapArt({start,finish,vertex,tri,quad,page,planks,wood,gravel,snow,frost,rand,baked}){
  const end=i=>finish(trapMesh-meshBase+i,true)
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  const ends=[rottenSpan,rottenSpan+1].map(i=>[trailEdge(i,-1),trailEdge(i,1)])
  function board(side,v,h=0){
    const [a,b]=ends.map(([l,r])=>lerp(l,r,(side+120)/240))
    return lerp(a,b,v).map((w,k)=>w-deck[k]+(k===1?h:0))
  }
  start()
  quad(board(-120,0),board(120,0),board(120,1),board(-120,1),-planks,1,0,rottenSpan,rottenSpan+1)
  end(trapCount)

  // Each cross plank tears along two irregular grain lines. Leave the stubs
  // bolted to the stringers while the rotten centre falls independently.
  const teeth=[0,5,-4,9,-2,3,-6,0]
  function piece(i,part){
    const [left,right]=fractures[i]
    const sag=[1,4,3,8,5,4,3,1][i]
    const shade=part===1?.59+.09*(i%3):.93+.04*(i%3)
    const strips=teeth.map((_,j)=>{
      const v=(i+j/(teeth.length-1))/boards
      const a=Math.max(-113,left+teeth[(i+j)%teeth.length]),b=right-teeth[(i*3+j)%teeth.length]
      const gap=1.5+(i%3)*.65
      const low=part===0?-120:part===1?a+gap:b
      const high=part===0?a:part===1?b-gap:12
      function point(x,h){
        const splinter=part===0?Math.max(0,x+109):Math.max(0,-x)
        const y=h-(part===1?sag+(v*boards-i-.5)*(i%2?5:-3):splinter*(i%3===0?.34:.09))
        return {p:board(x,v,y),u:(x+120)/240,v:rottenSpan+v}
      }
      return [point(low,0),point(high,0),point(low,-7),point(high,-7)]
    })
    for(let j=1;j<strips.length;j++){
      const [a,b,c,d]=strips[j-1],[e,f,g,h]=strips[j]
      for(const {p,u,v} of [a,b,f,a,f,e])vertex(p,-planks,u,v,shade)
      quad(c.p,d.p,h.p,g.p,-wood,.49)
      if(part>0)quad(a.p,e.p,g.p,c.p,26,.76)
      if(part<2)quad(b.p,f.p,h.p,d.p,28,.76)
    }
    for(const [a,b,c,d] of [strips[0],strips.at(-1)])quad(a.p,b.p,d.p,c.p,4,.83)
  }
  start()
  // Stop the bend at the centre support. The sound lane stays level.
  for(const [x,v] of [[12,0],[120,0],[120,1],[12,0],[120,1],[12,1]])
    vertex(board(x,v),-planks,(x+120)/240,rottenSpan+v,1)
  for(let i=0;i<boards;i++){
    piece(i,0);piece(i,2)
    for(const x of [-116,16,112]){
      const v=(i+.5)/boards
      quad(board(x-1.6,v-.014,.4),board(x+1.6,v-.014,.4),board(x+1.6,v+.014,.4),board(x-1.6,v+.014,.4),3,.7)
    }
  }
  function beam(l,r,a,b,h){
    const p=board(l,a,h),q=board(r,a,h),s=board(l,b,h),t=board(r,b,h)
    quad(p,q,t,s,-wood,.54)
    for(const x of [l,r])quad(board(x,a,h),board(x,b,h),board(x,b,h-16),board(x,a,h-16),4)
    for(const v of [a,b])quad(board(l,v,h),board(r,v,h),board(r,v,h-16),board(l,v,h-16),4)
  }
  beam(-120,-107,0,1,-7)
  beam(-6,10,0,1,-7)
  beam(-119,12,0,.105,-23)
  beam(-119,12,.91,1,-23)
  end(supportSlot)
  for(let i=0;i<boards;i++){
    start()
    piece(i,1)
    end(i)
  }
  const bark=page((x,y)=>{
    const ridge=y+4*Math.sin(x*.044+y*.19)+2*Math.sin(x*.09)
    return [0x734127,(ridge%23<4?-28:ridge%23<7?21:0)+rand()*22]
  })
  // The procedural bark used one random sample per texel before the logs.
  // Keep the existing scenery sequence even when loading that layer directly.
  if(baked)for(let i=0;i<65536;i++)rand()
  for(const [i,event] of crossings.entries()){
    start()
    if(event.snow){
      // Packed leading edge with smaller clods following the powder front.
      for(const [x,y,z,r] of [[0,0,0,35],[-20,-3,-23,18],[22,3,-17,22],[12,21,5,14]]){
        const ring=Array.from({length:7},(_,k)=>{
          const a=k*Math.PI*2/7,d=r*(.83+.28*rand())
          return [x+Math.cos(a)*d,y+Math.sin(a)*d,z+rand()*8-4]
        })
        for(const [k,a] of ring.entries()){
          const b=ring[(k+1)%ring.length]
          tri(a,b,[x,y,z+r],-snow,.83+rand()*.2)
          tri(a,b,[x,y,z-r],-frost,.78+rand()*.19)
        }
      }
    }else{
      // Bark along the grain, pale exposed sapwood and heartwood rings.
      const point=(x,r,j)=>[r*Math.cos(j*Math.PI/5),r*Math.sin(j*Math.PI/5),x]
      for(let j=0;j<10;j++){
        const k=j+1
        quad(point(-58,24,j),point(58,24,j),point(58,24,k),point(-58,24,k),-bark,.74+rand()*.32)
        for(const x of [-58,58]){
          for(const [r,s,c] of [[24,20,4],[20,15,28],[15,13,26],[13,7,28],[7,4,26]])
            quad(point(x,r,j),point(x,r,k),point(x,s,k),point(x,s,j),c)
          tri(point(x,4,j),point(x,4,k),[0,0,x],4)
        }
      }
    }
    end(boards+i)
  }
  // Paint wet earth into the existing gravel. The alpha channel fades out
  // through churned dirt, tyre tracks and small patches of displaced mud.
  const mud=page((x,y)=>{
    const u=(x+.5)/256,v=(y+.5)/256
    const wave=Math.sin(.21*y+.8*Math.sin(.11*x))+.54*Math.sin(.34*x+.29*y)
    const rut=Math.abs(Math.abs(u-.5+.012*Math.sin(v*9)+.004*wave)-.205)
    const depth=bogDepth(u,v)
    const noise=rand()-.5
    const d=depth+.016*wave+noise*.034+.044*Math.max(0,1-rut*25)
    const mask=Math.max(0,Math.min(1,.57+6*d))
    const alpha=255*mask*mask*(3-2*mask)
    const flow=Math.sin(y*.13+2*Math.cos(.063*x)+Math.sin(.21*x))+.37*wave
    const pool=d>.03&&(rut<.038+.009*flow||d>.08&&flow>1.04)
    const glint=pool&&wave>.96&&flow>.5
    const tone=glint?0x76614e:pool?0x48352a:d<.04?0x805733:0x5d402c
    return [tone,noise*(pool?10:29)+wave*5+flow*7+6*Math.cos(.087*x+.052*y),alpha]
  })
  for(const wet of [false,true]){
    start()
    for(let i=bog.from;i<bog.to;i++){
      const edge=(j,side)=>trailEdge(j,side).map((v,k)=>v-bogCenter[k])
      const a=edge(i,-1),b=edge(i,1),c=edge(i+1,1),d=edge(i+1,-1)
      for(const [p,u,v] of [[a,0,i],[b,1,i],[c,1,i+1],[a,0,i],[c,1,i+1],[d,0,i+1]])
        vertex(p,-gravel,u,(v-bog.from)/(bog.to-bog.from),1,frost,wet?mud:0)
    }
    end(wet?bogSlot:trapCount+1)
  }
}
