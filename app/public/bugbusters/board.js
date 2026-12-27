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
 function badge(q,own,u,v,s,team,top){
  const vertical=q.active.d%2,w=vertical?s:2*s,h=(vertical?2*s:s)-Math.max(0,top-v)
  v=Math.max(top,v)
  if(h<=2)return
  const tint=q.tint||(own?accent:yellow)
  const [r,g,b]=tint.slice(1).match(/../g).map(x=>parseInt(x,16))
  const fg=.299*r+.587*g+.114*b>146?ink:white
  const name=Array.from(q.name.trim().toUpperCase()).slice(0,3).join('')
  const width=s*1.25,cy=v-s*.15
  box(u+1,v+1,w-2,h-2,null,s*.44,ink,5)
  box(u+1,v+1,w-2,h-2,null,s*.44,tint,own?3.5:2.5)
  box(u+(w-width)/2,cy-s*.23,width,s*.46,tint,s*.09,team?white:ink,team?3:1)
  center(name,u+w/2,cy,s*.34,fg)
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
 function grid(p,x,y,s,view,header=false){
  const {ms,prefs,time,still}=view
  const W=stride(p.grid),w=W*s,h=H*s,cells=p.grid
  const px=i=>x+i%W*s,py=i=>y+(H-1-Math.floor(i/W))*s
  box(x-17,y-18,w+35,h+37,'#54e1e11a',32,'#9bffe395',2)
  box(x,y,w,h,'#031932e8',20,'#75e4ef7f',2)
  g.save();g.clip()
  const style=globalThis.lcPersonal?.grid
  if(style!==2){
   const gridColor=style===1?'#83b1c9':'#2a4662'
   for(let i=1;i<W;i++)line([x+i*s,y,x+i*s,y+h],gridColor,1)
   for(let j=1;j<H;j++)line([x,y+j*s,x+w,y+j*s],gridColor,1)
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
  // Place the light behind all pieces, even when two hotspots touch.
  p.targets?.forEach((i,n)=>{
   if(cells[i]&BUG)beacon(px(i)+s/2,py(i)+s/2,s,cells[i]&COLOR,ms,still,n)
  })
  for(let i=0;i<cells.length;i++){
   const v=cells[i]
   if(!v)continue
   const c=v&COLOR,k=v&LINK,u=px(i),a=py(i)
   if(k===wire[0])pair(i,i+1,c,cells[i+1]&COLOR)
   else if(k===wire[3])pair(i,i+W,c,cells[i+W]&COLOR)
   else if(v&BUG){
    enemy(u,a,c,s,frame(i,c))
    const n=p.targets?.indexOf(i)??-1
    if(n>=0){
     dot(u+9,a+9,10,colors[c])
     center(n+1,u+9,a+9,15,ink)
    }
   }else if(!k){
    piece(u,a,s,c,0,prefs.shell)
    if(v&JUNK)for(let j=0;j<3;j++)line([u+12+j*8,a+s-9,u+17+j*8,a+s-15],white,2)
   }
  }
  const shared=view.options.mode==='shared'
  if(shared)for(const peer of view.players){
   if(peer===p||!peer.active||peer.quit)continue
   const other=peer.active,j=other.i+delta(other.d,W)
   pair(other.i,j,other.a,other.b)
  }
  const a=p.active
  if(a&&!p.quit){
   const j=a.i+delta(a.d,W)
   if(p===view.p&&prefs.ghost&&!view.overview){
    land(cells,a).forEach((i,n)=>{
     const col=colors[n?a.b:a.a]
     g.setLineDash([6,4])
     if(i!==a.i&&i!==j)box(px(i)+5,py(i)+5,s-10,s-10,null,6,col,2)
     g.setLineDash([])
    })
   }
   pair(a.i,j,a.a,a.b)
  }
  for(const i of p.hits){
   glow(px(i)+s/2,py(i)+s/2,65,colors[cells[i]&COLOR]+'81')
   box(px(i)+2,py(i)+2,s-4,s-4,null,6,white,4)
  }
  for(const {x:col,c,at} of p.inbox){
   const u=x+col*s
   box(u,y,s,h,'#fe52711a')
   for(let j=s;j<h;j+=12)box(u+s/2,y+j,2,5,'#ff91ae')
   piece(u+5,y+5,s-10,c)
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
  if(shared)for(const peer of [...view.players.filter(q=>q!==p),p]){
   const a=peer.active
   if(!a||peer.quit)continue
   const j=a.i+delta(a.d,W)
   badge(peer,peer===p,Math.min(px(a.i),px(j)),Math.min(py(a.i),py(j)),s,view.team?.includes(peer.field),y)
  }
  if(header){
   txt(p.name.slice(0,16),x,y-45,24,p.tint||(p===view.p?accent:white))
   txt(remaining(p)+' '+(p.targets?t('Herde','targets'):t('Viren','viruses')),x+w,y-45,22,accent,'right')
  }
 }
 return {grid}
}
