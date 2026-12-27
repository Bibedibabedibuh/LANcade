import {bloom} from './ultra-air.js'
import {explosion} from './track-core.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const fract=x=>x-Math.floor(x)
const tau=2*Math.PI
const colors={ice:['#c0f6ff','#729fe6'],water:['#89ceff','#f2ffff'],snow:['#fff','#cce6ff'],
  grass:['#80c436','#48752b'],sand:['#ecbb69','#ffe4a0'],mud:['#704327','#aa6e42'],
  gravel:['#826957','#d5ba95'],wood:['#ae8556','#785743'],stone:['#baa798','#786c69']}
const flames=['','#18afff','#ff8e12','#ff42da','#ffb125']
const spectrum=['#ffe41e','#ff53be','#88fcff','#99ff6f']
const red=k=>k===17||k===6
const green=k=>k===3||k===5
function arc(c,x,y,u,v,t,width,color){
  const steps=Math.min(120,Math.ceil(Math.hypot(u-x,v-y)/width))
  for(let i=0;i<steps;i++){
    const a=i/steps
    const n=Math.sin(a*Math.PI)*Math.sin(Math.floor(i/4)*34+Math.floor(t/3))*3
    const px=x+(u-x)*a+n*width,py=y+(v-y)*a+n*width*.73
    c.fillStyle=color;c.fillRect(px-width,py-width,3*width,3*width)
    c.fillStyle='#f0ffff';c.fillRect(px,py,width,width)
    if(i%19===7){
      for(let j=0;j<7;j++)c.fillRect(px+j*width,py-j*width,width,width)
    }
  }
}

export function hazardLight(c,o,t){
  const k=o.kind
  if(k===12){
    bloom(c,0,-4.1,2.4,'#278aff',.6)
    for(const sign of [-1,1])arc(c,0,-4,sign*1.35,-4.5+.7*Math.sin(t*.21),t,.08,'#3b7aff')
  }else if(red(k)){
    bloom(c,0,-.8,1.8,'#ff4322',.52)
  }else if(k===9||k===31){
    const y=-(o.lift??Math.abs(Math.sin((o.age||0)/6)))-.75
    bloom(c,0,y,2.9,'#ff7b12',.74)
    for(let i=0;i<8;i++){
      const a=fract(t/17+i*.38)
      c.fillStyle=i%2?'#ff8b20':'#ffea5d'
      c.fillRect(Math.sin(8*i+a)*a*1.2,y-2.2*a,.15,.19)
    }
  }else if(k===explosion){
    const age=clamp(1-o.life/24),size=o.radius*(.55+age)
    bloom(c,0,-1,size,'#ff9724',1-age)
    for(let i=0;i<36;i++){
      const a=i*2.39,d=size*(.35+.6*fract(i*.61))
      const x=Math.cos(a)*d,y=Math.sin(a)*d*.42-age*(i%4)
      c.fillStyle=age<.3?'#fff5b2':age<.67?'#ff9b23':'#534055'
      c.fillRect(x,y,.23,.22)
    }
  }
}

export function coinGlint(c,t,x){
  const a=fract((t+x*2.7)/83)
  bloom(c,0,0,1.47,'#ffa318',.32)
  if(a<.14){
    const u=a*6-.42,v=-.32+a*.81
    c.fillStyle='#fffbc0';c.fillRect(u-.25,v,.6,.1);c.fillRect(u,v-.26,.1,.56)
  }
}

export function wheelEffects(c,p,cam,thrust,trail){
  const h=cam.atlas.drivers.get(p.n),t=cam.tick
  if((!h&&!p.rocket)||p.rescue||p.water>0||p.crush)return
  if(p.star){
    // Side highlights only. Keep the floor under a star unobstructed.
    const color=spectrum[Math.floor(cam.light.time*7)&3]
    for(const side of [-1,1])bloom(c,side*1.05,-1.7,1.74,color,.52)
  }
  if(cam.light.reduced)return
  if(thrust&&h&&!h.air)for(const side of [-1,1])
    bloom(c,side*.92,-.13,1.45,flames[thrust.color]||'#ff9e22',.67*thrust.power)
  const crosswind=cam.wind.y*cam.cos-cam.wind.x*cam.sin
  if(p.rocket){
    bloom(c,0,-.45,1.52,'#ff912a',.67)
    for(let i=0;i<13;i++){
      const a=fract(i*.72+t/19)
      c.fillStyle=i%2?'#cfcdcf88':'#78687788'
      c.fillRect(Math.sin(i*9+t*.21)*(.45+a*1.7)+a*crosswind,a-.67,.2+.43*a,.18+.33*a)
    }
    return
  }
  if(h.air)return
  const age=(t-h.landing)/18,land=age>=0&&age<1
  const type=trail?.frozen?'ice':cam.snow>.1?'snow':h.residue===3&&h.strength>.6?'water':h.type
  const grit=colors[type]
  if(!grit||!land&&!trail?.frozen&&(p.v<6||!h.skid&&['stone','wood'].includes(type)))return
  const count=land?13:h.skid?7:4
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const a=land?age:fract(t/17+.61*i)
    const power=land?1.7:h.skid?1:.72
    const u=side*(.83+a*power*(.4+i%4*.28))+crosswind*.27*a
    const v=a*.22-4*a*(1-a)*(.3+(i%5)*.21)*power
    c.fillStyle=grit[i%2]
    c.fillRect(u,v,type==='wood'?.26:.15,type==='ice'?.25:.12)
    if(type==='ice')c.fillRect(u-.07,v+.06,.28,.09)
  }
}

// Distort just the road behind a shock front or exhaust. Source and
// destination strips have integer pixel bounds. No whole-frame blur.
function refract(c,cam,u,v,size,amount){
  const d=c.canvas.height/cam.h,r=Math.min(72,Math.round(size))
  if(r<3||u< -r||u>cam.w+r||v< -r||v>cam.h+r)return
  for(let i=-r;i<=r;i+=3){
    const width=Math.round(Math.sqrt(r*r-i*i))
    const shift=Math.round(amount*Math.sin(i*.53+cam.tick*.32))
    if(!shift||width<1)continue
    const x=Math.round(u-width),y=Math.round(v+i)
    c.drawImage(c.canvas,x*d,y*d,width*2*d,3*d,x+shift,y,width*2,3)
  }
}

export function actionPass(c,cam,list){
  if(cam.light.reduced)return
  c.save()
  const zaps=[]
  let budget=6
  for(const {o,kind,u,v,scale,thrust,z} of list){
    if(z>85||scale<1)continue
    if(kind==='hazard'&&o.kind===explosion&&budget-->0)
      refract(c,cam,u,v-scale,o.radius*scale*.9,2.5*clamp(o.life/18))
    if(kind!=='kart')continue
    if(cam.tick-o.zappedAt>=0&&cam.tick-o.zappedAt<25)zaps.push({u,v:v-scale*1.4})
    if(o.horn){
      const size=(25-o.horn)*.51*scale
      if(budget-->0)refract(c,cam,u,v,size,2)
      c.fillStyle='#fff7aa'
      c.globalAlpha=clamp(o.horn/18)
      for(let i=0;i<96;i++){
        const a=i*tau/96
        c.fillRect(Math.round(u+Math.cos(a)*size),Math.round(v+Math.sin(a)*size*.38),2,2)
      }
      c.globalAlpha=1
    }else if(thrust&&o.mushroom&&budget-->0){
      refract(c,cam,u,v+.3*scale,scale*1.37,1.6)
    }
  }
  zaps.sort((a,b)=>a.u-b.u)
  for(let i=1;i<zaps.length;i++){
    const p=zaps[i-1],q=zaps[i]
    arc(c,p.u,p.v,q.u,q.v,cam.tick,1,'#5771ff')
  }
  c.restore()
}

export function projectileTrail(c,o){
  const age=clamp(o.age/13)
  c.globalAlpha=.72*(1-age)
  if(o.hit){
    for(let i=0;i<8;i++){
      const a=i*2.4
      c.fillStyle=i%2?'#fff597':'#ffa433'
      c.fillRect(Math.cos(a)*age*2,-.63+Math.sin(a)*age*2,.23,.18)
    }
  }else{
    const color=red(o.kind)?'#ff3324':'#ff9927'
    const size=.49*(1-age)
    bloom(c,0,-.7,1.17,color,.58)
    c.fillStyle=color;c.fillRect(-size*.5,-.69,size,size*.74)
  }
}


// Cache the first opaque pixel per column so the snow follows the silhouette.
const ridges=new WeakMap()
export function snowCap(c,image,row,amount,size,lift,large=false){
  if(amount<.12)return
  let cache=ridges.get(image)
  if(!cache)ridges.set(image,cache=new Map())
  if(!cache.has(row)){
    const mask=document.createElement('canvas')
    mask.width=mask.height=32
    const ctx=mask.getContext('2d')
    if(large)ctx.drawImage(image,(row%8)*64,(row>>3)*64,64,64,0,0,32,32)
    else ctx.drawImage(image,0,row*32,32,32,0,0,32,32)
    const data=ctx.getImageData(0,0,32,32).data,edge=[]
    for(let i=0;i<32;i++)for(let j=0;j<32;j++){
      if(data[(j*32+i)*4+3]<160)continue
      edge.push([i,j]);break
    }
    cache.set(row,edge)
  }
  c.save()
  const step=size/32
  c.fillStyle='#e3f7ff'
  for(const [x,y] of cache.get(row)){
    const height=Math.round(amount*(1.5+Math.sin(7*x)*.68))
    if(height)c.fillRect((x-16)*step,(y-32-height)*step-lift,step,height*step)
  }
  c.restore()
}

export function starOutline(c,stamp,left,top,size,t){
  stamp.save()
  stamp.globalCompositeOperation='source-in'
  stamp.fillStyle=spectrum[Math.floor(t*7)&3]
  stamp.fillRect(0,0,32,32)
  stamp.restore()
  c.save()
  c.globalAlpha*=.78
  const pixel=size/32
  for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){
    c.drawImage(stamp.canvas,left+x*pixel,top+y*pixel,size,size)
  }
  c.restore()
}

export function shotSample(o,prev,t){
  const pos={x:o.x,y:o.y,kind:o.kind,time:t}
  if(red(o.kind)||o.kind===31||o.kind===9)return pos
  if(green(o.kind)&&prev){
    const dx=o.x-prev.x,dy=o.y-prev.y
    if(o.bounced&&!prev.bounced||dx*prev.dx+dy*prev.dy<-.01)
      return {...pos,x:prev.x,y:prev.y,hit:true}
  }
}
