import {grain,screw} from './wood.js'

// All dimensions are in cells. Light comes from the top left, as on the
// painted crates. Nothing on the playing surface depends on the frame clock.
function bevel(c,w,h,depth,light,dark){
  c.fillStyle=dark
  c.fillRect(0,h-depth,w,depth)
  c.fillRect(w-depth,0,depth,h)
  c.fillStyle=light
  c.fillRect(0,0,w,depth)
  c.fillRect(0,depth,depth,h-depth)
}

function rail(c,w,h){
  c.save()
  c.translate(-1,-1)
  const width=w+2,height=h+2
  for(let i=0;i<width;i+=3){
    grain(c,'teal',i,0,3,1)
    grain(c,'teal',i,height-1,3,1)
  }
  for(let j=1;j<height-1;j++){
    grain(c,'teal',0,j,1,1)
    grain(c,'teal',width-1,j,1,1)
  }
  bevel(c,width,height,.07,'#ffde9566','#130a0699')
  // A recessed track follows the centres used by the ghosts and their aim.
  c.beginPath();c.roundRect(.5,.5,width-1,height-1,.52)
  for(const [color,line] of [['#f5cb833f',.33],['#071819',.29],['#081012',.14],['#bd803a',.087],['#ffe69c',.037]]){
    c.lineWidth=line;c.strokeStyle=color;c.stroke()
  }
  for(const x of [.27,width-.27])for(const y of [.27,height-.27])screw(c,x,y,.3)
  c.lineWidth=.09;c.strokeStyle='#e2a554'
  c.strokeRect(.94,.94,w+.12,h+.12)
  c.restore()
}

export function paintSurface(c,w,h,rim,plank){
  if(rim)rail(c,w,h)
  c.fillStyle='#324837';c.fillRect(0,0,w,h)
  const tones=['#034d443a','#325b462d','#084c4531','#41553724','#0b463d3e']
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const n=((x+13)*(y+29)*71+x*x*37+y*53)%997
    c.save();c.translate(x,y)
    c.save();c.translate(.5,.5)
    c.scale(n&1?-1:1,n&2?-1:1)
    plank(c)
    c.restore()
    c.fillStyle=tones[n%tones.length];c.fillRect(0,0,1,1)
    bevel(c,1,1,.028,'#ffefb53d','#1b150c50')
    c.strokeStyle='#20100885';c.lineWidth=.012;c.strokeRect(0,0,1,1)
    c.restore()
  }
  const shade=c.createRadialGradient(w*.45,h*.4,.5,w*.5,h*.5,Math.hypot(w,h)*.51)
  shade.addColorStop(0,'#ffdc810b');shade.addColorStop(.7,'#16291c18');shade.addColorStop(1,'#29100459')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  bevel(c,w,h,.043,'#1a100c80','#ffcd7959')
}

// The closed band is a continuous dark walnut shutter. Its copper lip only
// borders live cells, so a second closure never leaves a false inner boundary.
export function closedCell(c,s,k,x,y){
  const {w,h,grid}=s
  c.save();c.translate(x,y)
  grain(c,'walnut',0,0,1,1)
  c.fillStyle='#1b0807c5';c.fillRect(0,0,1,1)
  bevel(c,1,1,.026,'#ffcc7b30','#120705b0')
  const neighbours=[x<w-1?1:0,y<h-1?w:0,x>0?-1:0,y>0?-w:0]
  for(let i=0;i<4;i++){
    const d=neighbours[i],next=neighbours[(i+1)%4]
    if(grid[k+d]!=='X'){
      c.fillStyle='#130706';c.fillRect(.75,0,.25,1)
      c.fillStyle='#b64122';c.fillRect(.77,0,.16,1)
      c.fillStyle='#ffae4b';c.fillRect(.92,0,.045,1)
      c.fillStyle='#f9b753';c.fillRect(.77,0,.019,1)
      screw(c,.85,.5,.122)
    }else if(d&&next&&grid[k+next]==='X'&&grid[k+d+next]!=='X'){
      // Join the two perpendicular strips at a recessed corner.
      c.fillStyle='#130706';c.fillRect(.75,.75,.25,.25)
      c.fillStyle='#f9b753';c.fillRect(.77,.77,.23,.23)
      c.fillStyle='#b64122';c.fillRect(.79,.79,.21,.21)
      c.fillStyle='#ffae4b';c.fillRect(.92,.92,.08,.08)
      screw(c,.85,.85,.122)
    }
    c.translate(1,0);c.rotate(Math.PI/2)
  }
  c.restore()
}
