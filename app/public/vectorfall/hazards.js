import {families,fleetIndex} from './fleet.js'
import {freight,loads} from './foundry.js'
import {clamp,smooth,action} from './rules.js'
import {tile} from './art.js'

const ink='#152135',red='#ff3928',gold='#ffd841',blue='#3befff',white='#fffaff'
const {sin,cos,PI}=Math

// Draw the threatened lane, not the current position of a moving object.
// Short segments follow bends and the two independent fork centrelines.
export function laneWarning(g,mid,time,fx,gap,motion,compact){
  const dt=g.tick-time
  if(dt>94||dt<0)return
  const side=Math.sign(mid),close=clamp(1-dt/90,0,1)
  const pulse=motion?.82+.18*cos(dt*.24):.91
  const intensity=(.42+.58*close)*pulse
  const reach=compact?3:5
  const at=g.hazard==='convoy'?g.d-dt*.31:g.hazard==='traffic'?g.d+dt*.39:
    g.hazard==='collapse'?Math.floor(g.d/8)*8:g.d
  for(const lane of g.closed)for(const s of [-1,1]){
    const x=lane*4+s*1.53
    for(let i=0;i<reach;i++){
      const end=at-i*5,start=end-4.72
      fx.deck(start,side*gap(start)+x,end,side*gap(end)+x,.68,.76,
        '#ff0e09',intensity*(1-i/(reach+2)),.12)
    }
  }
}

export function airUnit(part,drone,z,x,y,phase){
  part(z,x,y,1,1,1,white,0,0,false,0,drone?'Drone':'Cargo')
  if(drone)for(const s of [-1,1])
    part(z,x+s*1.22,y+.19,1,1,1,white,0,0,false,s*phase*4,'Fan')
}

export function scanner(part,fx,z,x,y,target,pulse,near){
  part(z-(near?1.18:1.6),x,y,near?.21:.39,near?.092:.2,.043,'#ff2214')
  fx.spread(z-1.71,x,y,2.4,1.34,'#ff2310',.85*pulse)
  if(!near)return
  fx.beam(z-1.64,x,y-.12,target-x,.1,1.51,.13,red,.42*pulse)
  fx.sprite(6,z-1.71,target,.088,3.54,4.52,0,.79*pulse)
  fx.deck(z-4.28,target,z+.54,target,3,3,red,.38*pulse)
}

// The jump marker is flat. The low-flight cue is a slim chevron mounted
// on the lower frame, repeated along the lip rather than across its face.
export function actionLights(g,mid,part,fx,near,lip,front){
  const jump=action(g.k)==='J',edge=g.n*2,z=g.d
  for(let x=mid-edge+2;x<mid+edge;x+=4){
    if(jump){
      for(const s of [-1,1]){
        part(z-4.45,x+s*.54,.083,1.51,.08,.32,gold,0,0,false,-s*.76)
        if(near)part(z-6.2,x+s*.54,.083,1.51,.08,.32,gold,0,0,false,-s*.76)
      }
      fx.deck(z-6.7,x,z-.56,x,3.6,3.1,gold,.31)
    }else{
      for(const s of [-1,1])part(front,x+s*.43,lip+.41,1.08,.17,.14,blue,0,s*.55)
    }
    fx.spread(front-.13,x,lip,5.1,1.01,jump?gold:blue,.45)
  }
}

// All moving silhouettes converge on the signed lane at the indicated
// cross-section. The decals, open lanes and pickups remain locked to it.
export function movingGate(g,mid,time,part,fx,gap,motion,near,sector=0){
  const dt=g.tick-time,z=g.d,edge=g.n*2,id=g.hazard
  const side=Math.sign(mid),u=smooth(clamp((dt-22)/54,0,1))
  const phase=motion?time*.11:0,pulse=motion?.78+.22*sin(phase*1.75):.86
  if(id==='wave'||id==='rotor'||id==='girder'){
    const jump=action(g.k)==='J',color=jump?gold:blue
    const at=z+(id==='wave'?clamp(dt,0,90)*.44:0)
    const center=side*gap(at)
    const lift=id==='girder'?3.2*u:0
    const h=(jump?.63:2.68)+lift
    if(id==='wave'){
      // Additive layers leave a clear view of the road behind the wave.
      if(near)for(const s of [-1,1]){
        const emitter=center+s*(edge-.38)
        part(at,emitter,.68,1,1,1,gold,0,0,false,0,'Emitter')
        for(let i=0;i<5;i++){
          const x=emitter-s*(.4+i*.52),y=1.09+.13*sin(i*3.2+phase)
          fx.beam(at-.2,x,y,-s*.54,.17*cos(phase+i*3),.08,.085,white,.78)
        }
      }
      const crest=1.19+.23*sin(phase)
      fx.beam(at,center,crest,0,.05,edge*1.44,edge*1.34,gold,.52*pulse)
      fx.deck(at-3.44,center,at+1.6,center,edge*2,edge*2,gold,.48)
      for(let j=0;j<3;j++){
        part(at+j*.78,center,.98-j*.4,edge*2,.115,.22,j?gold:white)
        fx.spread(at+j*.78,center,.77,edge*2.35,2.25,gold,.57)
      }
      for(let x=1-edge;x<edge;x+=2){
        fx.sprite(5,at,center+x,.65,1.39,.46,1.39+.65*sin(phase+x),pulse)
        fx.spread(at,center+x,1.34+.23*sin(phase+x),3.12,1.56,'#ffa433',.77)
        fx.sprite(5,at-.14,center+x,.74,2.57,.82,.22*sin(phase+x),.93)
      }
    }else{
      const angle=id==='rotor'?PI*u:0
      const length=id==='rotor'?edge-.42:0
      if(near){
        if(length)part(z-.13,mid,h,1,1,1,color,0,angle,false,0,'Bearing')
        else for(let x=1-edge;x<edge;x+=2)part(z,mid+x,h,1,1,1,ink,0,0,false,0,'Girder')
      }
      for(const s of [-1,1]){
        part(z,mid+s*(edge-.29),2.72,.47,5.46,1.08,ink,tile.grate)
        part(z-.57,mid+s*(edge-.29),h,.69,.69,.15,color,0,angle)
        if(length){
          const tip=s*(length-.22)
          if(near)part(z,mid+s*cos(angle)*1.13,h+s*sin(angle)*1.13,1,1,1,ink,0,angle,false,0,'Counter')
          part(z,mid+s*cos(angle)*length*.5,h+s*sin(angle)*length*.5,length,.68,.87,'#dfe5eb',tile.stripe,angle)
          part(z-.5,mid+cos(angle)*tip,h+sin(angle)*tip,.46,.74,.15,color,0,angle)
          part(z-.46,mid+s*cos(angle)*length*.5,h+s*sin(angle)*length*.5,length,.15,.11,color,0,angle)
          fx.spread(z-.67,mid+cos(angle)*tip,h+sin(angle)*tip,2.27,2.27,color,.83)
          if(near&&motion&&u>0&&u<1)for(let k=1;k<=4;k++){
            const arc=angle+.045*k
            fx.spread(z-.61,mid+cos(arc)*tip,h+sin(arc)*tip,1,1,color,.56-k*.1)
          }
        }else{
          part(z,mid,h+s*.88,edge*2,.27,1.49,'#c77336',tile.metal)
          const x=mid+s*(edge-.66)
          if(near&&motion)for(let k=0;k<6;k++){
            const a=(time+k*5)%30/30
            fx.sprite(4,z-.96,x-s*a*(1+k%3),h+.61-a*a*3,1.03,.31,-s*1.05,sin(a*PI))
          }
        }
      }
      if(!length)part(z,mid,h,edge*2,1.65,.6,'#83432c',tile.grate)
    }
    const lip=jump?1.01:id==='girder'?h-1.04:1.35
    if(id==='girder'&&near){
      for(let x=mid-edge+1;x<mid+edge;x+=2)fx.deck(z-2.8,x,z+1.7,x,3.07,3.07,blue,.56*pulse,.63)
    }
    if(id!=='wave')part(z-.63,mid,lip,edge*2,.15,.39,color)
    actionLights(g,mid,part,fx,near,lip,z-.88)
    return
  }
  for(const lane of g.closed){
    const x=mid+lane*4
    if(id==='collapse'){
      const at=Math.floor(z/8)*8+4,drop=1-u
      if(near)part(at,side*gap(at)+lane*4,-.49-drop*8,1,1,1,ink,0,drop*.62,false,0,'Slab')
      part(at,side*gap(at)+lane*4,-.22-drop*8,3.84,.43,7.99,'#94898a',tile.steelDeck,drop*.62)
      for(const s of [-1,1]){
        part(at,x+s*1.89,.09,.13,.16,8,red)
        if(near)for(let k=0;k<3;k++){
          part(at+2-k*1.83,x+s*(.82+.31*k),-.5-drop*(3+k),.93,.62,1.46,ink,tile.grate,s*drop*k)
        }
      }
      // Fractures follow the slab down. A glowing, broken lip remains
      // visible when the surface has fallen below the sight line.
      for(let k=0;k<5;k++){
        const dx=(k-2)*.71
        part(at-4,x+dx,.07,.87,.11,.21,red,0,0,false,k%2?.54:-.54)
        if(near&&drop<.65)part(at-1.5+k*.71,x+dx,.077-drop*8+dx*sin(drop*.62),1.26,.09,.13,gold,0,drop*.62,false,k%2?.25:-.9)
        if(near&&motion){
          const a=(time+7*k)%32/32
          fx.sprite(4,at-4+a,x+dx,.13+3.4*a*(1-a),.92,.29,1.4-2*a,sin(a*PI))
        }
      }
      fx.spread(at-4,x,.15,4.2,1.9,red,.67)
    }else if(id==='traffic'||id==='convoy'){
      const oncoming=id==='traffic'
      const at=z+clamp(dt,0,95)*(oncoming?.39:-.31)
      const pos=side*gap(at)+lane*4
      if(oncoming){
        const family=fleetIndex(g,lane)
        const roll=motion?.091*sin(phase*.39+lane):0
        const height=1.25+(motion?.081*cos(phase*.64+lane):0)
        part(at,pos,height,1,1,1,white,0,roll,false,PI,families[family])
        for(const s of [-1,1]){
          const lamp=pos+s*(family===1?1.365:1.12),y=height-.11+roll*s*1.11
          part(at-1.329,lamp,y,.321,.062,.025,white,0,roll)
          fx.spread(at-1.39,lamp,y,2.08,1.29,'#aae4ff',.72)
          fx.spread(at-1.4,lamp,y,3.52,.23,'#bedfff',.46)
          const wing=pos+s*1.66,wy=height-.08+roll*s*1.66
          const wz=family===2?.37:1.04
          part(at+wz,wing,wy,.13,.057,.25,red,0,roll)
          fx.spread(at+wz-.2,wing,wy,1.86,1.12,'#ff1309',pulse)
          if(near){
            const engine=pos+s*(family===3?1.09:family===2?.81:.93)
            fx.spread(at+2.18,engine,height+s*roll,1.55,1.36,'#ff641c',pulse)
            fx.beam(at+2.17,engine,height+s*roll,0,.03,1.23+.31*pulse,.36,'#ff8728',.8)
            fx.beam(at-1.54,lamp,y,-s*.12,.11,.86,.27,'#c6ebff',.39)
            fx.deck(at-11.4,lamp-s*.33,at-1.73,lamp,2.21,.84,'#adddff',.63,.69)
            fx.deck(at-8.1,lamp-s*.17,at-2.21,lamp,.62,.48,white,.77)
          }
        }
      }else{
        // Articulated freight unit, forward cab and two cargo modules.
        for(let i=0;i<3;i++){
          const a=at+i*3.86
          const x=side*gap(a)+lane*4
          if(near){
            part(a,x,1.79,1,1,1,white,0,0,false,0,freight[i])
            if(i===1)part(a,x,1.79,1,1,1,white,0,0,false,0,loads[sector])
          }else part(a,x,1.79,3.67,i===2?2.12:2.91,3.64,'#d78136',tile.grate)
        }
        for(const s of [-1,1]){
          const x=pos+s*1.42
          part(at-1.91,x,1.48,.24,1.45,.18,red)
          part(at-1.92,pos+s*.86,.64,1.22,.28,.14,white,tile.stripe)
          part(at-1.35,x,3.37,.39,.27,.39,gold)
          fx.spread(at-2.07,x,1.49,1.45,3.07,red,.65)
          fx.spread(at-1.76,x,3.46,2.44,1.44,'#ff9b0a',motion?.55+.44*s*sin(phase*1.9):.7)
          if(near)fx.deck(at-5.64,x,at-1.86,x,1.43,.93,red,.49)
        }
      }
    }else{
      const drone=id==='drone'
      const dx=drone?u*(lane>0?1:-1)*3.65:0
      const y=(drone?1.72+u*2.38:1.95+u*1.87)+.11*sin(phase)
      if(drone)scanner(part,fx,z,x+dx,y,x,pulse,near)
      else if(near)fx.deck(z-3.1,x,z+2,x,3.6,3.6,red,.25)
      if(near)airUnit(part,drone,z,x+dx,y,phase)
      else part(z,x+dx,y,3.58,drone?1.54:2.61,2.61,white,tile.grate)
      for(const s of [-1,1]){
        part(z,x+dx+s*1.56,y-.93,drone?.22:.41,drone?.096:.19,drone?1.47:2.75,red)
        fx.spread(z-1.46,x+dx+s*1.56,y-.93,1.61,1.41,red,.67)
        if(!drone){
          part(z-1.37,x+s*1.51,y+.99,.56,.47,.13,white,tile.stripe)
          fx.spread(z-1.53,x+s*1.51,y+1.04,1.48,1.37,red,pulse)
          if(near)fx.beam(z,x+s*1.44,y-1.28,0,.11,.58,.32,blue,.58)
        }
      }
    }
  }
}
