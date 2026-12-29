// Pixel panoramas are painted at the actual track resolution, only on resize
// or a switch between the mountain and city courses. Same terrain at dusk.
import {tile} from './sprites.js'

const {round,abs,sin}=Math
export function noise(i){
  let x=Math.imul(i+17,0x45d9f3b)
  x=Math.imul(x^x>>>16,0x45d9f3b)
  return ((x^x>>>16)>>>0)/4294967296
}

const morning={
  sky:['#5845ae','#fb8593','#ffc06e','#fff2ab'],sun:'#ffffca',glow:'#ffdb6dbb',
  clouds:['#d95d8c','#ff9585','#ffda99'],
  ridges:[['#db707d','#ffac7c','#ffdc91'],['#9b487a','#d2637a','#ff9880'],['#554077','#824476','#b85976']],
  trees:'#433459'
}
const evening={
  sky:['#1b1552','#544091','#c75a97','#ffba7d'],sun:'#ffbf88',glow:'#ff688eaa',
  clouds:['#673580','#aa4b92','#ff9985'],
  ridges:[['#a04785','#e06486','#ff9785'],['#653a83','#a94b8c','#f3778b'],['#352868','#57377a','#905187']],
  trees:'#281e55'
}
const midnight={
  sky:['#0b1039','#22216a','#6342a3','#fe779e'],sun:'#defbff',glow:'#58baff77',
  clouds:['#382676','#523084','#9550a4'],
  ridges:[['#54378d','#7c4caa','#b161b6'],['#362673','#5e3c92','#854ba8']],
  trees:'#171747'
}

export function panorama(w,h,dusk,city){
  const c=tile(w,h),p=city?midnight:dusk?evening:morning
  const rect=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(round(x),round(y),round(a),round(b))}
  const sky=c.createLinearGradient(0,0,0,h)
  ;[0,.43,.72,1].forEach((stop,i)=>sky.addColorStop(stop,p.sky[i]))
  rect(sky,0,0,w,h)
  const mid=round(w/2)
  const x=city?round(mid-Math.min(w*.32,h*1.14)):mid
  const y=round(h*(city?.38:.686)),radius=round(h*(city?.123:.282))
  const halo=c.createRadialGradient(x,y,0,x,y,h*(city?.57:1.55))
  halo.addColorStop(0,p.sun)
  halo.addColorStop(.24,p.glow)
  halo.addColorStop(1,p.glow.slice(0,7)+'00')
  rect(halo,0,0,w,h)
  if(dusk)for(let i=0;i<w/4;i++){
    const sx=w*noise(i),sy=h*.67*noise(i+156)
    if(i%11===0){
      rect('#92cfff80',sx-1,sy,3,1)
      rect('#92cfff80',sx,sy-1,1,3)
    }
    rect(i%3?'#d8c6ff88':'#fff3db',sx,sy,1,1)
  }
  for(let i=-radius;i<=radius;i++){
    if(!city&&i>0&&i%5===0)continue
    const r=round(Math.sqrt(radius*radius-i*i))
    rect(city||i<radius*.42?p.sun:'#ffeb8e',x-r,y+i,2*r+1,1)
  }
  if(city){
    rect('#ade5fc',x-6,y-2,3,2)
    rect('#ade5fc',x-4,y,2,1)
    rect('#ade5fc',x+2,y+5,4,1)
  }
  // Flat cloud banks with broken, backlit undersides leave the sun clear.
  for(let i=0;i<w/20;i++){
    const a=round(w*noise(i+65)),b=round(h*(.16+.48*noise(i+89)))
    const width=round(14+noise(i+530)*47)
    if(abs(x-a)<radius+width*.62)continue
    const left=a-round(width/2)
    rect(p.clouds[0],left,b,width,2)
    for(let j=0;j<5;j++){
      const tall=round(noise(5*i+j+392)*4)
      rect(p.clouds[0],left+j*width/6,b-tall,width/5,tall)
    }
    rect(p.clouds[1],left-3,b+1,width+5,2)
    rect(p.clouds[2],left+(a<x?width*.4:0),b+3,width*.6,1)
    rect(p.clouds[2],left+width*.23,b+6,width*.2,1)
  }
  // Build each slope from irregular peaks and low saddles. Keep the centre
  // open for the timing marks. The inner face catches the sun, even at dusk.
  for(const [j,[shade,face,edge]] of p.ridges.entries()){
    for(const dir of [-1,1]){
      const seed=400*j+dir*173
      const gap=h*(.84+j*.062)
      let u=0,v=gap
      for(let n=0;u<=mid;n++){
        const end=u+round(h*(.16+noise(seed+n)*.4))
        const next=gap-h*(.09+.18*noise(seed+n+211)+(n%2?-.08:.068))*Math.min(1,end/h)
        for(let i=u;i<end;i++){
          const a=mid+i*dir,t=(i-u)/(end-u)
          const b=round(v+(next-v)*t+1.6*sin(i*.27+j)+noise(i+seed)*1.6)
          rect(shade,a,b,1,h-b)
          if(next<v){
            const depth=round(Math.min((end-i)*1.3,(v-next)*(.25+.58*t)+sin(i*.28)*2+noise(seed+i)*3))
            rect(face,a,b,1,depth)
            if(t>.38)rect(edge,a,b,1,t>.8?2:1)
          }
        }
        u=end;v=next
      }
    }
  }
  if(city)skyline(rect,w,h)
  for(let i=0;i<w;i+=3){
    const dist=Math.min(1,abs(i-mid)/h)
    const b=round(h*(1-.055*dist)+sin(i*.09)*dist*2)
    const size=round((city?4:11)*noise(230+i)*dist)
    rect(p.trees,i,b,3,h-b)
    for(let j=0;j<size;j++)rect(p.trees,i-(j>>2),b-size+j,1+2*(j>>2),1)
  }
  return c.canvas
}

function skyline(rect,w,h){
  for(let j=0;j<2;j++){
    for(let a=0;a<w;){
      const n=a+213*j,span=round(5+11*noise(n))
      const scale=Math.min(1,abs(a+span/2-w/2)/h)
      const roof=round(h*(.96-(.08+noise(n+93)*(j?.18:.32))*scale))
      const wall=j?'#1e1c54':'#453079'
      rect(wall,a,roof,span,h-roof)
      rect(j?'#3e2e75':'#704699',a,roof,2,h-roof)
      if(span>=11&&scale>.6){
        rect(wall,a+3,roof-4,span-5,4)
        rect(wall,a+5,roof-10,1,7)
        rect('#ff8c99',a+5,roof-10,1,1)
      }
      const light=n%2?'#ff9b87':'#78ceff'
      if(j&&span>9)rect(light,a,roof,span-1,1)
      for(let y=roof+3;y<h;y+=3)for(let i=3;i<span-1;i+=3){
        if(noise(n*53+i+y*233)>.63)rect(j?light:'#be77be',a+i,y,1,1)
      }
      a+=span+1
    }
  }
}
