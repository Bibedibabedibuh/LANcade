// Coordinates are in hundredths of the costume width. Origin between the boots.
import {clamp,round,line,navy} from './stage.js'
import {hotFace,focus,exertion} from './expression.js'
const {cos,sin,PI}=Math
const loaded={}
function load(key){
  const image=loaded[key]=new Image()
  image.src=new URL('./art/'+key+'.webp',import.meta.url).href
  return image.decode()
}
export const art=loaded
const sheets=['tiere','wald','alm']
export const ready=Promise.all(['alpen','steg',...sheets,'teile','trikots'].map(load))
// New sheets contain all 12 animals in roster order. The original teeth
// and resting poses use one 2x2 sheet per group of four.
const grimaces={5:'pusten',6:'beissen',8:'rufen',9:'platzen'}
const extras=[...sheets.map(key=>'zug-'+key),...Object.values(grimaces),'filz']
export const expressions=Promise.all(extras.map(key=>load(key).catch(()=>{})))
const animal=p=>p.figure?p.figure-1:Math.abs(p.avatar|0)%12
// Custom selections take priority over the default seat numbers used by bots.
export function dressBots(players){
  const taken=new Set(players.filter(p=>!p.bot).map(animal))
  for(const p of players){
    if(!p.bot)continue
    let id=animal(p)
    if(taken.has(id)){
      id=0
      while(taken.has(id))id++
      p.avatar=id
    }
    taken.add(id)
  }
}
function face(c,id,x,y,size,pace=0,heat=0){
  const key=sheets[id>>2]
  const atlas=art[grimaces[Math.min(9,pace)]]
  const strain=art['zug-'+key]
  let img=art[key]
  if(atlas?.naturalWidth)img=atlas
  else if(pace>=5&&strain.naturalWidth)img=strain
  if(!img?.naturalWidth)return
  const cols=img===atlas?4:2
  const tile=img===atlas?id:id%4
  const d=img.naturalWidth/cols,sx=tile%cols*d,sy=Math.floor(tile/cols)*d
  if(heat&&img!==art[key])c.drawImage(hotFace(img,id,sx,sy,d,heat),x,y,size,size)
  else c.drawImage(img,sx,sy,d,d,x,y,size,size)
  if(img===art[key]&&pace>=3)focus(c,id,y,art.filz)
}
export function headPreview(canvas,id){
  const paint=()=>face(canvas.getContext('2d'),id,0,0,canvas.width)
  if(art.alm.complete&&art.wald.complete&&art.tiere.complete)paint()
  else ready.then(paint)
}
export function miniature(p){
  const canvas=document.createElement('canvas')
  canvas.className='felt'
  canvas.ariaHidden='true'
  canvas.width=canvas.height=72
  headPreview(canvas,animal(p))
  return canvas
}
function head(c,a){
  const {p,portrait,dir,nod,pace}=a
  const heat=clamp(pace-5,0,4)
  c.save()
  c.translate(-6,-38)
  c.rotate(nod)
  if(portrait){
    c.save()
    if(dir<0)c.scale(-1,1)
    const w=portrait.naturalWidth,h=portrait.naturalHeight,d=Math.min(w,h)
    c.beginPath()
    c.arc(0,-32,39,0,PI*2)
    c.clip()
    if(heat)c.drawImage(hotFace(portrait,null,(w-d)/2,(h-d)/2,d,heat),-39,-71,78,78)
    else c.drawImage(portrait,(w-d)/2,(h-d)/2,d,d,-39,-71,78,78)
    c.restore()
  }else{
    const id=animal(p)
    // Align the chin with the collar, irrespective of ears and antlers.
    const bottom=[.95,.96,.91,.91,.96,.96,.92,.92,.91,.92,.95,.95][id]
    face(c,id,-43,9-87*bottom,87,pace,heat)
  }
  if(pace>=3)exertion(c,a,art.filz)
  c.restore()
}
function arm(c,side,x,y,angle,length){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  const width=length/.71
  // Shoulder and grip centers are 17% and 88% along the sleeve.
  c.drawImage(art.teile,side?942:69,585,770,282,-width*.17,-13,width,26)
  c.restore()
}
function legs(c,side,kick){
  // Separate hip pivots allow a scissor kick as the player falls.
  for(const foot of [-1,1]){
    c.save()
    c.translate(-5,-33)
    c.rotate(kick*foot)
    const sx=side*887+(foot<0?0:398)
    const w=foot<0?398:489
    c.drawImage(art.trikots,sx,477,w,354,foot<0?-45:-.2,-6,w/8.87,39.5)
    c.restore()
  }
}
function drawArm(c,a,near){
  const {side,shoulderX,shoulderY,lift,effort}=a
  const x=shoulderX+(near?-5:8),y=shoulderY+(near?0:-3)
  const dx=(near?17:32)-x-effort*5
  const dy=-50-y+(near?1:-1)
  const angle=Math.atan2(dy,dx)*(1-lift)+(near?-2.72:-.48)*lift
  arm(c,side,x,y,angle,Math.hypot(dx,dy)*(1-lift)+44*lift)
}
export function drawActor(c,a,foreground){
  const {x,y,dir,side,size,p,angle,hop,tilt,hip,kick}=a
  c.save()
  c.translate(x,y)
  c.scale(dir*size/100,size/100)
  if(!foreground&&!a.fall){
    c.fillStyle='#2d10066b'
    c.beginPath()
    c.ellipse(0,0,47-hop,4,0,0,2*PI)
    c.fill()
  }
  c.translate(0,-hop-54)
  c.rotate(angle)
  c.translate(0,54)
  if(p.online===false)c.globalAlpha=.54
  if(!foreground){
    drawArm(c,a,false)
    legs(c,side,kick)
    c.translate(-10,hip)
    c.rotate(tilt)
    c.drawImage(art.teile,side?1030:189,19,555,555,-25,-47,50,51)
    head(c,a)
  }else drawArm(c,a,true)
  c.restore()
}
export function pose(a,t,age,still){
  const {i,fall,win,effort}=a
  const phase=t*3.1+i*2+a.side
  const cheer=win?(still?1:clamp((age-.12)*4)):0
  a.hop=still?0:cheer*15*Math.abs(sin((age-.12)*6+i))
  a.lift=win?cheer:clamp(fall*5)
  a.kick=fall?sin(fall*11)*.38:0
  a.angle=fall?fall*PI*1.52:0
  a.hip=-33+(still?0:sin(phase)*1.1+effort*3)
  a.tilt=(still?0:sin(phase+.5)*.032)-effort*.23+.13*a.lift
  a.nod=still?0:cos(phase)*.047+effort*.14+sin(age*9)*cheer*.11
  if(!still&&a.pace>=7)a.nod+=sin(t*39+i)*.028
  a.shoulderX=-10+22*sin(a.tilt)
  a.shoulderY=a.hip-22*cos(a.tilt)
}
export function tag(c,a,scene,myId){
  const {p,dir,i,x,size}=a
  if(a.fall)return
  const {w,h,ground,count,space}=scene
  const local=p.id===myId&&globalThis.lcPersonal?.mark!==false
  const en=document.documentElement.lang==='en'
  const stagger=count>2
  const font=clamp(Math.min(w*(count>4?.014:.017),h*.032),10,23)
  const high=stagger&&i%2
  const gap=stagger?1.64:1
  const max=Math.min(space*gap-font*.75,w*.29)
  let name=p.balance?'AUTO':local?(en?'YOU':'DU'):p.bot?'BOT '+p.name.replace(/^Bot /i,''):p.name
  name=name||'–'
  c.font='800 '+font+'px Barlow, sans-serif'
  if(c.measureText(name).width>max){
    const letters=Array.from(name)
    const min=p.bot?3:1
    while(letters.length>min&&c.measureText(letters.join('')+'…').width>max)letters.pop()
    name=letters.join('')+(letters.length>min?'…':'')
  }
  const width=Math.min(c.measureText(name).width,max)+font*.73
  const cx=clamp(x-dir*size*.14,width/2+2,w-width/2-2)
  const y=ground-size*1.61-font*(high?3.75:1.88)
  const bottom=y+font*1.45
  if(high)line(c,cx,bottom,cx,ground-size*1.6,Math.max(1,font*.09),navy)
  round(c,cx-width/2,y+font*.14,width,font*1.45,font*.36,local?'#ad5623':'#081525')
  round(c,cx-width/2,y,width,font*1.45,font*.36,local?'#ffda46':navy)
  if(local){
    c.beginPath()
    c.moveTo(cx-font*.39,bottom-1)
    c.lineTo(cx+font*.39,bottom-1)
    c.lineTo(cx,bottom+font*.41)
    c.fill()
  }
  c.fillStyle=local?navy:p.bot?'#acf5e6':'#fff'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(name,cx,y+font*.67,max)
}
