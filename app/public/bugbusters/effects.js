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
 const duration={clear:550,drop:180,split:320,land:165,attack:450,block:470,infect:480,spawn:450,swap:1150,royale:650,repair:1050,mutation:800}
 let cues=[]
 function cue(kind,n,data={}){
  if(duration[kind])cues.push({kind,n,...data,at:performance.now()})
 }
 function live(now){
  cues=cues.filter(e=>now-e.at<duration[e.kind])
  for(const e of cues)e.f=Math.max(0,(now-e.at)/duration[e.kind])
  return cues
 }
 function paint(v,x,y,s){
  const {p,still}=v,w=stride(p.grid),right=x+w*s,bottom=y+H*s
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
   if(kind==='royale'||kind==='clear'&&n>=3){
    const hue=kind==='royale'?red:n>=4?yellow:accent
    for(const u of [x-10,right+10]){
     line([u,y+25,u,bottom-25],hue,3)
     if(!still)for(let k=0;k<6;k++){
      const a=y+((f+k/6)%1)*(bottom-y-40)
      glow(u,a,20,hue+'b0');box(u-3,a,6,26,white,2)
     }
    }
    if(kind==='royale')box(x-10,y-10,w*s+20,H*s+20,null,22,hue,still?3:2+5*(1-f))
   }
   if(still){g.restore();continue}
   if(kind==='spawn'&&p.active&&v.preview){
    wire(...v.preview,X(p.active.i),Y(p.active.i),f,accent)
   }
   if(kind==='attack'||kind==='block'){
    const block=kind==='block'
    for(const col of block?e.columns:e.chips.map(chip=>chip.x)){
     const u=X(col),a=y+s*.5,q=block?1-f:f
     const z=bx+(u-bx)*q,h=by+(a-by)*q-Math.sin(q*Math.PI)*Math.min(90,y*.7)
     glow(z,h,24,block?'#60ffdbdb':'#ff39649e')
     if(block)dot(z,h,5,white)
     else piece(z-10,h-10,20,e.chips.find(chip=>chip.x===col).c)
    }
   }
   // Clip local feedback so even a scrolled twelve-player board is safe.
   g.beginPath();g.rect(x,y,w*s,H*s);g.clip()
   if(kind==='drop'||kind==='land'||kind==='split'){
    for(const i of cells){
     const u=X(i),a=Y(i)+s*.41
     glow(u,a,s*.62*(1-f)+1,'#b1fffe96')
     line([u-s*.36,a-s*.23*(1-f),u+s*.36,a],white,2)
    }
    if(kind==='split'){
     const u=(X(cells[0])+X(cells[1]))/2,a=Math.min(...cells.map(Y))
     for(const side of [-1,1]){
      const z=u+side*s*.21*f
      line([z,a-s*.41,z-side*3,a,z,a+s*.41],accent,3)
     }
    }
    if(kind==='land'&&e.next!=null)wire(X(cells[0]),Y(cells[0]),X(e.next),Y(e.next),f,'#ffffff')
   }
   if(kind==='infect')for(const i of cells){
    const u=X(i),a=y+(Y(i)-y)*f,c=colors[p.grid[i]&COLOR]||red
    for(let k=0;k<4;k++)box(u-6,a-k*12,12,8,k?c:white,2)
    glow(u,a,s*.62,c+'99')
   }
   if(kind==='clear'){
    g.globalAlpha=1-f
    for(const [i,value] of cells){
     const u=X(i),a=Y(i),c=colors[value&COLOR]
     if(value&LINK){
      const j=i+partner(value,w)
      if(!cells.some(([k])=>k===j))glow(X(j),Y(j),s*.77,c+'cf')
     }
     if(n>=2)dot(u,a,s*(.36+f),null,c,2)
     for(let j=0;j<(n>=4?11:5);j++){
      const z=u+Math.cos(j*2.4+i)*s*f,h=a+Math.sin(j*2.4+i)*s*f-s*f
      if(value&BUG)dot(z,h,2+j%4,null,j?c:white,2)
      else box(z,h,6,6,j?c:white,1)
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
 return {cue,live,paint,reset(){cues=[]}}
}
