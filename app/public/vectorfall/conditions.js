import {families} from './fleet.js'
import {BLOCK,clamp,smooth} from './rules.js'
import {inside} from './scenery.js'

// Environmental cues have no collision volume. Even during a shutdown
// only the marked gates in rules.js can inflict damage.
export const weatherNames={
  snow:'Schneefall|Snowfall',aurora:'Polarlicht|Aurora',frost:'Eisnebel|Freezing fog',
  tide:'Flutstrom|Tidal surge',deep:'Tiefsee|Deep water',sonar:'Sonar|Sonar',
  dust:'Sandflug|Blowing sand',sun:'Sonnensturm|Solar storm',mirage:'Hitzeflimmern|Heat haze',
  orbit:'Orbitalflug|Orbital flight',eclipse:'Erdschatten|Eclipse',relay:'Signalfeuer|Relay beacons',
  spray:'Gischt|Spray',monsoon:'Monsun|Monsoon',flood:'Hochwasser|High water',
  rain:'Starkregen|Downpour',dusk:'Dämmerung|Dusk',night:'Nachtverkehr|Night traffic',
  blackout:'Notstrom|Emergency lighting',steam:'Heißdampf|Hot steam',fire:'Hochöfen|Blast furnaces',
  sparks:'Funkenregen|Sparks',shutdown:'Notabschaltung|Shutdown',field:'EM-Feld|EM field',
  plasma:'Plasmaentladung|Plasma discharge',evac:'Evakuierung|Evacuation',overload:'Reaktoralarm|Reactor alarm'
}
const cycles=[['rain','dusk','night','blackout'],['steam','sparks','fire','shutdown'],['field','plasma','evac','overload'],
  ['snow','aurora','frost','blackout'],['tide','sonar','deep','shutdown'],['dust','mirage','sun','blackout'],
  ['orbit','relay','eclipse','overload'],['spray','rain','monsoon','flood']]
const {sin,PI}=Math
export function condition(b,time,events,motion=true){
  if(!events||time<3600)return
  const local=time-b.base,disaster=time>=14400,critical=time>=21600
  const slot=b.i%4
  const kind=cycles[b.sector][slot===3&&!disaster?0:slot]
  const blend=smooth(clamp(Math.min(local,BLOCK-local)/85,0,1))
  const power=blend*(critical?1:disaster?.9:.73)
  const pulse=motion?.65+.35*sin(time*.089):.71
  const rain=kind==='rain'||kind==='monsoon'||kind==='flood'||b.sector===0&&disaster
  const alarm=kind==='overload'||kind==='shutdown'||kind==='blackout'||critical
  const dim=kind==='eclipse'||kind==='deep'?.55:kind==='blackout'?.82:kind==='night'?.69:kind==='shutdown'?.66:kind==='dusk'?.38:.16
  // Keep dusk and night across block seams until the city is left.
  const day=b.sector===0?smooth(clamp((slot+local/BLOCK-.85)/1.7,0,1))*smooth(clamp((BLOCK*4-slot*BLOCK-local)/90,0,1)):0
  const light=1-Math.max(power*dim,day*.58),red=power*(alarm?pulse*.37:kind==='dusk'?.33:0)
  return {kind,power,alarm,rain,critical,disaster,pulse,
    r:light+red,g:light,b:light+power*(b.sector===0&&kind!=='dusk'?.17:0)}
}
export function incidents(c,path,part,fx,d,t,compact,motion){
  if(!c||!c.power)return
  const {kind,power,alarm,disaster,pulse,rain}=c,scenario=path.band(d).sector
  const clock=motion?t:0,reach=compact?75:124
  for(let j=Math.ceil(d/16);j*16<d+reach;j++){
    const z=j*16,edge=path.width(z)+path.gap(z)
    const s=j%2?1:-1,x=s*(edge+1.85)
    const fade=power*clamp(Math.min((z-d)/12,(reach-z+d)/24),0,1)
    if(alarm){
      for(const side of [-1,1]){
        part(z,side*(edge+.86),1.46,.65,.26,.81,'#ff432d')
        fx.spread(z,side*(edge+.86),1.48,5,3,'#ff3121',fade*pulse)
      }
    }
    if(inside(z))continue
    if(scenario>=3){
      const phase=((clock+j*13)%140)/140
      const tone=[0,0,0,0x81efff,0x3cdeff,0xff9944,0x998fff,0xc0f4e3][scenario]
      if(kind==='sonar'||kind==='relay'||kind==='orbit'||kind==='aurora'||kind==='overload'){
        fx.spread(z,x,5.2,4,2,tone,.71*fade*pulse)
        fx.beam(z,x,10,-s*1.35,1,1,1.36,tone,.26*fade*pulse)
      }else if(scenario!==6){
        fx.mist(z,x+s*phase*2,1+phase*2,9,3.4,.15*s,tone,.22*fade*sin(PI*phase))
        if(motion&&(rain||kind==='snow'))for(let i=0;i<(compact?3:7);i++){
          const a=(phase*3+i*.14)%1
          fx.mist(z+i,x+s*(i%4-1),10-a*10,rain?.06:.21,rain?1.64:.21,-.19,tone,.52*fade*sin(PI*a))
        }
      }
      continue
    }
    if(scenario===0){
      if(rain){
        fx.mist(z,x,1.08,6.6,2.1,.07,0xc0eaff,.21*fade)
        if(motion)for(let k=0;k<(compact?5:15);k++){
          const a=((clock*1.6+j*13+31*k)%57)/57
          fx.mist(z+k%8,x+s*(k%5-1),12-12*a,.061,2.1,-.22,0xc7f6ff,.51*fade*sin(PI*a))
        }
      }
    }else if(scenario===1){
      if(kind==='steam'||kind==='shutdown'||disaster){
        for(let k=0;k<3;k++){
          const a=((clock+j*13+40*k)%120)/120
          fx.mist(z,x+s*a,1+6*a,2.3+4*a,4+a,.28*s,0xffd0a8,.41*fade*sin(PI*a))
        }
      }
      if(kind==='fire'||disaster&&j%3===0){
        const h=motion?2.4+3.1*Math.max(0,sin(clock*.081+j)):3
        fx.beam(z,x,1+h,s*.61,1,2.29,.34,0xff7c18,fade)
        fx.spread(z,x,1.7,6,6,0xff4b11,.81*fade)
        fx.sprite(0,z,x,1+h*.5,2.48,h,.1*s,fade)
      }
      if(kind==='sparks'||disaster){
        part(z,x,3.8+(motion?.16*sin(t*.71+j):0),1.31,5.6,2,'#95442e',0,0,false,0,'Pylon')
        for(let k=0;k<(compact?3:8);k++){
          const a=((clock+j*13+17*k)%60)/60
          fx.sprite(4,z+k%4,x+s*(k%3)*a,7-6*a*a,1.37,.23,-1.37,fade)
        }
      }
    }else{
      if(kind==='field'||kind==='overload'||disaster){
        for(let k=0;k<4;k++){
          fx.mist(z,x+s*.5*sin(clock*.07+k),1.9+k*1.4,1.48,3.1,.12*s,0x735aff,.48*fade*pulse)
        }
      }
      if(kind==='plasma'||disaster){
        for(let k=0;k<6;k++)fx.sprite(5,z,x+s*k*.44,2+k*.96,1.88,.61,k%2?.62:1.55,fade*pulse)
        fx.spread(z,x,3.4,5,7,0x8bcfff,fade*pulse)
      }
    }
  }
  // Civilian air lanes and evacuation traffic stay outside both guardrails.
  if(scenario<3&&(kind==='evac'||kind==='night'||disaster&&kind==='overload')){
    for(let i=0;i<3;i++){
      const z=d+14+(clock*.71+i*38)%114,s=i===1?-1:1
      if(inside(z))continue
      const x=s*(path.width(z)+path.gap(z)+5+i)
      part(z,x,4+i,.83,.89,.93,'#9ccbe0',0,0,false,0,families[i])
      fx.spread(z-2,x,4+i,3.88,1.35,0x39ddff,.8*power)
    }
  }
}
