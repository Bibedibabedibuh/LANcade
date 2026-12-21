import {dist,trace,sees} from './rules.js'
const tau=Math.PI*2
// Read the Toybox TNT sheet directly. Its renderer assumes a tile grid and
// a document-relative path, while this game uses continuous world units.
const sheet=new Image(),sprites={}
sheet.src='/toyboxtnt/fx.webp'
const frames={
  puff:[7,10,301,292],flare:[315,9,310,296],flash:[639,19,293,275],
  plank:[9,334,298,277],chip:[351,355,249,228],scorch:[950,322,290,278],
  pool:[8,655,292,264],spray:[319,633,303,298],drop:[694,645,176,272],drip:[943,656,300,254],
  eye:[29,966,251,260],bone:[298,966,325,263],coil:[632,958,305,272],heart:[955,937,281,315]
}
export const fxReady=sheet.decode().then(()=>{
  for(const [name,rect] of Object.entries(frames)){
    const tile=document.createElement('canvas'),scale=(['spray','pool','flash','scorch'].includes(name)?240:80)/Math.max(rect[2],rect[3])
    tile.width=Math.round(rect[2]*scale);tile.height=Math.round(rect[3]*scale)
    const c=tile.getContext('2d')
    c.imageSmoothingQuality='high';c.drawImage(sheet,...rect,0,0,tile.width,tile.height)
    sprites[name]=tile
  }
})
function prop(c,name,size){
  const tile=sprites[name],unit=size/Math.max(tile.width,tile.height)
  const w=tile.width*unit,h=tile.height*unit
  c.drawImage(tile,-w/2,-h/2,w,h)
}
function oval(c,x,y,w,h,col){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill()
}
function paint(c,kind,age,k){
  if(kind==='drop')prop(c,kind,.21)
  else if(kind==='eye'){
    if(age>1.8&&age<1.9)c.scale(1,.12)
    prop(c,kind,.36)
  }else if(kind==='bone')prop(c,kind,.49)
  else if(kind==='heart')prop(c,kind,.58)
  else if(kind==='chip'||kind==='plank')prop(c,kind,.34)
  else if(kind==='coil'&&k!==5){
    prop(c,kind,.85)
  }else if(kind==='nose'){
    oval(c,0,0,.26,.23,'#d98942')
    for(const x of [-.096,.096]){
      oval(c,x,-.065,.077,.085,'#fff6dc')
      oval(c,x,-.065,.038,.042,'#2d1610')
    }
    oval(c,0,.06,.122,.103,'#96cc25');oval(c,-.032,.028,.041,.025,'#ffffbe')
  }else if(kind==='bow'){
    for(const side of [-1,1])oval(c,side*.14,0,.14,.118,'#ff6794')
    oval(c,0,0,.092,.088,'#cd154d');oval(c,0,0,.045,.045,'#ffcc7b')
  }else if(kind==='coil'){
    c.beginPath()
    for(let i=0;i<80;i++){
      const a=i*.32,r=.015+i*.004
      const wound=k===5?Math.min(1,age*1.25):0
      c.lineTo(wound*r*Math.cos(a)+(1-wound)*(i*.014-.55+.112*Math.cos(a)),
        wound*r*Math.sin(a)+(1-wound)*.16*Math.sin(a))
    }
    for(const [w,col] of [[.143,'#820f25'],[.11,'#ff7191'],[.025,'#ffd9c6']]){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  }else if(kind==='bolt'){
    oval(c,0,0,.116,.116,'#ffc460')
    c.fillStyle='#663717';c.fillRect(-.08,-.02,.16,.04);c.fillRect(-.02,-.08,.04,.16)
  }else if(kind==='present'){
    c.fillStyle='#f54129';c.fillRect(-.32,-.24,.64,.48)
    c.fillStyle='#ffe585';c.fillRect(-.06,-.24,.12,.48)
    c.fillRect(-.36,-.23-Math.min(.48,age*1.1),.72,.1)
    if(age>.37){
      c.font='900 .33px Arial';c.fillStyle='#fff4c9';c.fillRect(-1.6,-1.22,3.2,.47)
      c.textBaseline='middle';c.textAlign='center';c.fillStyle='#492211';c.fillText('Gute Besserung!',0,-.98,3)
    }
  }else if(kind==='flash'){
    if(k===4){prop(c,'puff',.8+age*1.6);prop(c,'flare',1.03-age)}
    prop(c,'flash',Math.max(.14,1-age*4))
  }else{
    c.fillStyle='#dc9449';c.fillRect(-.14,-.045,.28,.09)
  }
}
// Clip each expanding stain to the cover in place at impact.
function spill(blocks,x,y,id,full){
  const tile=document.createElement('canvas')
  tile.width=tile.height=192
  const c=tile.getContext('2d')
  c.translate(96,96);c.scale(48,48)
  c.rotate(id*2.39)
  if(full)prop(c,'scorch',2.1)
  prop(c,'spray',3.55)
  c.rotate(id*.7);prop(c,'pool',1.93)
  if(full){
    for(let i=0;i<15;i++){
      c.rotate(2.4);c.save();c.translate(.85+(i*7%13)/13,0);prop(c,'drop',.1+i%4*.048);c.restore()
    }
  }
  const clip=new Path2D()
  for(let i=0;i<96;i++){
    const dx=Math.cos(i*tau/96),dy=Math.sin(i*tau/96)
    const d=trace(blocks,x,y,dx,dy,2.1)
    clip.lineTo(dx*d,dy*d)
  }
  clip.closePath()
  return {tile,clip}
}
export function effects(){
  const feet=new Map()
  let parts=[],marks=[],mode,last=0
  function reset(){parts=[];marks=[];feet.clear();last=0}
  function add([id,t,kind,x,y,k,a],blocks,prefs){
    if(mode!==prefs.gore){reset();mode=prefs.gore}
    const full=mode===2
    let seed=id
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    function push(type,speed=0,angle=a,life=2,up=0,z=.15){
      parts.push({type,x,y,k,t,life,z,up,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
        spin:speed?(random()-.5)*17:0,a:type==='present'?0:angle})
    }
    if(kind==='out'||kind==='hit'){
      push('bolt',2,a+1.4,1.4,4)
      const dead=kind==='out'
      const count=dead?(full?128:9):(full?7:3)
      for(let j=0;j<count;j++){
        const angle=a+(random()-.5)*(j%3?2.45:tau)
        const type=mode&&j%6?'drop':j%2?'plank':'chip'
        push(type,2+random()*(dead?8:4),angle,.46+random()*.54,random()*4)
      }
      if(dead&&mode){
        marks.push({x,y,t,pool:spill(blocks,x,y,id,full)})
        if(full){
          if(k===0)push('nose',2,a,2,4)
          if(k===2)push('bow',7,a,3,3)
          for(const type of ['bone','heart','eye','eye','coil','bone','bone','bone']){
            const paired=k===3&&type==='eye'
            push(type,paired?9:3+random()*3,paired?a+(parts.length%2?.09:-.09):a+(random()-.5)*3.5,3,paired?5:4+random()*3)
          }
        }
      }
    }else if(kind==='burst'||kind==='break'){
      if(kind==='burst'){
        push('present',0,0,2,0,0)
        push('flash',0,0,.24)
      }
      for(let j=0;j<(full?18:6);j++)push(j%2?'chip':'plank',random()*7,random()*tau,1.3,random()*5)
    }else if(kind==='impact'&&k===1)push('cork',0,a,2,0,0)
    else if(kind==='shot'){
      if(k!==5){
        const d=trace(blocks,x,y,Math.cos(a),Math.sin(a),1.04)
        x+=Math.cos(a)*d;y+=Math.sin(a)*d
        push('flash',0,0,.09)
      }
    }
    const cap=full?240:48
    if(parts.length>cap){
      // Keep the distinctive pieces of simultaneous eliminations visible.
      let excess=parts.length-cap
      parts=parts.filter(p=>{
        if(!excess||!['drop','chip','plank'].includes(p.type))return true
        excess--;return false
      }).slice(-cap)
    }
  }
  function draw(c,t,s,prefs,blocks,me,player){
    if(mode!==prefs.gore){reset();mode=prefs.gore}
    const dt=Math.max(0,Math.min(.045,(t-last)/60));last=t
    const visible=o=>!player||!me||sees(blocks,me,o)
    marks=marks.filter(m=>t-m.t<720&&(m.box==null||!(s.broken>>m.box&1))).slice(-160)
    if(mode===2)for(const p of s.players){
      if(p.x==null)continue
      if(marks.some(m=>m.pool&&dist(p,m)<.89))feet.set(p.id,{x:p.x,y:p.y,n:6})
      const f=feet.get(p.id)
      if(f&&f.n&&dist(f,p)>.39){
        f.x=p.x;f.y=p.y
        marks.push({x:p.x+(f.n--%2?.11:-.11),y:p.y,t,foot:true})
      }
    }
    for(const m of marks)if(visible(m)){
      const age=Math.max(0,(t-m.t)/60)
      c.save();c.translate(m.x,m.y)
      c.globalAlpha=Math.min(1,(12-age)*.55)*(mode===1?.4:1)
      if(m.pool){
        const r=(mode===1?.74:2)*Math.min(1,.17+age*2.15)
        c.clip(m.pool.clip)
        c.drawImage(m.pool.tile,-r,-r,r*2,r*2)
      }else if(m.foot){
        oval(c,0,0,.084,.063,'#990420')
        for(let i=-1;i<=1;i++)oval(c,i*.065,-.079,.03,.038,'#a60212')
      }else{
        prop(c,'spray',.55)
        c.scale(1,Math.min(1,.22+age*2));c.translate(0,.1)
        prop(c,'drip',.44)
      }
      c.restore()
    }
    parts=parts.filter(p=>(t-p.t)<60*p.life)
    for(const p of parts){
      const age=Math.max(0,(t-p.t)/60),speed=Math.hypot(p.vx,p.vy)
      if(speed>.05){
        const u=p.vx/speed,v=p.vy/speed,h={}
        const d=trace(blocks,p.x,p.y,u,v,dt*speed,h)
        p.x+=d*u;p.y+=d*v
        if(h.o){
          p.x+=h.nx*.002;p.y+=h.ny*.002
          const f=2*(p.vx*h.nx+p.vy*h.ny)
          p.vx=(p.vx-f*h.nx)*.74;p.vy=(p.vy-f*h.ny)*.74
          if(p.type==='bow'){p.vx=p.vy=p.z=p.spin=0;p.a=0}
          if(p.type==='drop'){
            if(mode===2&&h.o.door==null&&!marks.some(m=>m.box===h.o.crate&&dist(m,p)<.32))marks.push({x:p.x,y:p.y,t,box:h.o.crate})
            p.life=0;continue
          }
        }
        p.z+=p.up*dt;p.up-=15*dt
        if(p.z<=0){
          p.z=0;p.up=Math.abs(p.up)*(p.type==='heart'?.66:.43)
          const friction=p.type==='eye'?.87:.62
          p.vx*=friction;p.vy*=friction;p.spin*=friction
        }
        p.a+=dt*p.spin
      }
      if(!visible(p))continue
      if(p.type==='eye'||p.type==='heart'||p.type==='coil'||p.type==='bone'){
        oval(c,p.x,p.y+.08,.16,.07,'#28080677')
      }
      c.save();c.translate(p.x,p.y-p.z);c.rotate(p.a)
      c.globalAlpha=Math.min(1,(p.life-age)*13)
      if(p.type==='flash'&&p.k===4)c.scale(4,4)
      if(p.type==='eye'&&age>2.55)c.scale(1,.48)
      paint(c,p.type,age,p.k);c.restore()
    }
  }
  return {draw,add,reset}
}
