import {H,BUG,COLOR,LINK,GREEN,delta,partner,stride,land} from './rules.js'

// Keep the cache finite. Blue has fifteen directions, the others have
// three poses. A projected fourth green cell is a threat, not a match.
export function faces(p,ms,still){
 const grid=p.grid,w=stride(grid),a=p.active
 const landing=a&&(a.a===GREEN||a.b===GREEN)?land(grid,a):null
 const same=(i,k)=> (grid[i]&COLOR)===k||k===GREEN&&landing&&
  (landing[0]===i&&a.a===k||landing[1]===i&&a.b===k)
 return (i,c)=>{
  const t=(ms+((i*1799)%5801))%5801
  if(!still&&t<115)return 2
  if(c===2&&a&&!still){
   const dx=Math.max(-2,Math.min(2,a.i%w-i%w))
   const dy=Math.sign(Math.floor(i/w)-Math.floor(a.i/w))
   return 5+dx+5*(dy+1)
  }
  if(c===3||c===GREEN)for(const d of [1,w]){
   let run=1
   for(const direction of [-1,1])for(let n=1;n<4;n++){
    const j=i+d*n*direction
    if(d===1&&Math.floor(j/w)!==Math.floor(i/w)||!same(j,c))break
    run++
   }
   if(c===GREEN&&run>=4)return 2
   if(c===3&&run>=2)return still||t%2100<450&&t%150<80?1:0
  }
  if(still)return 0
  return c===1?Number(t>4440&&t<4960&&t%240<151):Number(c===GREEN&&t>5270)
 }
}

export function sparks(art){
 const {g,line,white,accent,yellow,red,colors,box,glow,dot,center,piece}=art
 const duration={clear:550,drop:180,land:165,attack:450,block:470,infect:480,swap:1150,royale:650,repair:1050,mutation:800,reset:480}
 let cues=[]
 function cue(kind,n,data={}){
  if(duration[kind])cues.push({kind,n,...data,at:performance.now()})
 }
 function live(now){
  cues=cues.filter(e=>now-e.at<duration[e.kind])
  for(const e of cues)e.f=Math.max(0,(now-e.at)/duration[e.kind])
  return cues
 }
 // Draw across the frame before the field clip and before any pieces.
 // The endpoint follows both halves, including during a rotation or scroll.
 function guide(v,x,y,s){
  const a=v.p.active,age=v.now-v.guideStart
  if(!a||age<0||age>=650||v.still||v.overview||v.spectating||v.p.intent?.status==='landing'||v.players.some(q=>q.fuse))return
  const w=v.progress.width,j=a.i+delta(a.d,w)
  const tx=x+((a.i%w+j%w+1)/2)*s
  const ty=y+(H-Math.min(Math.floor(a.i/w),Math.floor(j/w)))*s
  const [u,h]=v.preview
  const bend=!v.compact&&w<=18?h:h+(ty-h)*.32
  const path=[u,h,u,bend,tx,bend,tx,ty]
  const f=Math.min(1,age/460)
  g.save()
  g.globalAlpha=Math.min(1,(650-age)/190)
  line(path,'#031932cb',6)
  line(path,accent,2.4)
  const cx=u+(tx-u)*Math.max(0,Math.min(1,(f-.2)/.4))
  const cy=f<.2?h+(bend-h)*f/.2:f<.6?bend:bend+(ty-bend)*(f-.6)/.4
  glow(cx,cy,19,'#60ffdbde')
  dot(cx,cy,4,white)
  dot(tx,ty,5,white,art.ink,2)
  g.restore()
 }
 function paint(v,x,y,s){
  const {p,still}=v,w=stride(p.grid),right=x+w*s
  const X=i=>x+(i%w+.5)*s,Y=i=>y+(H-.5-Math.floor(i/w))*s
  const [bx,by]=v.origin||[x+w*s/2,y-14]
  const wire=(u,a,r,b,f,c)=>{
   const mid=a+(b-a)*.48
   line([u,a,u,mid,r,mid,r,b],c+'75',2)
   const z=f<.25?u:f>.75?r:u+(r-u)*(f-.25)*2
   const h=f<.25?a+(mid-a)*4*f:f>.75?mid+(b-mid)*(f-.75)*4:mid
   glow(z,h,18,c+'cc');dot(z,h,3,white)
  }
  for(const e of v.cues){
   const {kind,f,n,cells}=e
   g.save()
   if(kind==='swap'&&p.active){
    const a=p.active,b=a.i+delta(a.d,w)
    for(const i of [a.i,b])box(X(i)-s*.48,Y(i)-s*.48,s*.96,s*.96,null,s*.26,yellow,3)
   }
   if(still){
    if(kind==='drop'){
     g.beginPath();g.rect(x,y,w*s,H*s);g.clip()
     for(const i of cells)line([X(i)-s*.32,Y(i)+s*.41,X(i)+s*.32,Y(i)+s*.41],white,2)
    }
    g.restore();continue
   }
   if(kind==='attack'||kind==='block'){
    const block=kind==='block'
    for(const col of block?e.columns:e.chips.map(chip=>chip.x)){
     const u=X(col),a=y+s*.5,q=block?1-f:f
     const z=bx+(u-bx)*q,h=by+(a-by)*q-Math.sin(q*Math.PI)*Math.min(90,y*.7)
     glow(z,h,24,block?'#60ffdbdb':'#ff39649e')
     if(block)dot(z,h,5,white)
     else piece(z-10,h-10,20,e.chips.find(chip=>chip.x===col).c,0,v.prefs.shell)
    }
   }
   // Clip local feedback so even a scrolled twelve-player board is safe.
   g.beginPath();g.rect(x,y,w*s,H*s);g.clip()
   if(kind==='drop'||kind==='land'){
    g.save()
    g.globalAlpha=1-f
    for(const i of cells){
     const u=X(i),a=Y(i)+s*.42,r=s*(.12+.32*Math.sqrt(f))
     glow(u,a,s*.52,'#b1fffe9c')
     line([u-r,a-s*.08,u-r*.5,a,u+r*.5,a,u+r,a-s*.08],white,2)
    }
    g.restore()
    if(kind==='land'&&e.next!=null)wire(X(cells[0]),Y(cells[0]),X(e.next),Y(e.next),f,'#ffffff')
   }
   if(kind==='infect')for(const i of cells){
    const u=X(i),a=y+(Y(i)-y)*f,c=colors[p.grid[i]&COLOR]||red
    for(let k=0;k<4;k++)box(u-6,a-k*12,12,8,k?c:white,2)
    glow(u,a,s*.62,c+'99')
   }
   if(kind==='reset'){
    g.globalAlpha=1-f
    const scan=y+4*s*(1-f)
    box(x,y,w*s,scan-y,'#60ffdb38')
    line([x,scan,right,scan],accent,5)
    for(let i=0;i<w*3;i++)box(x+(i+.5)*s/3,scan+(i*17%s)*f,4,8,white)
   }
   if(kind==='clear'){
    g.globalAlpha=1-f
    for(const [i,value] of cells){
     const u=X(i),a=Y(i),c=colors[value&COLOR]
     if(value&LINK){
      const j=i+partner(value,w)
      if(!cells.some(([k])=>k===j))glow(X(j),Y(j),s*.77,c+'cf')
     }
     const travel=1-(1-f)**3
     if(value&BUG){
      glow(u,a,s*(.76-.45*f),c+'ba')
      dot(u,a,s*(.21+.53*travel),null,white,s*.048*(1-f))
     }else if(n>=2)dot(u,a,s*(.24+.52*travel),null,c,2)
     for(let j=0;j<(n>=4?11:5);j++){
      const z=u+Math.cos(j*2.4+i)*s*.77*travel,h=a+Math.sin(j*2.4+i)*s*.74*travel-s*f*f
      const size=s*(.07+j%3*.02)*(1-f*.65)
      if(value&BUG)dot(z,h,size,null,j?c:white,1.7)
      else box(z-size/2,h-size/2,size,size,j?c:white,1)
     }
    }
   }
   g.restore()
  }
  const fault=p.events.findLast(e=>e[1]==='out'||e[1]==='fuse')
  if((p.fuse||p.outAt!=null)&&fault){
   const u=X(fault[2]),a=y+(v.progress.ceiling||1)*s
   glow(u,a,s,red+'98')
   line([u-7,a-s,u+5,a-s*.5,u-8,a,u+9,a+9,u,a+29],red,5)
   center('!',u,a+1,22,white)
  }
 }
 return {cue,live,paint,guide,reset(){cues=[]}}
}
