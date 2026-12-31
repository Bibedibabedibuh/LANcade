import {shortLabel} from '../bot-label.js'
import {faces} from './effects.js'
import {stride,H,BUG,JUNK,COLOR,LINK,delta,wire,land,remaining,warningMs,fuseMs} from './rules.js'

export function boards(art,cast,t,effects){
 const {g,colors,ink,white,accent,yellow,red,box,line,dot,center,txt,piece,glow}=art
 const {enemy}=cast
 function fuse(ms,x,y,w,s,still){
  const top=y+4*s,hot='#ff7745',progress=1-ms/fuseMs
  const pulse=still?0:.5+.5*Math.sin(ms*.011)
  // The cut line marks exactly the four visible rows the server clears.
  box(x,y,w,4*s,'#fe432945')
  line([x,y,x,top,x+w,top,x+w,y],hot,6)
  for(let u=x;u<x+w;u+=s*.54){
   line([u,top-s*.16,u+s*.13,top-.5],yellow,4)
  }
  if(!still){
   const scan=y+progress*4*s
   line([x,scan,x+w,scan],yellow,3)
   for(let i=0;i<18;i++){
    const phase=(ms/560+i*.618)%1
    box(x+w*((i*7)%18+.5)/18,scan-phase*s*.63,3,3+6*phase,white)
   }
  }
  const cx=x+w/2,cy=top+1.55*s
  art.group(cx,cy,s/50,()=>{
   box(-190,-58,380,116,'#130e20f7',14,hot,2)
   glow(-129,0,66+5*pulse,'#ff52245f')
   dot(-129,0,39,'#281629','#763c39',5)
   g.beginPath();g.arc(-129,0,39,-Math.PI/2,Math.PI*2*ms/fuseMs-Math.PI/2)
   g.strokeStyle=yellow;g.lineWidth=5;g.stroke()
   center(Math.ceil(ms/1000),-129,0,48,white)
   txt(t('SICHERUNG','FUSE TRIPPED'),-65,-20,31,yellow)
   txt(t('4 Reihen werden geleert','Clearing the top 4 rows'),-65,17,19,white)
   for(let i=0;i<14;i++)box(-65+i*16,36,13,4,i<progress*14?yellow:'#6e3840',1)
  })
 }
 function badge({q,u,v,w,h},own,s,team,bounds,occupied){
  const tint=q.tint||(own?accent:yellow)
  const [r,g,b]=tint.slice(1).match(/../g).map(x=>parseInt(x,16))
  const fg=.299*r+.587*g+.114*b>146?ink:white
  const name=Array.from(shortLabel(q.name.trim(),q.level!=null,3).toUpperCase()).slice(0,3).join('')
  const intent=own&&q.intent,kind=intent?.status
  const marker=own?s*.45:0
  const width=s*(intent?1.84:1.25)+marker,height=s*.46
  // Prefer the familiar tab above the chip. Move it alongside the chip
  // when the tab would hide a neighbouring pair or its name.
  const left=u-width/2-s*.08,right=u+w+width/2+s*.08
  const places=[[u+w/2,v-s*.15],[right,v+s*.3],[left,v+s*.3],[u+w/2,v+h+s*.15]]
  const rects=places.map(([cx,cy])=>({u:Math.max(bounds.left,Math.min(cx-width/2,bounds.right-width)),v:cy-height/2,w:width,h:height}))
  const tag=rects.find(r=>r.v+r.h<=bounds.bottom&&!occupied.some(o=>o.q!==q&&
   o.u<r.u+r.w&&r.u<o.u+o.w&&o.v<r.v+r.h&&r.v<o.v+o.h))||rects[0]
  occupied.push(tag)
  const cy=tag.v+height/2
  box(u+1,v+1,w-2,h-2,null,s*.44,ink,5)
  box(u+1,v+1,w-2,h-2,null,s*.44,tint,own?3.5:2.5)
  box(tag.u,tag.v,width,height,tint,s*.09,team?white:ink,team?3:1)
  if(own){
   const x=tag.u+marker*.56
   box(x-s*.21,cy-s*.2,s*.42,s*.4,ink,s*.07)
   art.poly([x-s*.16,cy-s*.1,x+s*.16,cy-s*.1,x,cy+s*.12],white)
  }
  center(name,tag.u+marker+s*.625,cy,s*.34,fg)
  if(!intent)return
  const cx=tag.u+width-s*.31
  box(cx-s*.28,cy-s*.2,s*.56,s*.4,ink,s*.09)
  if(kind==='sent')dot(cx,cy,s*.105,null,white,2)
  else if(kind==='waiting'){
   dot(cx-s*.105,cy,s*.072,yellow);dot(cx+s*.105,cy,s*.072,yellow)
  }else if(kind==='applied'){
   line([cx-s*.14,cy,cx-s*.035,cy+s*.09,cx+s*.15,cy-s*.1],accent,2)
  }else{
   line([cx-s*.14,cy,cx+s*.14,cy],red,3)
   const a=intent.action
   const side=a==='drop'?'down':a==='cw'||a==='ccw'?q.active.d%2?'right':'up':a
   const vertical=side==='left'||side==='right'
   const x=side==='left'?u+3:side==='right'?u+w-3:u+w/2
   const y=side==='up'?v+3:side==='down'?v+h-3:v+h/2
   const dx=vertical?0:s*.27,dy=vertical?s*.27:0
   const bar=[x-dx,y-dy,x+dx,y+dy]
   line(bar,ink,7);line(bar,red,4)
  }
 }
 function beacon(x,y,s,c,ms,still,index){
  const hue=colors[c],clock=ms/1000+index*.47
  const pulse=still?.72:.5-.5*Math.cos(clock*4.4)
  g.save()
  g.globalCompositeOperation='lighter'
  g.globalAlpha=.5+.4*pulse
  glow(x,y,s*(.83+.28*pulse),hue+'cb')
  glow(x,y,s*.63,hue+'e0')
  if(!still)for(let j=0;j<12;j++){
   const age=(clock*(.74+.13*(j%3))+j*.38197)%1
   const angle=j*2.4+index+age*.47
   const radius=s*(.38+age*(.49+.15*(j%3)))
   const u=x+Math.cos(angle)*radius,v=y+Math.sin(angle)*radius-s*.21*age*age
   const size=s*(.026+.017*(j%3))*(1-age*.55)
   g.globalAlpha=Math.sin(age*Math.PI)
   glow(u,v,size*3,hue+'cd')
   dot(u,v,size,hue)
  }
  g.restore()
 }
 function frameGlass(x,y,w,h,s,cols,v,own){
  const {grad}=art
  const rail=own&&!v.overview&&v.cues.find(e=>e.kind==='royale'||e.kind==='clear'&&e.n>=3)
  const light=rail?(rail.kind==='royale'?red:rail.n>=4?yellow:accent):'#67dfeb'
  box(x-17,y-15,w+34,h+37,'#000a23b8',32)
  box(x-17,y-18,w+34,h+36,grad(x,y,x+w*.25,y+h,'#206487','#103251','#061932','#164562'),32,
   grad(x,y,x,y+h,'#8bffef','#307ba1','#184162','#5aced9'),1.8)
  box(x-12,y-12,w+24,h+24,'#020f26',27,'#76daf835',1.5)
  // Both edges stay outside the playfield clip. Never paint across a cell.
  for(const d of [-1,1]){
   const u=d<0?x-9:x+w+9
   line([u,y+22,u,y+h-22],light+'48',2)
   if(rail){
    line([u,y+22,u,y+h-22],light,3)
    if(!v.still)for(let k=0;k<6;k++){
     const a=y+22+((rail.f+k/6)%1)*(h-66)
     glow(u,a,18,light+'95');box(u-2,a,4,22,white,2)
    }
   }
   for(const a of [y,y+h]){
    const dy=a===y?1:-1
    line([u,a+49*dy,u,a+17*dy,u-d*7,a-2*dy,u-d*24,a-9*dy,u-d*53,a-9*dy],light,2.4)
    dot(u,a+54*dy,2.1,white)
   }
  }
  if(!v.overview&&cols<=18){
   g.beginPath()
   for(let j=2;j<=H-2;j++){
    const length=j%2?3:6,a=y+j*s
    g.moveTo(x-3,a);g.lineTo(x-3-length,a)
    g.moveTo(x+w+3,a);g.lineTo(x+w+3+length,a)
   }
   g.strokeStyle='#7edff597';g.lineWidth=1.5;g.stroke()
  }
  box(x,y,w,h,grad(x,y,x,y+h,'#0c2946','#061d36','#04152e','#081f39'),20,'#4689a8',1.6)
 }
 function grid(p,x,y,s,view,header=false){
  const {ms,prefs,time,still}=view
  const W=stride(p.grid),w=W*s,h=H*s,cells=p.grid
  const px=i=>x+i%W*s,py=i=>y+(H-1-Math.floor(i/W))*s
  frameGlass(x,y,w,h,s,W,view,p===view.p)
  if(view.guideStart!=null){
   effects.guide(view,x,y,s)
   g.beginPath();g.roundRect(x,y,w,h,20)
  }
  g.save();g.clip()
  const style=globalThis.lcPersonal?.grid
  if(style!==2){
   g.beginPath()
   for(let i=1;i<W;i++){g.moveTo(x+i*s,y);g.lineTo(x+i*s,y+h)}
   for(let j=1;j<H;j++){g.moveTo(x,y+j*s);g.lineTo(x+w,y+j*s)}
   g.strokeStyle=style===1?'#83b1c9':'#335877a1'
   g.lineWidth=1;g.stroke()
  }
  function pair(i,j,a,b){
   const vertical=Math.abs(i-j)===W,swap=vertical?i<j:i>j
   piece(Math.min(px(i),px(j)),Math.min(py(i),py(j)),s,swap?b:a,swap?a:b,prefs.shell,vertical)
  }
  const frame=faces(p,ms,still)
  const {ceiling,nextCeiling,next}=view.progress
  if(nextCeiling>ceiling&&next<view.end&&next-time<=2000){
   g.setLineDash([9,7])
   line([x,y+nextCeiling*s,x+w,y+nextCeiling*s],red,3)
   g.setLineDash([])
  }
  for(const col of p.aim||[])center('▼',x+(col+.5)*s,y+13,20,red)
  if(ceiling){
   box(x,y,w,ceiling*s,'#fe52711d')
   line([x,y+ceiling*s,x+w,y+ceiling*s],red,3)
  }
  // Keep the aim path below the chips so their symbols stay readable.
  for(const {x:col} of p.inbox){
   const u=x+col*s
   box(u,y,s,h,'#fe52711a')
   g.setLineDash([3,8])
   line([u+s/2,y+s,u+s/2,y+h],'#ff91ae',2)
   g.setLineDash([])
  }
  // Place the light behind all pieces, even when two hotspots touch.
  p.targets?.forEach((i,n)=>{
   if(cells[i]&BUG)beacon(px(i)+s/2,py(i)+s/2,s,cells[i]&COLOR,ms,still,n)
  })
  const port=view.viewport
  for(let i=0;i<W*H;i++){
   const v=cells[i]
   if(!v)continue
   const c=v&COLOR,k=v&LINK,u=px(i),a=py(i)
   if(port&&(u+2.2*s<port.x||u-.2*s>port.x+port.w))continue
   if(k===wire[0])pair(i,i+1,c,cells[i+1]&COLOR)
   else if(k===wire[3])pair(i,i+W,c,cells[i+W]&COLOR)
   else if(v&BUG){
    enemy(u,a,c,s,frame(i,c))
    const n=p.targets?.indexOf(i)??-1
    if(n>=0){
     dot(u+s*.22,a+s*.22,s*.195,colors[c],ink,1.5)
     center(n+1,u+s*.22,a+s*.22,s*.31,ink)
    }
   }else if(!k){
    piece(u,a,s,c,0,prefs.shell)
    if(v&JUNK)for(let j=0;j<3;j++)line([u+s*(.29+j*.16),a+s*.83,u+s*(.37+j*.16),a+s*.72],white,s*.043)
   }
  }
  const shared=view.options.mode==='shared'
  if(shared)for(const peer of view.players){
   if(peer===p||!peer.active||peer.quit)continue
   const other=peer.active,j=other.i+delta(other.d,W)
   pair(other.i,j,other.a,other.b)
  }
  const a=p.active
  if(a&&!p.quit&&p.intent?.status==='landing'){
   // Keep the intended footprint visible through intervening snapshots,
   // even with the ghost turned off. Only a real drop event closes the edge.
   const [i,j]=land(cells,a)
   g.save()
   g.globalAlpha=.76
   pair(i,j,a.a,a.b)
   g.restore()
   for(const k of [i,j]){
    const u=px(k),v=py(k)+s*.92
    for(const dir of [-1,1]){
     const edge=u+s*(.5+.34*dir)
     line([edge,v-s*.12,edge,v,edge-dir*s*.17,v],white,2.5)
    }
   }
  }else if(a&&!p.quit){
   const j=a.i+delta(a.d,W)
   if(p===view.p&&prefs.ghost&&!view.overview){
    land(cells,a).forEach((i,n)=>{
     if(i===a.i||i===j)return
     const k=n?a.b:a.a,col=colors[k]
     box(px(i)+4,py(i)+4,s-8,s-8,'#02182ad9',7,'#001324',4)
     art.symbol(px(i)+s/2,py(i)+s/2,k,s*.136,col)
     g.setLineDash([6,4])
     box(px(i)+5,py(i)+5,s-10,s-10,null,6,col,2)
     g.setLineDash([])
    })
   }
   pair(a.i,j,a.a,a.b)
  }
  for(const i of p.hits){
   glow(px(i)+s/2,py(i)+s/2,s*.84,colors[cells[i]&COLOR]+'95')
   box(px(i)+s*.05,py(i)+s*.05,s*.9,s*.9,null,s*.21,white,s*.065)
  }
  for(const {x:col,c,at} of p.inbox){
   const u=x+col*s
   piece(u+s*.1,y+s*.1,s*.8,c,0,prefs.shell)
   const f=at==null?1:Math.max(0,1-(time-at)/warningMs)
   g.beginPath();g.arc(u+s/2,y+s/2,s/2-2,-Math.PI/2,Math.PI*2*f-Math.PI/2)
   g.lineWidth=4;g.strokeStyle=red;g.stroke()
   if(!f)center('↓',u+s/2,y+s+6,25,red)
  }
  if(p===view.p&&!view.overview)effects.paint(view,x,y,s)
  const status=p.outAt!=null?t('AUSGESCHIEDEN','ELIMINATED'):p.quit?'DNF':p.finish!=null?t('BEREINIGT','CLEAN'):time<0?String(Math.ceil(-time/1000)):''
  const trip=shared?view.players.find(q=>q.fuse):p
  if(!status&&trip?.fuse)fuse(trip.fuse,view.viewport?.x??x,y,view.viewport?.w??w,s,still)
  if(status){
   box(x+w*.11,y+h*.4,w*.78,96,'#031932ed',16)
   center(status,x+w/2,y+h*.4+46,46,p.finish!=null?accent:yellow)
  }
  g.restore()
  if(shared){
   const bounds={left:port?.x??x,right:port?port.x+port.w:x+w,bottom:y+h}
   const actors=[]
   for(const q of view.players){
    if(!q.active||q.quit)continue
    const {i,d}=q.active,j=i+delta(d,W)
    const u=Math.min(px(i),px(j)),v=Math.min(py(i),py(j))
    const width=d%2?s:2*s,height=(d%2?2*s:s)-Math.max(0,y-v)
    if(height<=2||u+width<=bounds.left||u>=bounds.right)continue
    actors.push({q,u,v:Math.max(y,v),w:width,h:height})
   }
   const occupied=actors.slice()
   for(const actor of actors)badge(actor,actor.q===p&&!view.spectating,s,view.team?.includes(actor.q.field),bounds,occupied)
  }
  if(header){
   txt(p.name.slice(0,16),x,y-45,24,p.tint||(p===view.p?accent:white))
   txt(remaining(p)+' '+(p.targets?t('Herde','targets'):t('Viren','viruses')),x+w,y-45,22,accent,'right')
  }
 }
 return {grid}
}
