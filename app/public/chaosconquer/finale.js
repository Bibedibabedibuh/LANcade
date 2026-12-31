import * as T from '../triggerfriends/three.module.min.js'
import {colors,neutral,clamp,targetPoint} from './rules.js'
const unit=t=>clamp(t,0,1)
const ease=t=>1-(1-unit(t))**3
const tau=Math.PI*2

// Absolute time from the room's presentation clock. A late viewer sees
// the current stage of the blast, without re-running earlier stages.
export function finale(world,ctx,project){
 const parts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.82}),504)
 parts.frustumCulled=false;parts.castShadow=true;parts.visible=false
 world.add(parts)
 const transform=new T.Object3D()
 const metal=[0x302a31,0xc37840,0x444c57,0xffb13b,0x5d3633]
 for(let i=0;i<parts.instanceMatrix.count;i++)parts.setColorAt(i,new T.Color(metal[i%metal.length]))
 function prepare(ruins,t,quiet){
  parts.visible=t>=0&&!!ruins.length&&!quiet
  if(!parts.visible)return
  parts.count=0
  for(const a of ruins){
   const o=targetPoint(a)
   for(let i=0;i<42;i++){
    const u=t-.21-(i%6)*.064
    if(u<0)continue
    const v=4+(i*7%13),angle=i*2.39996,flight=(v+Math.sqrt(v*v+108))/18
    const elapsed=Math.min(flight,u),r=(4+i%9)*elapsed
    const y=3+elapsed*(v-9*elapsed)
    transform.position.set(o.x+Math.cos(angle)*r,.2+Math.max(0,y),o.y+Math.sin(angle)*r)
    transform.rotation.set(i+elapsed*5,i*2+elapsed*8,i+elapsed*3)
    const size=(.26+i%5*.18)*(1-unit((u-1.6)/1.8))
    transform.scale.set(size*1.72,size*.4,size)
    transform.updateMatrix()
    parts.setMatrixAt(parts.count++,transform.matrix)
   }
  }
  parts.instanceMatrix.needsUpdate=true
 }
 function ball(p,r,c){
  ctx.fillStyle=c;ctx.beginPath()
  for(let i=0;i<9;i++)ctx.lineTo(p.x+Math.cos(i*tau/9)*r,p.y+Math.sin(i*tau/9)*r)
  ctx.closePath();ctx.fill()
 }
 function paint(s,ruins,t,scale,quiet){
  const {width:w,height:h}=ctx.canvas
  ctx.save()
  for(const site of ruins){
   const o=targetPoint(site),p=project(o)
   if(!quiet){
    for(let i=0;i<3;i++){
     const v=unit((t-.18-i*.28)/1.1)
     ctx.globalAlpha=(1-v)*.8
     ctx.strokeStyle=i===0?'#ffe9a8':'#ff9640';ctx.lineWidth=1+(1-v)*6
     ctx.beginPath();ctx.ellipse(p.x,p.y,ease(v)*scale*18,ease(v)*scale*12,0,0,tau);ctx.stroke()
    }
    for(let i=0;i<68;i++){
     const age=t-.17-i%7*.084
     if(age<=0)continue
     const angle=i*2.4,r=(2+i%8)*age
     const q=project({x:o.x+Math.cos(angle)*r,y:o.y+Math.sin(angle)*r},2+age*(7+i%8-7*age))
     ctx.globalAlpha=unit(1.38-age)
     ball(q,scale*(.11+i%4*.062),i%2?'#ff8b23':'#ffed91')
    }
   }
   for(let i=0;i<(quiet?7:29);i++){
    const u=t-.16-(i%8)*.083
    if(u<=0)continue
    const angle=i*2.4,r=(1+i%6)*ease(u)
    const q=project({x:o.x+Math.cos(angle)*r+u*u*.62,y:o.y+Math.sin(angle)*r},1+u*(2+i%7*.6))
    const size=scale*(.73+i%4*.46)*ease(u*2.6)
    ctx.globalAlpha=unit(1.1-u*.31)*(quiet?.46:.91)
    const rad=size*(1+u*.36)
    const soot=ctx.createRadialGradient(q.x,q.y-rad*.56,0,q.x,q.y,rad)
    soot.addColorStop(0,i%2?'#605155':'#7f6254')
    soot.addColorStop(.8,'#2a2531');soot.addColorStop(1,'#211d26c9')
    ball(q,rad,soot)
    if(u<1.17){
     ctx.globalAlpha*=unit(1.4-u*1.33)
     const flame=ctx.createRadialGradient(q.x-size*.16,q.y+size*.26,0,q.x,q.y,size*1.34)
     flame.addColorStop(0,'#fffde6');flame.addColorStop(.29,'#ffe07d')
     flame.addColorStop(.59,'#ff9825');flame.addColorStop(.85,'#eb4112d9')
     flame.addColorStop(1,'#8e292371')
     ball(q,size*1.34,flame)
    }
   }
   if(!quiet&&t>.2&&t<.96){
    const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,scale*14)
    glow.addColorStop(0,'#fff2ab');glow.addColorStop(1,'#ff730000')
    ctx.globalAlpha=Math.sin((t-.2)/.76*Math.PI)*.52;ctx.fillStyle=glow
    ctx.fillRect(0,0,w,h)
   }
  }
  if(!quiet&&ruins.length){
   ctx.globalCompositeOperation='lighter'
   for(let i=0;i<120;i++){
    const p=project(targetPoint(ruins[i%ruins.length]))
    const v=t-.24-(i%10)*.065
    if(v<=0||v>2.65)continue
    const a=2.4*i,r=(5+i%14)*scale
    const x=p.x+Math.cos(a)*r*v,y=p.y+Math.sin(a)*r*v*.69+scale*(v*v*3-v*6)
    ctx.globalAlpha=Math.min(1,2.65-v)
    ctx.strokeStyle=i%3?'#ff8b21':'#ffeba0';ctx.lineWidth=1+i%3
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-r*Math.cos(a)*.045,y-r*Math.sin(a)*.026);ctx.stroke()
   }
   ctx.globalCompositeOperation='source-over'
  }
  ctx.globalAlpha=1
  const edge=h*.065*ease(t*3)
  ctx.fillStyle='#111721';ctx.fillRect(0,0,w,edge);ctx.fillRect(0,h-edge,w,edge)
  const reveal=unit((t-(ruins.length?1.52:.35))/.57)
  if(reveal){
   const winner=s.winner,accent=colors[winner??neutral],size=Math.min(w/680,h/426,1.6)
   ctx.translate(w/2,h*.74);ctx.scale(size,size)
   ctx.globalAlpha=reveal
   if(!quiet)ctx.translate(0,52*(1-ease(reveal)))
   ctx.fillStyle='#121822f2'
   ctx.beginPath();ctx.moveTo(-291,-59);ctx.lineTo(291,-59);ctx.lineTo(249,56);ctx.lineTo(-249,56);ctx.fill()
   ctx.fillStyle=accent;ctx.fillRect(-290,-60,580,4)
   for(const side of [-1,1])for(let j=0;j<3;j++){
    ctx.save();ctx.translate(side*(230+j*15+14*(1-ease(reveal))),-1);ctx.transform(side,0,-.36,1,0,0)
    ctx.fillRect(0,-29,8,58);ctx.restore()
   }
   ctx.textAlign='center';ctx.font='900 16px system-ui'
   ctx.fillText(winner==null?'STAHLHAFEN':'SIEG  /  STAHLHAFEN',0,-32)
   ctx.fillStyle='#fff0ce';ctx.font='900 37px system-ui'
   ctx.fillText((winner==null?'Unentschieden':s.standings[0].label).toUpperCase(),0,9,430)
   ctx.font='bold 15px system-ui';ctx.fillText(s.reason+'   ·   '+(s.standings[0]?.score??0)+' Sektoren',0,37)
  }
  ctx.restore()
 }
 return {prepare,paint,close(){parts.dispose()}}
}
