import {clamp,colors,targetPoint} from './rules.js'

export function effects(ctx,project,ring,line){
 function dot(p,r,color,sides=7,angle=0){
  ctx.fillStyle=color;ctx.beginPath()
  for(let i=0;i<sides;i++){
   const a=angle+i*Math.PI*2/sides
   ctx.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r)
  }
  ctx.closePath();ctx.fill()
 }
 const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
 function glow(p,r,color){
  const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color);g.addColorStop(1,'#ff912000')
  ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,2*r,2*r)
 }
 function star(p,size,angle){
  ctx.fillStyle='#ffae27';ctx.beginPath()
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6+angle,r=size*(i%2?.33:1)
   ctx.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r)
  }
  ctx.closePath();ctx.fill();dot(p,size*.44,'#fffbd1')
 }
 function draw(s,scale,now,muzzles){
  const reduced=document.documentElement.hasAttribute('data-reduced-effects')
  const zoom=clamp(scale/16,.65,1.5)
  ctx.save();ctx.lineCap='round'
  const totals=new Map()
  for(const a of s.sites){
   if(a.hp>=a.max*.55)continue
   const c=targetPoint(a)
   for(let j=0;j<(reduced?1:4);j++){
    const t=(now/30+j*.25)%1
    ctx.globalAlpha=(1-t)*.83
    dot(project({x:c.x+1.5+t*2,y:c.y},(a.hp?4:1)+t*5),scale*(.6+t),'#353341',6,t)
   }
   ctx.globalAlpha=1
   if(a.hp&&a.hp<a.max*.3)star(project(c,3),zoom*(12+3*Math.sin(now)),now*.13)
  }
  for(const f of s.fx){
   const t=clamp((now-f.at)/16,0,1)
   if(t>=1)continue
   const hit=f.type==='hit',repair=f.type==='repair',boom=f.type==='destroy'||f.type==='blast'
   const p=project(f,f.material==='building'?2.9:1.35)
   ctx.globalAlpha=1
   if(['claim','built','board','lift','contest','gate'].includes(f.type)){
    ctx.globalAlpha=1-t;ring(project(f),scale*(1+4*t),colors[f.team]??'#ffcf58',1,3)
    continue
   }
   if((hit||repair)&&f.damage){
    const record=totals.get(f.target)
    totals.set(f.target,{p,damage:(record?.damage||0)+f.damage,t:Math.min(t,record?.t??1)})
   }
   if(f.fromX!=null){
    const a=project({x:f.fromX,y:f.fromY},[1.16,1.19,2.88,2.1,2.93,5.6][f.k])
    const len=Math.max(1,Math.hypot(p.x-a.x,p.y-a.y))
    const tip=muzzles.get(f.id)
    const muzzle=tip?project({x:tip.x,y:tip.z},tip.y):lerp(a,p,Math.min(.33,scale*(f.k>=2?1.95:.9)/len))
    if(repair&&t<.67){
     ctx.globalAlpha=1-t
     line(muzzle,p,'#0c694f',5);line(muzzle,p,'#7effb2',2)
     dot(lerp(muzzle,p,t*1.5),4,'#efffff')
    }else if(f.k===1&&t<.62){
     for(let j=0;j<(reduced?5:13);j++){
      const v=(j/13+t*3)%1,q=lerp(muzzle,p,v)
      ctx.globalAlpha=.92-t
      q.y-=Math.sin(j*2.35+t*15)*7*v
      dot(q,(4+v*9)*zoom,j%2?'#ff6017':'#ffd14d',5,j+t)
     }
    }else if(!repair){
     const n=f.k===2?3:f.k===0?2:1
     for(let i=0;i<n;i++){
      const u=(t-i*.11)/.27
      if(u<0||u>1)continue
      ctx.globalAlpha=Math.min(1,1.8-u*1.6)
      const tail=lerp(muzzle,p,Math.max(0,u*1.7-.85)),head=lerp(muzzle,p,Math.min(1,u*2+.18))
      if(f.k!==4){
       line(tail,head,'#a13d16',5*zoom)
       line(tail,head,'#fff2a1',2.4*zoom)
      }
      if(!reduced)glow(muzzle,zoom*(f.k===4?46:23),'#ffb521bd')
      star(muzzle,(f.k===4?22:12)*zoom*(1.15-u*.68),i+u)
     }
    }
   }
   if(repair){
    const q={x:p.x,y:p.y-t*28}
    ctx.globalAlpha=1-t
    line({x:q.x-6,y:q.y},{x:q.x+6,y:q.y},'#70ffad',4)
    line({x:q.x,y:q.y-6},{x:q.x,y:q.y+6},'#70ffad',4)
   }
   if(!hit&&!boom)continue
   const age=boom?t:Math.max(0,t-.08)
   if(hit&&t<.08)continue
   const size=zoom*(boom?f.material==='building'?72:48:16)
   if(boom){
    ctx.globalAlpha=1-age
    ring(project(f),size*(.35+age*1.6),'#fff3b1',1,4)
    for(let i=0;i<(reduced?2:9);i++){
     const a=i*2.4+f.id
     const q={x:p.x+Math.cos(a)*size*age,y:p.y+Math.sin(a)*size*age-size*age*.75}
     dot(q,size*(.21+age*.26),i%2?'#553c38':'#373640',7,a)
     if(age<.62)dot(q,size*(.5-age*.66),i%2?'#ff641c':'#ffb921',6,a)
    }
   }
   if(age<.44){
    ctx.globalAlpha=1-age*1.8
    if(!reduced)glow(p,size*2,'#ff8018ca')
    star(p,size*(1-age*2),f.id)
   }
   for(let i=0;i<(reduced?3:boom?19:7);i++){
    const a=i*2.4+f.id,r=age*size*(1.6+(i%4)*.64)
    const q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r+size*age*age*1.35}
    ctx.globalAlpha=Math.max(0,1-age*1.35)
    line(q,lerp(q,p,.18),i%2?'#fff4b7':'#ff9b19',zoom*(boom?3:2))
   }
  }
  ctx.textAlign='center';ctx.lineWidth=3.5;ctx.strokeStyle='#18252b';ctx.font='900 14px system-ui'
  for(const {p,damage,t} of totals.values()){
   if(!damage)continue
   const msg=damage>0?'−'+damage:'+'+(-damage),y=p.y-26-26*t
   ctx.globalAlpha=Math.min(1,2-2*t)
   ctx.fillStyle=damage>0?'#ffe496':'#84ffc2'
   ctx.strokeText(msg,p.x+17,y);ctx.fillText(msg,p.x+17,y)
  }
  ctx.globalAlpha=1
  for(const f of s.shots){
   const t=clamp(1-(f.end-now)/16,0,1)
   const dx=f.x-f.fromX,dy=f.y-f.fromY,start=Math.min(.91,4/Math.max(.01,Math.hypot(dx,dy)))
   const position=v=>{
    const along=start+v*(1-start)
    return project({x:f.fromX+dx*along,y:f.fromY+dy*along},3.6-2.25*v+Math.sin(v*Math.PI)*5)
   }
   const p=position(t)
   ring(project(f),3.6*scale,'#ff6144',1,3);ring(project(f),3.6*scale*t,'#ffd759')
   line(position(Math.max(0,t-.12)),p,'#ff9c26',6)
   dot(p,5,'#fff6b8')
  }
  ctx.restore()
 }
 return draw
}
