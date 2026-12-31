import {FALL_TICKS,mix,fall,action,padPhase} from './rules.js'
const {sin,cos,PI}=Math
// Blast sprites use the same dynamic buffer as the engine glow.
// All lifetimes are measured on the server clock, even during a boost.
export function pilotEffects(put){
  return (p,t,d,x,y,compact,motion,lights,compression,contact)=>{
    if(t<0)return
    const glow=lights.spread,dead=p.exit!=null
    const hole=fall(dead?p.cause:p.impact)
    const age=t-(dead?p.exit+(hole?FALL_TICKS:0):p.flash-20)
    if(dead&&age<0)return
    const impact=age>=0&&age<(dead?53:28)
    if(impact&&!contact){
      const u=age/(dead?53:28),f=1-u,burst=1-f*f*f
      const center=hole?y-burst*2:y
      const tone=dead?'#ff791c':p.immune>t?'#5adfff':'#ffb548'
      const radius=dead?3+burst*7:3+burst*2
      glow(d-.32,x,center,radius,radius*.8,tone,(motion?.97:.4)*f)
      glow(d-.7,x,center,radius*1.6,.47,tone,.83*f)
      lights.flash(d,x,center,tone,(dead?4:1.55)*f*f)
      if(!motion)return
      const sprite=lights.sprite,cold=!dead&&p.immune>t
      sprite(cold?7:6,d,x,hole?center:.19,.95+burst*11,.95+burst*11,0,1-u*1.6)
      // Draw the smoke behind the incandescent core, then shards and sparks.
      if(dead){
        for(let i=0;i<(compact?4:9);i++){
          const a=i*2.4,r=(.53+i%4*.56)*burst,size=(2.7+i%3*.63)*(.42+burst)
          sprite(2,d+.4+r*sin(a),x+cos(a)*r,center+u*(2+i%4),size,size,a+u,.73*sin(PI*u))
        }
        for(let i=0;i<(compact?5:12);i++){
          const a=i*2.4,r=(.5+i%4*.57)*burst,size=(1.68+i%3*.51)*(.43+burst)
          sprite(i%2,d+r*sin(a),x+r*cos(a),center+u*(2+i%5)-2*u*u,
            size,size*(1+u*.44),a+u*1.5,1.34*f*f)
        }
        glow(d-.89,x,center+.44,4.6,3.8,'#ffab31',.86*f*f)
      }
      if(!hole)for(let i=0;i<(compact?5:12);i++){
        const h=mix(p.flash|0,i),s=i%2?1:-1
        const base=action(p.impact)==='C'?2.45:action(p.impact)==='J'?.6:1.35
        const size=(.32+h%9*.083)*(.6+.4*f),altitude=base+u*(2+h%7)-10*u*u
        if(altitude>0)sprite(3,d+.95+burst*(h%8-2),x+s*(.41+burst*(1.9+h%7)),
          altitude,size,size,s*(.4+u*(4+h%9)),f)
      }
      for(let i=0;i<(dead?(compact?27:69):(compact?13:31));i++){
        const h=mix(727+p.slot,i),a=i*2.39996,r=burst*(1.6+h%11*.43)
        const dx=cos(a)*r,dy=sin(a)*r*.75+u*2.4-3.7*u*u
        const z=d+((h%15)-6)*burst*.48-.44,size=(.27+h%8*.16)*f
        if(center+dy>0||hole)sprite(cold?5:4,z,x+dx,center+dy,size,.14+.14*f,Math.atan2(dy,dx),f)
      }
    }
    if(dead)return
    // Persistent exhaust sputter while the hull is exposed.
    if(p.scar){
      const {zone,side:s,at}=p.scar
      const repair=p.repairAt>=at?Math.max(0,Math.min(1,(t-p.repairAt)/20)):0
      const dx=x+s*(zone==='wing'?1.19:zone==='visor'?.15:.46)
      const z=zone==='nose'?d+2.32:zone==='visor'?d+.48:d-1.42
      const h=zone==='keel'?y-.35:zone==='visor'?y+.49:y+.09
      if(repair){
        glow(z,dx,h,2.25,1.66,0x71ebff,.75*sin(PI*repair))
        if(motion)lights.sprite(7,d,x,y-.27,2+repair*2,4.6,0,sin(PI*repair))
      }else{
        const pulse=motion?.45+.32*sin(t*.58):.33
        glow(z,dx,h,.77,.48,0xff682a,pulse)
        if(motion){
          for(let i=0;i<(compact?2:4);i++){
            const v=(t+i*6)%22/22
            lights.mist(z-v*3.1,dx,h+v*.5,.34+v*.61,.46+v*.81,v*3,0x868594,.32*(1-v))
            if(zone==='keel'||zone==='wing')lights.spark(d-1.6-v*2,dx+s*v*.29,.12,.04,.62,s*.44,0xffbc47,.81*(1-v))
          }
          if(zone==='tail'||zone==='engine'){
            const flex=.11*sin(t*.62)
            put(d-1.88,dx,h-.16,.045,.53,.054,0x263346,0,s*.36+flex)
            glow(d-1.93,dx+.1*s,h-.41,.27,.25,0xff5512,pulse)
          }
        }
      }
    }
    if(p.hits&&!p.shield){
      const s=p.scar?.side||(p.slot%2?1:-1)
      glow(d-1.6,x+s*.84,y,.87,.7,'#ff401d',motion?.54+.22*sin(t*.43):.4)
      if(motion)for(let i=0;i<5;i++){
        const u=(t+i*3)%15/15
        lights.sprite(4,d-1.45-u*2.7,x+s*(.84+.4*sin(i)*u),y+u*sin(i*3.7)*.53,.34,.11,-1.12*s,1-u)
      }
    }
    const pad=padPhase(p,t)
    if(pad<1){
      const tone=p.pad>0?'#29ff75':'#ff3435'
      for(const s of [-1,1]){
        glow(d-1.7,x+s*1.2,y,2,1.4,tone,.7*sin(pad*PI))
        if(motion&&p.pad>0)put(d-1.92,x+s*1.38,y-.1,.06,.065,(1-pad)*2.8,tone)
      }
    }
    if(compression>.01)for(const s of [-1,1]){
      const u=compression
      glow(d-1.3,x+s*1.03,.22,2.6,.43,'#26cdff',u*.68)
      put(d-1.4,x+s*(1.55-.42*u),.91-.69*u,.09,.078,2.3*u,'#31f4ff')
      if(motion&&u<.99)for(let i=0;i<4;i++)
        put(d-1.65+i*.72,x+s*(1.76-.4*u),1.3*(1-u)+.16,.33,.09,.12,'#dcffff',0,s*.49)
    }
  }
}
