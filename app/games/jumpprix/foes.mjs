import {PX,PY,TILE_H,bodyHeight,courseFor,solid} from '../../public/jumpprix/course.js'

// Like run_normal_sprite in SuperMarioWorldRecomp, run one shared actor
// per slot, not one per viewport. Velocities are signed sixteenths of a
// native pixel per tick. Positions use Jump Prix's centre and foot anchor.
const dx=1/(16*PX),dy=1/(16*PY)
const eligible=(p,t)=>!p.out&&!p.dnf&&p.finish==null&&p.reset<=t
const direction=(a,p)=>p.x<a.x?-1:1
const chuck=a=>a.kind==='chuck'||a.kind==='pitcher'
export function classicState(course){
  if(course.classic==null)return {}
  return {actors:course.enemies.map(({id,x,y,kind,red})=>({id,x,y,kind,red,dir:-1,age:0,vx:0,vy:0,pose:0})),
    shots:[],loose:course.shells.map(shell=>({...shell,ready:0,v:0,vy:0}))}
}

function nearest(s,a){
  let best,distance=Infinity
  for(const p of s.players){
    if(!eligible(p,s.t))continue
    const d=((p.x-a.x)*PX)**2+((p.y-a.y)*PY)**2
    if(d<distance){distance=d;best=p}
  }
  return best
}

// Shared collision geometry, including the actual tops of pipes and islands.
// Red Koopas test the ledge ahead. Green and shell-less green ones can fall.
function terrain(s,c,a,gravity,edge=false){
  const next=a.x+a.vx*dx,parts=c.blockAt(next).parts
  const side=next+Math.sign(a.vx)*6/PX
  const wall=parts.some(f=>(f.kind==='pipe'||f.kind==='cliff')&&f.a<side&&side<f.z&&
    f.y>a.y+.001&&(f.bottom==null||f.bottom<a.y+TILE_H)&&
    (a.vx>0?a.x<=f.a:a.x>=f.z))
  const ledge=edge&&a.ground&&!parts.some(f=>f.a<=next&&f.z>=next&&Math.abs(f.y-a.y)<.001&&solid(s,f,a))
  if(wall||ledge){
    if(wall&&chuck(a)&&a.ground)a.vy=64
    else{a.dir*=-1;a.vx=0;a.turn=s.t+8}
  }else a.x=next
  const old=a.y
  a.y+=a.vy*dy
  a.vy=Math.max(-64,a.vy-gravity)
  a.ground=false
  if(a.y<=old)for(const f of parts){
    if(f.a>a.x||f.z<a.x||f.y>old+.001||f.y<a.y||!solid(s,f,a))continue
    a.y=f.y;a.vy=0;a.ground=true
  }
}

function koopa(s,c,a,e){
  if(a.stun>s.t){terrain(s,c,a,3,a.red);a.pose=3;return}
  const bare=a.kind==='beach',wing=a.kind==='para'
  a.vx=a.dir*8
  terrain(s,c,a,3,a.red)
  a.pose=(a.age>>3)&1
  if(wing&&a.ground)a.vy=e.v&1?48:80 // $01:8C8C
  if(bare){
    a.pose+=a.blue?11:3
    const i=s.loose.findIndex(r=>r.ready<=s.t&&['red','green'].includes(r.kind)&&
      Math.abs(r.x-a.x)<10/PX&&Math.abs(r.y-a.y)<8/PY)
    if(i>=0){
      if(a.blue){
        const r=s.loose[i]
        if(r.kick==null){r.kick=s.t+12;return}
        if(s.t>=r.kick){
          s.loose.splice(i,1)
          s.rolls.push({kind:r.kind,x:r.x,y:r.y,v:a.dir*12,vy:0,at:s.t,end:s.t+420,chain:0})
        }
        return
      }
      const [shell]=s.loose.splice(i,1)
      a.kind='koopa';a.red=shell.kind==='red';a.pose=2;a.turn=s.t+8
    }
  }else if(wing)a.pose+=5
  else if(a.turn>s.t)a.pose=2
}

// $01:E2E0. On Yoshi's Island the mound warns for $68 ticks. The low
// X bit distinguishes a hopping mole from one accelerating after Mario.
function mole(s,c,a,e,p){
  if(!a.emerged){
    if(a.wait==null&&Math.abs(p.x-a.x)*PX<96)a.wait=104
    a.hidden=true
    if(a.wait==null||--a.wait>0)return
    a.hidden=false;a.emerged=s.t;a.vy=80;a.dir=direction(a,p)
  }
  if(a.landed){
    if(e.u&1){
      a.vx=a.dir*16
      if(a.ground&&s.t>=a.hop){a.vy=40;a.hop=s.t+80}
    }else{
      const dir=direction(a,p)
      a.vx=Math.max(-24,Math.min(24,a.vx+dir))
      a.dir=Math.sign(a.vx)||dir
    }
  }
  terrain(s,c,a,3)
  if(a.ground&&!a.landed){a.landed=true;a.hop=s.t+1}
  a.pose=!a.landed?2:a.ground?(s.t>>2)&1:1
}

// $02:EB31. Yellow capes dive into view. Grounded Super Koopas run
// for $30 frames, leap, dive briefly, then glide at constant altitude.
function superKoopa(s,a){
  a.x+=a.vx*dx;a.y+=a.vy*dy
  const beat=(s.t>>2)&1
  if(a.kind==='glider'){
    a.vx=24*a.dir
    if(!(s.t&1)&&a.vy<17)a.vy++
    a.pose=2+beat
  }else if(a.age<=48){
    a.vx=a.dir*Math.min(24,a.age)
    a.pose=beat+(a.age>24?6:0)
    if(a.age===48)a.vy=48
  }else if(a.age<=82){
    a.vy-=2;a.pose=7+beat
  }else{
    a.vy=Math.min(0,a.vy+1)
    a.pose=2+beat
  }
}

// $02:E13C. Wait inside the mouth if any racer stands over it.
function piranha(s,a,e){
  const rim=e.y+TILE_H
  if(a.hidden){
    if(s.t<a.rest||s.players.some(p=>eligible(p,s.t)&&Math.abs(p.x-a.x)*PX<27))return
    a.hidden=false;a.vy=64;a.flap=0
  }
  a.y+=a.vy*dy
  if(a.vy>16)a.vy-=2
  else if(!(s.t&3))a.vy=Math.max(-8,a.vy-1)
  a.pose=((++a.flap>>3)&1?0:2)+(a.vy<=16?(a.flap>>2)&1:0)
  if(a.vy<0&&a.y<=rim){a.y=e.y;a.hidden=true;a.rest=s.t+64}
}

function shoot(s,a,vx,vy,slot){
  if(s.shots.length>=8)return // original extended sprite slots
  const ball=slot==null
  s.shots.push({id:a.id+'-'+s.t+'-'+(slot??'b'),ball,x:a.x+(ball?a.dir*12/PX:0),
    y:a.y+12/PY,vx,vy,slot,at:s.t})
}

// $02:DFC9, $02:E079 and $02:9BA5. The outer two shots spread further;
// all four drift back and forth after reaching the top of the arc.
function lotus(s,c,a){
  terrain(s,c,a,1)
  const t=(a.age-1)%256
  a.pose=t<64?((t>>1)&1)*3:t<128?2:(t>>3)&1
  if(t===72)for(const [i,v] of [16,-16,6,-6].entries())shoot(s,a,v,i<2?20:24,i)
}

function pitcher(s,c,a,e,p){
  if(!a.timer||!(s.t&63))a.dir=direction(a,p)
  if(a.windup){
    a.windup--
    if(a.windup>=32&&a.windup<48)a.vy=0
    a.pose=[15,15,15,15,14,14,14,14,14,14,13,12,12,13,13,13][a.windup>>2]
    if(a.windup===38)shoot(s,a,a.dir*24,0)
  }else if((p.y-a.y)*PY>48&&a.ground){
    a.vy=56;a.windup=62
  }else{
    if(!a.timer)a.timer=[127,191,255,223][e.u&3]
    if(s.t&7)a.timer--
    a.pose=a.timer<64?0:[15,16,11,11][(a.timer>>3)&3]
    if(a.timer>=64&&(a.timer&31)===6&&!(a.nextBall>s.t)){
      shoot(s,a,a.dir*24,0);a.nextBall=s.t+8
    }
  }
  terrain(s,c,a,3)
}

// $02:C63B/C6A7/C74A. An attack retains its original target across
// overtakes, as in the recomp's committed_enemy_attack.
function charge(s,c,a,p){
  a.vx=0
  if(a.hurt>s.t){
    const elapsed=83-(a.hurt-s.t)
    a.pose=elapsed<3?5:elapsed<19?6:elapsed<35?5:elapsed<39?7:elapsed<47?8:elapsed<63?7:22+((s.t>>2)&1)
  }else if(a.runUntil>s.t){
    const target=s.players[a.target]
    if(target&&eligible(target,s.t)&&direction(a,target)===a.dir&&Math.abs(target.y-a.y)*PY<48)
      a.runUntil=s.t+32
    a.vx=a.dir*24;a.pose=9+((s.t>>1)&1)
  }else if(a.ready>s.t)a.pose=1
  else if(a.ready){
    a.ready=0;a.runUntil=s.t+64;a.pose=2
  }else{
    const look=Math.abs(((a.age>>2)%22)-11)
    a.dir=direction(a,p);a.pose=17+Math.min(4,Math.max(0,look-3))
    if(!(a.age%16)&&Math.abs(p.y-a.y)*PY<40){a.target=p.slot;a.ready=s.t+24}
  }
  terrain(s,c,a,3)
  if(a.vy>0)a.pose=3
}

export function advanceFoes(s){
  if(!s.actors)return
  const course=courseFor(s)
  s.shots=s.shots.filter(r=>{
    r.x+=r.vx*dx;r.y+=r.vy*dy
    if(!r.ball){
      if(!(s.t&3))r.vy=Math.max(-24,r.vy-1)
      if(r.vy<=0)r.vx=((s.t+r.slot*8)&8)?8:-8
    }
    return r.x>=0&&r.x<course.length&&r.y>-.6&&s.t-r.at<210
  })
  for(const a of s.actors){
    if(s.dead[a.id]!=null)continue
    const p=nearest(s,a)
    if(!p||Math.abs(p.x-a.x)*PX>(a.age?384:224))continue
    const e=course.enemies[a.id]
    if(!a.age){
      a.dir=direction(a,p)
      if(a.kind==='glider')a.vy=-40
      if(a.kind==='piranha')a.hidden=true
    }
    a.age++
    switch(a.kind){
      case 'koopa':case 'beach':case 'para':koopa(s,course,a,e);break
      case 'super':case 'glider':superKoopa(s,a);break
      case 'mole':mole(s,course,a,e,p);break
      case 'piranha':piranha(s,a,e);break
      case 'lotus':lotus(s,course,a);break
      case 'pitcher':pitcher(s,course,a,e,p);break
      case 'chuck':charge(s,course,a,p);break
    }
    if(a.y< -2||a.x< -1||a.x>course.length+1)s.dead[a.id]=s.t
  }
}

// A wing stomp strips the wings. A second stomp ejects the Koopa. Keep
// its colour when the shell is picked up by another participant.
function stomp(s,a,p){
  if(chuck(a)){
    if(a.hurt>s.t)return
    a.hits=(a.hits||0)+1
    if(a.hits<3){
      a.hurt=s.t+83;a.kind='chuck';a.runUntil=0;a.ready=a.hurt+48
      a.vx=0;a.safe=s.t+5
      return
    }
  }else if(a.kind==='super'&&!(courseFor(s).enemies[a.id].u&1)){
    // $01:A95D / $02:EAF2: a flashing cape turns into a free feather
    // and leaves a blue shell-less Koopa behind.
    s.drops.push({item:7,x:a.x,y:a.y,v:0,vy:48,at:s.t,end:s.t+540})
    a.kind='beach';a.blue=true;a.pose=11;a.safe=s.t+8;a.vy=0
    return
  }else if(a.kind==='para'){
    a.kind='koopa';a.vy=0;a.pose=0;a.safe=s.t+8;return
  }else if(a.kind==='koopa'){
    s.loose.push({x:a.x,y:a.y,v:0,vy:0,kind:a.red?'red':'green',ready:s.t+12})
    a.kind='beach';a.stun=s.t+32;a.safe=s.t+32;a.pose=3
    a.dir=-direction(a,p);a.vx=8*a.dir;a.vy=48
    return
  }
  s.dead[a.id]=s.t
}

export function classicContacts(s,prev,{hit,bounce,intercept}){
  const course=courseFor(s)
  for(const a of s.actors){
    if(!a.age||a.hidden||a.safe>s.t||s.dead[a.id]!=null)continue
    const e=course.enemies[a.id],plant=a.kind==='piranha'
    const h=(chuck(a)?26:a.kind==='koopa'||a.kind==='para'?27:16)/PY
    const bottom=plant?Math.max(e.y+TILE_H,a.y-8/PY):a.y
    const width=(a.kind==='lotus'?18:chuck(a)?15:12)/PX
    let response,stomper
    for(const p of s.players){
      if(!eligible(p,s.t)||Math.abs(p.x-a.x)>width||p.y>a.y+h||p.y+bodyHeight(p)<=bottom)continue
      const top=p.vy<0&&prev[p.slot].y>a.y+h*.58
      if(p.star>s.t){
        response='break';p.starChain++;p.smashed=s.t
      }else if(top&&(p.spin||p.riding||!e.danger)){
        const spin=p.spin
        bounce(p,s.t,a.y+h)
        if(p.riding&&e.danger)continue
        if(spin&&e.danger)p.spin=true
        else if(spin&&!chuck(a))response='break'
        else{
          response??='stomp'
          if(!stomper||Math.abs(p.x-a.x)<Math.abs(stomper.x-a.x))stomper=p
        }
      }else if(intercept(p,a.x,s.t))response='break'
      else hit(s,p,.64,32)
    }
    if(response==='break')s.dead[a.id]=s.t
    else if(response==='stomp')stomp(s,a,stomper)
  }
  s.shots=s.shots.filter(r=>{
    let blocked=false
    for(const p of s.players){
      if(!eligible(p,s.t)||Math.abs(p.x-r.x)*PX>=10||r.y<p.y-4/PY||r.y>p.y+bodyHeight(p)+4/PY)continue
      if(p.star>s.t||intercept(p,r.x,s.t))blocked=true
      else hit(s,p)
    }
    return !blocked
  })
}

// $01:C701. The first 48 frames are an upward toss, then alternate
// left/right acceleration with a short rise near each turning point.
export function driftFeather(s,r){
  if(s.t-r.at<48){r.y+=r.vy*dy;r.vy--;return true}
  const left=r.left
  r.v+=left?-2:2
  if(Math.abs(r.v)===32)r.left=!left
  r.vy=left?(r.v<0?-14:4):(r.v<0?4:-16)
  r.x+=r.v*dx;r.y+=r.vy*dy
  return r.y>-.6&&r.end>s.t
}
