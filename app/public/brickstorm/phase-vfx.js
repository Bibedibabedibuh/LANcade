import {OUTRO_MS} from './pieces.js'
import {W,H,TAU,mint,gold,ice,clamp,hash,glow,star,line,ring,shape,sides,chevron} from './vfx-art.js'

export const LAUNCH_MS=800
export const overdrive=()=>globalThis.lcPersonal?.fxMode===1

const digits=[
  [],
  ['00100','01100','10100','00100','00100','00100','11111'],
  ['01110','10001','00001','00010','00100','01000','11111'],
  ['11110','00001','00001','01110','00001','00001','11110']
]
const colors=[mint,gold,ice,'#cc92ff']
const ease=t=>1-(1-clamp(t))**3

function countdown(g,n,t,full,motion){
  const color=colors[n]
  const pulse=motion?(1-t)**5:0
  g.save()
  g.translate(W/2,H/2)
  glow(g,0,0,full?207:158,color)
  g.fillStyle='#0a112cf7'
  g.beginPath();g.arc(0,0,114,0,TAU);g.fill()
  ring(g,0,0,113,'#373963',5)
  ring(g,0,0,102,color+'66',1.8)
  const angle=-Math.PI/2
  ring(g,0,0,113,color,5,angle,angle+TAU*(motion?1-t:1))
  if(full){
    ring(g,0,0,124+27*(1-pulse),color+'70',2)
    for(let i=0;i<48;i++){
      const a=i/48*TAU
      const x=Math.cos(a),y=Math.sin(a),l=i%4?128:135
      line(g,i%4?color+'99':'#fff',i%4?1.5:3.5,121*x,121*y,l*x,l*y)
    }
    for(let i=0;i<3;i++){
      const a=TAU*(t*.32+i/3)
      star(g,145*Math.cos(a),145*Math.sin(a),10,'#fff')
    }
    if(motion)for(let i=0;i<24;i++){
      const a=i*TAU/24,r=123+hash(i)*36+86*t
      const dx=Math.cos(a),dy=Math.sin(a)
      line(g,color+'88',2,r*dx,r*dy,(r+13)*dx,(r+13)*dy)
    }
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*32,y=full?175:145
    g.fillStyle='#162445';g.fillRect(x-13,y-5,26,10)
    if(i<=3-n){
      g.fillStyle=color;g.fillRect(x-11,y-3,22,6)
      glow(g,x,y,15,color)
    }
  }
  const zoom=1+pulse*(full ? .21 : .07)
  g.scale(zoom,zoom)
  for(const [row,mask] of digits[n].entries())for(let i=0;i<5;i++){
    if(mask[i]==='0')continue
    const x=(i-2.5)*21,y=(row-3.5)*21-2
    g.fillStyle='#392456';g.fillRect(x,y+5,20,20)
    g.fillStyle=color;g.fillRect(x,y,20,20)
    g.fillStyle='#ffffff66';g.fillRect(x+3,y+3,14,13)
    g.fillStyle='#fff';g.fillRect(x+1,y+1,18,3)
    g.fillStyle='#19104452';g.fillRect(x,y+17,20,3)
  }
  g.restore()
}

// Never predict the start from local time. At elapsed zero the entire
// centre is clear, even if a player drops the first piece immediately.
export function drawOpening(g,elapsed,focus,motion,full){
  if(elapsed==null||elapsed>=LAUNCH_MS)return
  const n=Math.min(3,Math.max(0,Math.ceil(-elapsed/1000)))
  const t=motion?clamp(n?n+elapsed/1000:elapsed/LAUNCH_MS):.42
  g.save()
  g.scale(g.canvas.width/W,g.canvas.height/H)
  g.lineCap='round'
  if(n){
    if(focus)countdown(g,n,t,full,motion)
    sides(g,()=>{
      const y=H/2
      const a=full?15*(1-t)**3:0
      for(const dir of [-1,1]){
        line(g,colors[n],3,1,y+dir*56,1,y+dir*134,24,y+dir*157)
        if(full)star(g,24,y+dir*157,7,colors[n])
      }
      shape(g,colors[n],1,y-22,18+a,y,1,y+22)
    })
  }else{
    g.globalAlpha=motion?clamp((1-t)*2.6):.72
    sides(g,()=>{
      const y=H*(1-ease(t*.91))
      line(g,mint,4,2,0,2,H)
      glow(g,2,y,full?78:35,mint)
      for(let i=0;i<(full?5:3);i++)chevron(g,15,y+i*20,11,i?'#53ffcd':'#edfff8',-1)
      if(!full)return
      for(let i=0;i<26;i++){
        const x=4+hash(i)*38,tip=H*((1+hash(i+63)-t*.94)%1)
        if(i%4)line(g,i%3?mint:'#fff',1.7,x,tip,x,tip+hash(i+30)*54)
        else star(g,x,tip,8,ice)
      }
    })
  }
  g.restore()
}

function trophy(g,t,full){
  g.save()
  g.translate(500,192)
  const zoom=full?ease(t*4)+.09*Math.sin(Math.PI*clamp((t-.12)*4)):1
  g.scale(zoom,zoom)
  glow(g,0,0,142,'#ffb32a')
  for(const d of [-1,1]){
    g.save()
    g.scale(d,1)
    if(full){
      g.save()
      g.scale(ease(t*3.1),1)
      for(let i=0;i<4;i++){
        const x=232-i*29,y=-53+i*26
        shape(g,'#221b5a',60,y+22,x+6,y-9,x-26,y+20,60,y+47)
        shape(g,i<2?'#79fdf0':'#549bff',70,y+24,x,y-6,x-27,y+15,70,y+41)
        line(g,'#fff7cd',2,74,y+25,x-4,y-5)
      }
      g.restore()
    }
    for(const [w,c] of [[17,'#793716'],[12,'#ffc038'],[4,'#fff29a']])
      line(g,c,w,50,-54,89,-54,89,-27,76,-4,45,7)
    g.restore()
  }
  g.fillStyle='#ffae19';g.fillRect(-13,15,26,39)
  g.fillStyle='#fff2a1';g.fillRect(-8,18,8,31)
  shape(g,'#b05617',-70,-72,70,-72,55,-1,25,30,-25,30,-55,-1)
  shape(g,'#ffbd24',-65,-69,65,-69,49,-6,21,22,-21,22,-49,-6)
  shape(g,'#ffe871',-65,-69,-15,-69,-3,22,-21,22,-49,-6)
  shape(g,'#fff6b8',-53,-67,-38,-67,-29,-6,-37,-11)
  shape(g,'#f88718',47,-62,61,-62,48,-10,28,12)
  for(const [w,y] of [[150,-77],[65,43],[96,55]]){
    g.fillStyle='#a6531e';g.fillRect(-w/2,y,w,16)
    g.fillStyle=gold;g.fillRect(-w/2,y,w,11)
    g.fillStyle='#fff8bb';g.fillRect(-w/2,y,w,4)
  }
  const points=[]
  for(let i=0;i<10;i++){
    const a=TAU*i/10-Math.PI/2,r=i%2?13:27
    points.push(Math.cos(a)*r,-24+Math.sin(a)*r)
  }
  shape(g,'#91372a',...points)
  star(g,0,-24,14,'#fff3ac')
  star(g,61,-73,14+6*Math.cos(t*18),'#fff')
  g.restore()
}

function confetti(g,t){
  const colors=[mint,gold,'#ff617f',ice,'#b998ff']
  for(let i=0;i<105;i++){
    const u=clamp((t-hash(i)*.27)*1.32)
    if(!u||u===1)continue
    const x=500+(i%2?1:-1)*(150+hash(i+51)*540)*u
    const y=273-(170+hash(i+81)*970)*u+940*u*u
    if(Math.abs(x-500)<344&&y>277&&y<460)continue
    g.save();g.translate(x,y);g.rotate(i+u*9)
    g.globalAlpha=clamp((1-u)*6)
    if(i%6===0)star(g,0,0,10,'#fff5b3')
    else{
      g.fillStyle=colors[i%5]
      g.fillRect(-5,-6,10*Math.cos(17*u+i),13)
    }
    g.restore()
  }
}

// The shared ceremony owns the standings. This splash marks the end
// of play without pre-empting changes in rank from the award bonuses.
export function drawFinish(overlay,age,motion,full){
  const canvas=overlay.querySelector('canvas'),g=canvas.getContext('2d')
  const t=motion?clamp(age/OUTRO_MS):.6
  const reveal=motion?ease((t-.04)*4):1
  overlay.style.opacity=motion?clamp(t*7)*clamp((1-t)*8):1
  overlay.style.setProperty('--reveal',reveal)
  g.clearRect(0,0,canvas.width,canvas.height)
  g.save()
  g.scale(canvas.width/1000,canvas.height/600)
  g.lineJoin='round'
  if(full){
    glow(g,500,232,230,'#7644eb')
    for(let i=0;i<24;i++){
      const angle=i*TAU/24+t*.32,r=142+hash(i)*69
      shape(g,'#b79fff24',500,215,500+Math.cos(angle)*r,215+Math.sin(angle)*r,
        500+Math.cos(angle+.08)*r,215+Math.sin(angle+.08)*r)
    }
    confetti(g,t)
  }
  trophy(g,t,full)
  g.translate(500,348)
  g.scale(.75+.25*reveal,1)
  shape(g,'#090d2e',-381,-57,381,-57,340,0,381,57,-381,57,-340,0)
  for(const d of [-1,1]){
    g.save()
    g.scale(d,1)
    line(g,gold,5,0,-56,375,-56,336,0,375,56,0,56)
    line(g,'#b56224',3,0,62,388,62,345,0,386,-59)
    for(let i=0;i<3;i++){
      const x=278+16*i
      shape(g,i===0?'#ffe989':'#ffaf31',x,-17,x+13,0,x,17,x+9,17,x+22,0,x+9,-17)
    }
    if(full)star(g,348-t*302,56,13,'#fff9c9')
    line(g,mint,3,155,100,220,100)
    star(g,234,100,9,mint)
    g.restore()
  }
  g.restore()
}
