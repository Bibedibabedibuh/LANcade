import {W as COLS,shapes,TRAIL_MS,LAND_MS} from './pieces.js'
import {palette} from './art.js'
import {W,H,S,TAU,line,shape,ring,star,glow,sides,hash,clamp} from './vfx-art.js'

// A swept column starts at its first occupied square, not at the top
// of the bounding box. This matters for rotated hooks and stair pieces.
export function dropTrail(g,s,{type,rotation,x,y,end},left,full=true){
  if(left<=0||end<=y)return
  const {w,cells}=shapes[type][rotation]
  const t=1-left/TRAIL_MS,color='#'+palette[type],distance=end-y
  g.save()
  g.scale(s/S,s/S)
  g.translate(x*S,0)
  g.globalAlpha=clamp((1-t)*2.1)*Math.min(1,.48+distance*.09)*(full ? 1 : .55)
  for(let col=0;col<w;col++){
    const ys=cells.filter(([u])=>u===col).map(([,v])=>v)
    const top=(y+Math.min(...ys)+distance*t)*S
    const bottom=(end+Math.max(...ys)+1)*S
    const length=bottom-top,cx=(col+.5)*S
    const fade=g.createLinearGradient(0,top,0,bottom)
    fade.addColorStop(0,color+'00')
    fade.addColorStop(.52,color+'4b')
    fade.addColorStop(.91,color+'ae')
    fade.addColorStop(1,'#ecffffec')
    g.fillStyle=fade
    g.fillRect(cx-17,top,34,length)
    if(!full)continue
    for(const dir of [-1,1]){
      const x=cx+dir*15
      shape(g,fade,x,top,x-3,bottom,x+3,bottom)
      const tip=top+length*(.55+.36*hash(col+dir))
      shape(g,'#d7faffae',x,tip-length*.38,x-1,tip,x,tip+10,x+1,tip)
      star(g,x,tip,5,'#fff')
    }
    for(let i=0;i<5;i++){
      const n=7*col+i,a=(hash(n)+t*1.6)%1
      const x=cx+24*hash(n+14)-12,tip=top+length*a
      line(g,i%2?color:'#e4ffffaa',1.4,x,tip,x,tip-Math.min(length*a,12+hash(n+9)*44))
    }
  }
  // Two short echoes of the actual silhouette accelerate into the pile.
  if(full)for(let i=0;i<2;i++){
    const u=clamp(t*1.45+i*.22)
    if(u>=1||distance<3)continue
    const row=end-distance*(1-u)**2*.64
    g.strokeStyle=i?'#fbffff6e':color+'9c'
    g.lineWidth=2
    for(const [a,b] of cells)g.strokeRect(a*S+2,(row+b)*S+2,S-4,S-4)
  }
  g.restore()
}

// Trace only the outer edges of the locked piece. No translation or
// scaling of the settled grid, even for long drops or hollow boulders.
export function placement(g,s,{type,cells},left,hard,motion,grid,full=true){
  if(left<=0)return
  const t=motion?clamp(1-left/LAND_MS):.4
  const color='#'+palette[type],fade=1-t*t
  g.save()
  g.scale(s/S,s/S)
  g.lineCap='round'
  for(const at of cells){
    const col=at%COLS,x=col*S,y=Math.floor(at/COLS)*S
    const bottom=!cells.includes(at+COLS)
    g.globalAlpha=fade*(full ? 1 : .7)
    g.fillStyle=motion?(t<.22?'#ffffff55':'#ffffff22'):'#ffffff12'
    g.fillRect(x+2,y+2,S-4,S-4)
    function edge(ax,ay,bx,by){
      line(g,color,5,ax,ay,bx,by)
      line(g,'#fffce9',2.2,ax,ay,bx,by)
    }
    if(!cells.includes(at-COLS))edge(x+1,y+1,x+S-1,y+1)
    if(!col||!cells.includes(at-1))edge(x+1,y+1,x+1,y+S-1)
    if(col===COLS-1||!cells.includes(at+1))edge(x+S-1,y+1,x+S-1,y+S-1)
    if(!bottom)continue
    edge(x+1,y+S-2,x+S-1,y+S-2)
    if(!full||!motion||grid.charCodeAt(at+COLS)===0)continue
    const cx=x+S/2,cy=y+S-3
    glow(g,cx,cy,hard?42:36,color)
    const reach=12+(hard?65:48)*(1-(1-t)**3)
    for(const dir of [-1,1]){
      const tip=cx+dir*reach
      shape(g,color,cx,cy-4,tip,cy,cx,cy+3)
      line(g,'#fffada',1.6,cx,cy,tip,cy)
      star(g,tip,cy,7*fade,'#fffbe7')
    }
    star(g,cx,cy,12*(1-t),'#fff')
    for(let i=0;i<(hard?6:3);i++){
      const n=at*7+i,dx=(i%2?1:-1)*(12+hash(n)*46)
      const height=(hard?88:69)*(.5+hash(n+5))
      const px=cx+dx*t,py=cy-t*height+42*t*t
      line(g,i%3?color:'#fffcba',2,px,py,px-dx*.09,py+height*.09-7*t)
      if(!i)star(g,px,py,5*fade,'#fffcef')
    }
  }
  g.restore()
}

// Diagonal fracture front, followed by tumbling copies of the equipped
// tile material. The board remains immutable for the round report.
function fracture(col,row){
  return .025+row*.019+Math.abs(col-4.5)*.021
}
export function breakTile(g,s,sprite,col,row,t,seed){
  const age=t-fracture(col,row)
  if(age<0){
    g.drawImage(sprite,col*s,row*s,s,s)
    return
  }
  const i=row*10+col+seed,u=clamp((age-hash(i)*.055)/.43)
  if(u>=1)return
  const dir=col<5?-1:1
  const x=col+.5+dir*u*(.5+hash(i+1)*3)
  const y=row+.5+u*u*10-u*(1+hash(i+2)*4)
  const size=s*(1-u*u*.8)
  g.save()
  g.translate(x*s,y*s)
  g.rotate(dir*u*(.9+hash(i+3)*4))
  g.globalAlpha=1-u*u
  g.drawImage(sprite,-size/2,-size/2,size,size)
  if(age<.095){
    g.fillStyle='#ffddb7'
    g.globalAlpha=.7*(1-age/.095)
    g.fillRect(-size/2,-size/2,size,size)
  }
  g.restore()
}

export function knockout(g,t,main,motion,full=true){
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.lineCap=g.lineJoin='round'
  g.fillStyle='#0a0626ba'
  g.globalAlpha=motion?clamp(t*1.6):1
  g.fillRect(0,0,W,H)
  const cx=W/2,cy=main?H*.28:H*.5
  const u=motion?clamp((t-.12)*2.5):1
  sides(g,()=>{
    glow(g,0,cy,124,'#ae1748')
    line(g,'#ff4968',3,1,80,1,24,24,1,87,1)
    line(g,'#ff4968',3,1,H-80,1,H-24,24,H-1,87,H-1)
    for(let i=0;i<3;i++){
      const y=cy+19*i-20
      shape(g,'#ff5472',1,y-12,16,y,16,y+7,1,y-5)
    }
  })
  if(motion&&t<.65){
    g.globalAlpha=clamp((.65-t)*8)
    for(let col=0;col<10;col++){
      const x=col*S,y=(t-fracture(col,0))/.019*S
      const skew=col<5?20:-20
      glow(g,x+18,y,57,'#ff214d')
      line(g,'#ffb17a',3,x,y-skew/2,x+S,y+skew/2)
      star(g,x+18,y,11,'#fff9c9')
      for(let j=0;j<5;j++){
        const n=col*7+j,py=y-hash(n)*125,px=x+hash(n+1)*S
        line(g,j%2?'#ff4669':'#ffd888',2,px,py,px+4,py-16)
      }
    }
  }
  if(full&&motion&&t<.84){
    const r=28+340*t
    g.globalAlpha=clamp(1-t/.84)
    ring(g,cx,cy,r,'#ff5169',4)
    ring(g,cx,cy,r+7,'#ffc079',1.5)
    for(let i=0;i<38;i++){
      const a=i*TAU/38,d=r*(.6+hash(i)*.7),dx=Math.cos(a),dy=Math.sin(a)
      const x=cx+dx*d,y=cy+dy*d+120*t*t
      shape(g,i%3?'#ff5375':'#ffd68a',x+dx*16,y+dy*16,x-3*dy,y+3*dx,x+3*dy,y-3*dx)
    }
  }
  g.globalAlpha=u
  g.translate(cx,cy)
  const scale=.75+.25*u+.18*Math.sin(u*Math.PI)
  g.scale(scale,scale)
  glow(g,0,0,108,'#db144b')
  g.fillStyle='#230d29'
  g.beginPath();g.arc(0,0,48,0,TAU);g.fill()
  for(let i=0;i<4;i++){
    const a=i*TAU/4
    ring(g,0,0,48,'#ff496d',4,a+.12,a+TAU/4-.12)
    ring(g,0,0,55,'#ffb080',2,a+.43,a+1.14)
  }
  for(const dir of [-1,1]){
    line(g,'#ff3656',16,-20,dir*20,20,-dir*20)
    line(g,'#ffe9c2',7,-20,dir*20,20,-dir*20)
  }
  g.restore()
}
