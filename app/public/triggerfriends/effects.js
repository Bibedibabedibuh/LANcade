import {dist,trace,sees} from './rules.js'
const tau=Math.PI*2
function oval(c,x,y,w,h,col){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill()
}
function paint(c,kind,age,k){
  if(kind==='drop'){
    oval(c,0,0,.135,.075,'#bc0014');oval(c,.025,-.03,.069,.019,'#ffb8a1')
  }else if(kind==='eye'){
    c.scale(1,age>1.8&&age<1.9?.12:1)
    oval(c,0,0,.165,.16,'#fff2de');oval(c,.04,0,.091,.11,'#167379')
    oval(c,.065,0,.05,.083,'#0e1212');oval(c,.04,-.05,.023,.023,'white')
  }else if(kind==='bone'){
    c.fillStyle='#ffebba';c.fillRect(-.2,-.048,.4,.096)
    for(const x of [-.2,.2])for(const y of [-.05,.05])oval(c,x,y,.069,.068,'#fff6dc')
  }else if(kind==='heart'){
    c.font='900 .55px Arial';c.fillStyle='#ff3953';c.fillText('♥',-.16,.16)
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
    c.beginPath()
    for(let j=0;j<16;j++){
      const a=j*tau/16,r=j%2?.13:.5
      c.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    c.fillStyle='#fffba6';c.fill();c.strokeStyle='#ff9414';c.lineWidth=.05;c.stroke()
  }else{
    c.fillStyle=kind==='cork'?'#dc9449':k%2?'#ffcb71':'#76ece0'
    c.fillRect(-.14,-.045,.28,.09)
  }
}
function pool(){
  const el=document.createElement('canvas')
  el.width=el.height=192
  const c=el.getContext('2d')
  c.translate(96,96)
  for(let i=0;i<85;i++){
    const a=i*2.39,r=Math.random()*76
    c.save();c.rotate(a)
    oval(c,r,0,26-r*.22,14-r*.15,i%3?'#a00216':'#de1019')
    if(i%4===0)oval(c,r,-2,7,1.3,'#ff9182')
    c.restore()
  }
  return el
}
export function effects(){
  const stain=pool(),feet=new Map()
  let parts=[],marks=[],mode,last=0
  function reset(){parts=[];marks=[];feet.clear();last=0}
  function add([id,t,kind,x,y,k,a],blocks,prefs){
    if(mode!==prefs.gore){reset();mode=prefs.gore}
    const full=mode===2
    function push(type,speed=0,angle=a,life=2,up=0,z=.15){
      parts.push({type,x,y,k,t,life,z,up,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
        spin:speed?(Math.random()-.5)*17:0,a:type==='present'?0:angle})
    }
    if(kind==='out'||kind==='hit'){
      push('bolt',2,a+1.4,1.4,4)
      const dead=kind==='out'
      for(let j=0;j<(dead?(full?42:9):4);j++){
        const angle=a+(Math.random()-.5)*2
        push(mode&&j%5?'drop':'chip',2+Math.random()*10,angle,1.4,Math.random()*4)
      }
      if(dead&&mode){
        marks.push({x,y,t,pool:true})
        if(full){
          if(k===0)push('nose',2,a,2,4)
          if(k===2)push('bow',7,a,3,3)
          for(const type of ['bone','heart','eye','eye','coil','bone']){
            const paired=k===3&&type==='eye'
            push(type,paired?9:3+Math.random()*3,paired?a+(parts.length%2?.09:-.09):a+(Math.random()-.5)*2.8,3,paired?5:4+Math.random()*3)
          }
        }
      }
    }else if(kind==='burst'||kind==='break'){
      if(kind==='burst'){
        push('present',0,0,2,0,0)
        push('flash',0,0,.24)
      }
      for(let j=0;j<(full?18:6);j++)push('chip',Math.random()*7,Math.random()*tau,1.3,Math.random()*5)
    }else if(kind==='impact'&&k===1)push('cork',0,a,2,0,0)
    else if(kind==='shot'){
      if(k!==5){
        const d=trace(blocks,x,y,Math.cos(a),Math.sin(a),1.04)
        x+=Math.cos(a)*d;y+=Math.sin(a)*d
        push('flash',0,0,.09)
      }
    }
    const cap=full?240:48
    if(parts.length>cap)parts.splice(0,parts.length-cap)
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
      const age=(t-m.t)/60
      c.save();c.translate(m.x,m.y)
      c.globalAlpha=Math.min(1,(12-age)*.55)*(mode===1?.4:1)
      if(m.pool){
        const r=(mode===1?.45:1.55)*Math.min(1,.3+age*2.7)
        c.drawImage(stain,-r,-r,r*2,r*2)
      }else if(m.foot){
        oval(c,0,0,.084,.063,'#990420')
        for(let i=-1;i<=1;i++)oval(c,i*.065,-.079,.03,.038,'#a60212')
      }else oval(c,0,Math.min(.16,age*.06),.078,.09+Math.min(.16,age*.06),'#ba091d')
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
            if(mode===2)marks.push({x:p.x,y:p.y,t,box:h.o.crate})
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
      c.save();c.translate(p.x,p.y-p.z);c.rotate(p.a)
      c.globalAlpha=Math.min(1,(p.life-age)*13)
      if(p.type==='flash'&&p.k===4)c.scale(4,4)
      if(p.type==='eye'&&age>2.55)c.scale(1,.48)
      paint(c,p.type,age,p.k);c.restore()
    }
  }
  return {draw,add,reset}
}
