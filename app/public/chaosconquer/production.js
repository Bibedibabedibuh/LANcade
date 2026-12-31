import {clamp,neutral,types} from './rules.js'

const tau=Math.PI*2
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}

// Use the public current job only. At capacity the simulation continues
// building until the unit is finished, then waits at exactly 100%.
export function production(a,previous,ratio=1){
 const idle=!a.hp||a.owner===neutral
 if(a.kind==='crane'){
  const cool=previous?.cool>=a.cool&&a.cool?previous.cool+(a.cool-previous.cool)*ratio:a.cool
  return {transport:!idle&&cool>500,seconds:cool/20,pct:idle?0:1-cool/560}
 }
 if(a.k==null)return {running:false,wait:false,pct:0,seconds:0}
 const duration=types[a.k].time*20
 const wait=!idle&&a.progress>=duration
 const same=previous?.owner===a.owner&&previous.k===a.k&&previous.hp&&previous.progress<=a.progress
 const progress=idle?0:same&&!wait?previous.progress+(a.progress-previous.progress)*ratio:a.progress
 return {running:!idle&&!wait,wait,seconds:progress/20,pct:progress/duration}
}

export function animateFactory(m,a,job,quiet){
 const {running,wait,pct,seconds,transport}=job
 const moving=running&&!quiet
 const phase=moving?seconds*tau:0
 const open=running?(a.kind==='mill'?.96:quiet?.44:Math.max(smooth((pct-.85)/.115),job.release||0)):0
 const half=a.kind==='garage'?2.16:1.39
 const lift=transport&&!quiet?3.14*Math.sin(Math.PI*(28-seconds)/3):0
 for(const part of m.children){
  switch(part.name){
   case 'left': case 'right':
    part.position.x=(part.name==='left'?-1:1)*half*(.5+open)
    break
   case 'radar':part.rotation.y=phase/4;break
   case 'searchlight':part.rotation.y=1.05*Math.sin(phase/3);break
   case 'rifles': case 'bottles':
    part.visible=(running||wait)&&a.k===(part.name==='rifles'?0:1)
    part.position.y=4.37-(moving?.75*(1+Math.cos(phase/2)):0)
    break
   case 'welder':
    part.position.x=moving?2.16*Math.sin(phase/(a.k===2?3:2.2)):-2.2
    break
   case 'tool': case 'gun':
    part.visible=(running||wait)&&a.k===(part.name==='gun'?2:3)
    part.rotation.y=part.name==='gun'?-.58-.49*Math.sin(phase/3):-.32
    part.rotation.z=part.name==='tool'?.21+.32*Math.sin(phase/2):0
    break
   case 'turret':
    part.rotation.y=moving?-.53*(1-Math.cos(phase/5)):0
    break
   case 'furnace':part.visible=running;break
   case 'hook':part.position.y=5.13+lift;break
   case 'cables':part.scale.y=1-lift/5.02;break
  }
 }
}

// Work lights follow the actual tool tips. Screen-space glow keeps them
// readable at night without a separate GPU light for each workstation.
export function workLights(ctx,m,a,job,scale,quiet,project,point){
 if(scale<4||!job.running)return
 const phase=quiet?0:job.seconds*tau
 const weld=a.kind==='garage',tower=a.kind==='press'
 const part=weld?m.getObjectByName('welder'):tower?m.getObjectByName('searchlight'):m
 if(weld)point.set(0,-.46,1.31)
 else if(tower)point.set(0,0,.46)
 else if(a.kind==='hq')point.set(-2.39,10.06,-1.69)
 else point.set(0,1.3,3.21)
 point.applyMatrix4(part.matrixWorld)
 const p=project({x:point.x,y:point.z},point.y)
 if(p.x<-100||p.x>ctx.canvas.width+100||p.y<-100||p.y>ctx.canvas.height+100)return
 const pulse=.5+.5*Math.cos(phase*(weld?2:1))
 const r=scale*(weld?1.06:tower?1.28:a.kind==='hq'?.86:3.3)
 const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
 glow.addColorStop(0,'#fffada')
 glow.addColorStop(.24,weld?'#86eaffb0':'#ffb24799')
 glow.addColorStop(1,weld?'#53bdff00':'#ff702000')
 ctx.globalAlpha=quiet?.52:.4+.46*pulse
 ctx.fillStyle=glow
 ctx.fillRect(p.x-r,p.y-r,2*r,2*r)
 if(quiet||(!weld&&a.kind!=='mill'))return
 ctx.lineWidth=Math.max(1,scale*.066)
 for(let i=0;i<11;i++){
  const t=(job.seconds*2.35+i*.38197)%1
  const dx=Math.cos(i*7.7)*scale*(weld?1.22:.86),dy=scale*(1+.68*Math.sin(i*4))
  const y=v=>p.y+v*(v*scale*1.54-dy)
  ctx.globalAlpha=(1-t)*(.46+.54*pulse)
  ctx.strokeStyle=i%2?'#ff8b28':'#ffe796'
  ctx.beginPath();ctx.moveTo(p.x+t*dx,y(t));ctx.lineTo(p.x+(t+.09)*dx,y(t+.09));ctx.stroke()
 }
}

// Miniature cut-outs, kept legible when the product text no longer fits.
function stencil(ctx,k){
 ctx.beginPath()
 if(k===0){
  ctx.moveTo(-7,1);ctx.arc(0,1,6.1,Math.PI,2*Math.PI);ctx.lineTo(7,1)
  ctx.lineTo(7,3);ctx.lineTo(-7,3);ctx.closePath()
  ctx.rect(-4,4,8,2)
 }else if(k===1){
  ctx.moveTo(-1,-7);ctx.quadraticCurveTo(5,-3,3,0);ctx.lineTo(5,-2)
  ctx.bezierCurveTo(10,9,-9,10,-5,-1);ctx.lineTo(-3,1)
  ctx.quadraticCurveTo(0,-2,-1,-7)
 }else if(k===2){
  ctx.moveTo(-7,-2);ctx.lineTo(-5,-2);ctx.lineTo(-3,-5);ctx.lineTo(2,-5)
  ctx.lineTo(4,-2);ctx.lineTo(7,-1);ctx.lineTo(7,2);ctx.lineTo(-7,2);ctx.closePath()
  for(const x of [-4,4]){ctx.moveTo(x+2,5);ctx.arc(x,5,2,0,tau)}
 }else if(k===3){
  ctx.moveTo(-5,5);ctx.lineTo(2,-2);ctx.moveTo(1,-6);ctx.lineTo(0,-3)
  ctx.lineTo(3,0);ctx.lineTo(6,-1);ctx.lineWidth=2.6;ctx.stroke()
  ctx.beginPath();ctx.arc(-4.5,4.5,2.4,0,tau)
 }else{
  ctx.roundRect(-7,1,14,5,2.5)
  ctx.rect(-5,-4,8,4);ctx.rect(2,-4,6,2)
 }
 ctx.fill()
}

// The lower edge of the sign carries the work gauge.
export function productionPlate(ctx,p,title,color,a,job,scale,selected,quiet){
 const compact=scale<=8&&!selected
 const tiny=scale<=4&&!selected&&a.kind!=='hq'
 const crane=a.kind==='crane'
 const unit=crane?(job.transport?'Überfahrt':'Wartezeit'):types[a.k].name
 const ink=job.wait?'#ff8b44':job.release>0?'#99ffc9':'#ffce65'
 ctx.save()
 ctx.font='bold 11px system-ui'
 const value=crane?Math.ceil(job.seconds-(job.transport?25:0))+' s':job.wait?'Ⅱ LIMIT':Math.floor(job.pct*100)+'%'
 const width=tiny?22:compact?Math.ceil(ctx.measureText(title).width)+36:
  Math.ceil(Math.max(ctx.measureText(title).width+14,ctx.measureText(unit+'   '+value).width+39))
 const top=compact?-19:-36
 ctx.translate(Math.round(p.x),Math.round(p.y))
 ctx.fillStyle='#101c27f5';ctx.strokeStyle='#344752';ctx.lineWidth=1
 const x=-width/2
 ctx.beginPath()
 ctx.moveTo(x+4,top);ctx.lineTo(-x,top);ctx.lineTo(-x,0);ctx.lineTo(-x-4,4)
 ctx.lineTo(x,4);ctx.lineTo(x,top+4);ctx.closePath();ctx.fill();ctx.stroke()
 if(tiny){
  ctx.fillStyle=color;ctx.fillRect(x+1,top+5,2,12)
 }else{
  ctx.fillStyle=color;ctx.textAlign='center'
  ctx.fillText(title,compact?10:0,compact?-5:-23)
 }
 if(!compact){
  ctx.textAlign='left';ctx.fillStyle='#f7efdb';ctx.fillText(unit,x+26,-7)
  ctx.textAlign='right';ctx.fillStyle=ink;ctx.fillText(value,-x-6,-7)
 }
 ctx.fillStyle='#475157';ctx.fillRect(x+3,0,width-6,3)
 const length=(width-6)*job.pct
 ctx.fillStyle=ink;ctx.fillRect(x+3,0,length,3)
 if(!tiny){
  ctx.fillStyle='#14202b'
  for(let i=1;i<10;i++)ctx.fillRect(x+3+i*(width-6)/10,0,1,3)
  if(job.running&&!quiet&&length>4){
   ctx.fillStyle='#fff9ce';ctx.fillRect(x+length,0,3,3)
  }
 }
 ctx.translate(tiny?0:x+13,compact?-10:-11)
 ctx.fillStyle=ctx.strokeStyle=ink
 if(job.wait&&compact){
  ctx.fillRect(-5,-14,4,5);ctx.fillRect(2,-14,4,5)
 }
 if(crane){
  ctx.beginPath();ctx.moveTo(-4,-6);ctx.lineTo(1,-6);ctx.lineTo(1,0)
  ctx.arc(-1,2,3,-.85,Math.PI);ctx.lineWidth=2;ctx.stroke()
 }else stencil(ctx,a.k)
 ctx.restore()
}
