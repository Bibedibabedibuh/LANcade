import {shapes,FLOOR} from './pieces.js'
import {styledTile} from './block-styles.js'

export const palette=['','16c5ff','ffb51f','b873ff','396fff','ff6d24','37de91','ff4366','f68cdb','20edd4','ff7c68','b4dc3e','a16556','7685ac','c83f25']
function shade(id,k){
  return 'rgb('+palette[id].match(/../g).map(s=>Math.round(parseInt(s,16)*k)).join(',')+')'
}
export function tile(g,id,x,y,s){
  const u=s/12
  const r=(i,j,w,h,c)=>{g.fillStyle=c;g.fillRect(x+i*u,y+j*u,w*u,h*u)}
  r(0,0,12,12,'#100d32')
  r(0.5,.5,11,11,shade(id,.56))
  r(.5,.5,10,9,'#'+palette[id])
  r(1,1,1,8,'#ffffff60');r(1,1,9,1,'#ffffffa0')
  r(2,2,2,1,'white');r(2,3,1,1,'#ffffff99')
  r(4,8,5,1,'#00003c36');r(8,6,1,2,'#00003c36')
  if(id>=12){r(4,4,4,4,'#19132b');r(5,5,3,2,'#ffffff62')}
}
// Cache the original Classic tiles and the downsampled artwork for each board size.
const sets=new Map()
export function spritesFor(size,style=0){
  const n=size<=14?12:size<=26?24:style&&size>36?56:36
  const key=style*100+n
  if(!sets.has(key)){
    const classic=style&&spritesFor(n)
    sets.set(key,palette.map((color,id)=>{
      if(!id)return null
      if(!style)return makeTile(id,n)
      if(id>=12)return classic[id]
      const source=document.createElement('canvas')
      source.width=source.height=144
      styledTile(source.getContext('2d'),style,id,'#'+color)
      const tile=document.createElement('canvas')
      tile.width=tile.height=n
      const g=tile.getContext('2d')
      g.imageSmoothingQuality='high'
      g.drawImage(source,0,0,n,n)
      return tile
    }))
  }
  return sets.get(key)
}
function makeTile(id,n){
  const c=document.createElement('canvas')
  c.width=c.height=n
  const g=c.getContext('2d')
  if(id<=12){
    if(n===36)tile(g,id,0,0,n)
    else g.drawImage(spritesFor(36)[id],0,0,n,n)
    return c
  }
  const u=n/12,base='#'+palette[id]
  const r=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  const ramp=(...colors)=>{
    const grad=g.createLinearGradient(0,0,0,n)
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v))
    return grad
  }
  r(0,0,n,n,'#0a0c27')
  r(1,1,n-2,n-2,base)
  r(1,1,n-2,n-2,ramp('#ffffffbf','#ffffff25','#150c4cc4'))
  for(let i=1;i<=u;i++){
    r(i,i,n-2*i,1,'#ffffff6b')
    r(i,n-i-1,n-2*i,1,'#0b0b3877')
    r(n-i-1,i,1,n-2*i,'#100d4555')
    r(i,i,1,n-2*i,'#fffffe55')
  }
  const b=u+1,w=n-2*b
  r(b,b,w,w,base)
  r(b,b,w,w,ramp('#ffffff49','#ffffff00','#10075952'))
  if(id===FLOOR){
    for(let y=4*u;y<8*u;y++)for(let x=b;x<n-b;x++){
      r(x,y,1,1,Math.floor((x+y)/(2*u))%2?'#ffbf35':'#21102e')
    }
  }else{
    // Recessed socket in the steel garbage blocks.
    r(b,b,w,w,'#152043')
    r(b+1,b+1,w-2,w-2,ramp('#0f103e',base))
    if(n===12)r(b,b,w,w,'#8797ba')
    r(4*u,4*u,4*u,4*u,'#111839')
    r(5*u,5*u,2*u,2*u,'#c6def5')
    if(n>12)for(const x of [b+1,n-b-u-1])for(const y of [b+1,n-b-u-1])r(x,y,u,u,'#9baccb')
  }
  return c
}
let coreArt
function makeCore(){
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')
  const glow=g.createRadialGradient(32,32,1,32,32,32)
  glow.addColorStop(0,'#aaffff')
  glow.addColorStop(.38,'#00edffbf')
  glow.addColorStop(.66,'#0077ff55')
  glow.addColorStop(1,'#003bff00')
  g.fillStyle=glow
  g.fillRect(0,0,64,64)
  const gem=document.createElement('canvas')
  gem.width=gem.height=16
  const ctx=gem.getContext('2d')
  ctx.translate(8,8)
  const diamond=(r,color)=>{
    ctx.fillStyle=color
    for(let i=0;i<r;i++)ctx.fillRect(-1-i,i-r,2+i*2,2*(r-i))
  }
  diamond(8,'#03124e')
  diamond(7,'#77ffff')
  diamond(6,'#0860ff')
  diamond(5,'#09239d')
  diamond(3,'#00edff')
  return {gem,halo:c}
}
const reduced=globalThis.LANcadeMotion
export function magicCore(g,x,y,s){
  const t=reduced?.matches?0:performance.now()/1000
  const pulse=.5+.5*Math.sin(5.5*t)
  const {gem,halo}=coreArt??=makeCore()
  const r=13+4*pulse
  g.save()
  g.translate(x+s/2,y+s/2)
  g.scale(s/16,s/16)
  g.drawImage(halo,-r,-r,2*r,2*r)
  g.imageSmoothingEnabled=true
  g.drawImage(gem,-8,-8)
  g.fillStyle='#f3ffff'
  g.fillRect(-1,-4-pulse*2,2,8+pulse*4)
  g.fillRect(-4-pulse*2,-1,8+pulse*4,2)
  g.fillRect(-2,-2,4,4)
  for(let i=0;i<2;i++){
    const angle=t*3+i*Math.PI
    g.fillRect(Math.round(7*Math.cos(angle))-1,Math.round(7*Math.sin(angle))-1,2,2)
  }
  g.restore()
}
export function piece(g,type,x,y,s,angle=0,core=-1,style=0){
  if(!type)return
  const {w,h,cells}=shapes[type][0]
  g.save();g.translate(x,y);g.rotate(angle)
  const sprite=style&&spritesFor(s,style)[type]
  for(const [i,j] of cells){
    const left=(i-w/2)*s,top=(j-h/2)*s
    if(sprite)g.drawImage(sprite,left,top,s,s)
    else tile(g,type,left,top,s)
  }
  if(core>=0){
    const [i,j]=cells[core]
    magicCore(g,(i-w/2)*s,(j-h/2)*s,s)
  }
  g.restore()
}
const letters={
 B:'11110 10001 10001 11110 10001 10001 11110',R:'11110 10001 10001 11110 10100 10010 10001',
 I:'111 010 010 010 010 010 111',C:'01111 10000 10000 10000 10000 10000 01111',
 K:'10001 10010 10100 11000 10100 10010 10001',S:'01111 10000 10000 01110 00001 00001 11110',
 T:'11111 00100 00100 00100 00100 00100 00100',O:'01110 10001 10001 10001 10001 10001 01110',
 M:'10001 11011 10101 10101 10001 10001 10001'
}
export function logo(c){
  const g=c.getContext('2d')
  g.setTransform(6,0,-1.3,6,30,10)
  for(const layer of [2,1,0]){
    let x=0
    for(const [k,ch] of [...'BRICKSTORM'].entries()){
      const rows=letters[ch].split(' ')
      rows.forEach((row,j)=>[...row].forEach((bit,i)=>{
        if(bit==='0')return
        g.fillStyle=layer===2?'#100c2b':layer===1?(k<5?'#2065c1':'#bb292c'):
          k<5?['#ffffff','#ffffff','#fff','#cdfaff','#8fe9ff','#71d2ff','#55b8ff'][j]:
          ['#fff8a4','#ffe84a','#ffda29','#ffbf1e','#ff9223','#ff7b13','#ff5629'][j]
        if(layer===2)g.fillRect(x+i-1,j-1,3,4.7)
        else g.fillRect(x+i,j+layer*1.35,1.08,1.12)
      }))
      x+=rows[0].length+1
    }
  }
}
export function sky(c){
  const g=c.getContext('2d'),w=c.width,h=c.height
  let seed=873
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const r=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(a),Math.ceil(b))}
  const gradient=g.createLinearGradient(0,0,0,h)
  ;['#100f3f','#302073','#8934a2','#fa617e','#ffbe52','#432461'].forEach((v,i)=>gradient.addColorStop(i/5,v))
  r(0,0,w,h,gradient)
  for(let i=0;i<330;i++){
    const x=rand()*w,y=rand()*h*.62
    r(x,y,1,1,'#ffe9e6aa')
    if(i%15===0){r(x-1,y,3,1,'#fff');r(x,y-2,1,5,'#fff')}
  }
  for(const side of [0,1]){
    g.save()
    if(side){g.translate(w,0);g.scale(-1,1)}
    for(let i=0;i<63;i++){
      const x=rand()*w*.45,y=h*(.17+rand()*.41)-x*.18
      const size=5+rand()*19
      for(let j=0;j<3;j++){
        const d=size*(1-j*.1)
        for(let t=0;t<d;t+=2){
          const a=Math.round(Math.sqrt(d*d-t*t))
          r(x-a,y+t*.48-j*2,a*2,2,['#ed68a9','#893889','#472580'][j])
        }
      }
    }
    let x=w*.16
    for(let y=0;y<h*.69;y++){
      x+=rand()>.42?1:-1
      if(y%23===18){r(x-10,y,12,2,'#fff6b8');x-=10}
      r(x-3,y,7,2,'#ffbaff42');r(x-1,y,3,1,'#fffacb')
    }
    for(let l=0;l<3;l++){
      let z=0
      for(let i=0;i<=w/2;i++){
        z=z*.95+rand()*3-1.5
        const y=h*(.63+l*.09+.12*Math.sin(i/26+l))+z
        r(i,y,1,h,['#833977','#552966','#2d1c52'][l])
      }
    }
    const light=g.createRadialGradient(w*.2,h*.75,0,w*.2,h*.75,h*.44)
    light.addColorStop(0,'#ff738c70')
    light.addColorStop(1,'#ff248300')
    r(0,0,w*.5,h,light)
    for(let i=0;i<w*.5;i+=6){
      const y=h*(.77+rand()*.16)
      r(i,y,6,h,'#4e2867')
      r(i,y,1,h,'#ff88bb')
    }
    for(let i=0;i<w*.5;){
      const width=9+Math.floor(rand()*11),y=h*(.63+rand()*.29)+i*.07
      const neon=rand()>.5?'#5cddff':'#ff579f'
      r(i,y,width,h,'#101138');r(i+2,y-3,width-4,4,'#191442')
      if(rand()>.4){
        r(i+5,y-14,1,13,'#15133b')
        r(i+4,y-15,3,2,'#ff406b')
        r(i+5,y-15,1,1,'#fff')
      }
      r(i+width-4,y,4,h,'#352157')
      r(i+width-1,y,1,h,neon)
      r(i,y,width,1,neon)
      for(let j=y+4;j<h;j+=5){
        for(let k=2;k<width-5;k+=4)if(rand()>.46)r(i+k,j,2,2,rand()>.5?'#ffac72':neon)
      }
      if(width>14){
        r(i+2,y+7,4,22,neon)
        for(let k=0;k<4;k++)r(i+3,y+9+k*5,2,3,'#fff4c2')
      }
      i+=width+1
    }
    g.restore()
  }
}
export function poster(c){
  const g=c.getContext('2d'),bg=document.createElement('canvas')
  bg.width=320;bg.height=166;sky(bg)
  g.imageSmoothingEnabled=false;g.drawImage(bg,0,0,c.width,c.height)
  g.shadowColor='#080a32';g.shadowBlur=12;g.shadowOffsetY=12
  for(const a of [[6,42,50,53,.45],[3,835,322,76,-.35],[4,326,362,69,.65],[1,696,155,66,-.91],[7,215,176,79,-.56],[5,858,83,56,.19],[2,463,140,96,.18]]){
    piece(g,...a)
  }
}
