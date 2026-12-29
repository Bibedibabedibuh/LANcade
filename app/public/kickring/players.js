import {clamp,colors,cos,sin} from './game.js'
import {headFor,drawHead} from './heads.js'

const ink='#08122b',white='#fffcf5',shade='#0b20555c'
const numbers=[10,9,11,14,12,8,7,6,5,4,3,2]
const paths=new Map()
// Keep outlines in joint-local coordinates. Only the joint angles change per frame.
function cel(c,d,fill,stroke=ink,width=1.6){
 let path=paths.get(d)
 if(!path){path=new Path2D(d);paths.set(d,path)}
 c.fillStyle=fill;c.fill(path)
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
}
function boot(c,col){
 cel(c,'M-4 -5 L3 -5 Q6 -2 12 0 Q15 1 14 4 L11 5 H-5 Z',ink)
 cel(c,'M-3 -3 L2 -4 9 1 2 0 -3 2 Z',col,null)
 cel(c,'M-4 2 Q4 4 14 1 L13 4 H-4 Z M1 -3 L6 -2 3 0Z',white,null)
 cel(c,'M-4 5H-1V7H-4Z M7 5H10V7H7Z',ink,null)
}
function leg(c,pose,skin,kit,shorts,trim){
 const {side,thigh,shin,toe,reach}=pose
 c.save();c.translate(side*5,0);c.rotate(-thigh)
 cel(c,'M-5 4 Q-6 10 -4 20 Q0 25 4 20 L6 5Z',skin)
 cel(c,'M-5 6 L5 7 3 13 -2 14 -3 20Z','#83332069',null)
 cel(c,'M-6 -3 L5 -4 8 9 0 12 -7 11Z',shorts)
 cel(c,'M-6 0 L6 0 0 4 4 9 -6 11 Z',shade,null)
 cel(c,'M-6 6 L7 6 7 8 -6 9Z',trim,null)
 c.translate(0,19);c.rotate(thigh-shin)
 c.scale(1,reach)
 cel(c,'M-4 -1 Q-6 6 -4 11 L-3 19 H3 L4 9 4 0 Q0 -3 -4 -1Z',kit)
 cel(c,'M-4 2 H4 V5 H-4Z M-4 6 H4 V7 H-4Z',trim,null)
 cel(c,'M-4 0 L-1 0 -2 6 0 17 -3 18Z',shade,null)
 cel(c,'M1 7 H4 L2 16Z','#d4f4ff99',null)
 c.translate(0,18);c.rotate(shin+toe)
 boot(c,kit)
 c.restore()
}
function hand(c,keeper,skin,col){
 if(!keeper){
  cel(c,'M-3 -2 L1 -3 5 0 4 4 1 6 -3 5 -4 2 Z',skin,ink,1.3)
  cel(c,'M-3 1 L1 4 4 3 1 6 -3 5Z','#98391c77',null)
  return
 }
 cel(c,'M-5 -3 L5 -3 6 1 9 3 Q10 6 6 7 L5 12 Q4 14 2 13 L0 15 -3 14 -6 11 -7 5Z',white,ink,1.8)
 cel(c,'M-6 0 L0 2 -2 10 5 12 1 14 -5 11Z','#879ecd',null)
 cel(c,'M-5 -3 H5 V1 H-5Z',col,ink,1)
 cel(c,'M-3 13 L-2 7 -2 13Z M1 14 L2 8 2 14Z',ink,null)
}
function arm(c,j,upper,lower,keeper,skin,col,kit,trim){
 c.save();c.translate(j*10,-22);c.rotate(-upper)
 cel(c,'M-4 0 H4 L3.7 14 Q0 19 -3.7 14Z',keeper?kit:skin)
 cel(c,'M-5 -2 Q-1 -7 5 -2 L6 9 Q0 12 -6 9Z',kit)
 cel(c,'M-5 -1L0 -3 -3 5 4 8 -6 9Z',shade,null)
 cel(c,'M-3 -2 Q0 -5 4 -2 L5 4 2 0Z','#e2faffc4',null)
 cel(c,'M-5 6 Q0 8 6 6 V9 Q0 11 -5 9Z',trim,null)
 if(j===-1&&!keeper)cel(c,'M-6 3H6V6H-6Z','#ffde32','#733e0b',.6)
 c.translate(0,14);c.rotate(upper-lower)
 cel(c,'M-3.7 -1 Q-5 4 -2.7 13 H3 Q5 5 3.7 0Z',keeper?kit:skin)
 cel(c,'M-4 0 L0 6 3 11 -3 11Z',shade,null)
 cel(c,'M-3 9H3V13H-3Z',keeper?col:white,null)
 c.translate(0,14)
 if(j<0)c.scale(-1,1)
 hand(c,keeper,skin,col)
 c.restore()
}
function jersey(c,k,keeper,kit,trim,col,mirrored){
 cel(c,'M-11 -26 Q0 -31 10 -26 L13 -18 9 -10 12 0 3 3 -12 1 -10 -9 -14 -19Z',kit,ink,2)
 cel(c,'M-12 -21 L-4 -14 -6 -9 5 -6 -5 -5 8 -1 -11 0 -9 -7Z',shade,null)
 cel(c,'M-12 -23 L-5 -27 1 -22 6 -27 11 -24 7 -22 1 -18 -6 -23 -12 -20Z',trim,null)
 cel(c,'M-6 -27 L0 -22 6 -27 4 -23 0 -20 -6 -25Z',ink,null)
 cel(c,'M7 -21 L10 -20 7 -16 3 -19Z M-9 -3 L-2 -1 -9 -1Z M9 -12 L10 -3 4 -2 8 -5 5 -6Z','#e1faffaa',null)
 if(keeper)cel(c,'M-10 -18 L10 -18 9 -14 -10 -14Z',col,null)
 c.save()
 if(mirrored)c.scale(-1,1)
 c.fillStyle=trim;c.textAlign='center';c.textBaseline='middle'
 c.font='900 12px Impact, Arial Narrow, sans-serif'
 c.fillText(keeper?'1':String(numbers[k]),1,-10,13)
 c.restore()
}

// A single gait drives feet, hips, counter-swing and the shooting follow-through.
export function athlete(c,p,k,keeper,charging,portrait,clock,dive,angle,protectHead){
 const [,,dx,dy,stun,dash,sp,kick]=p
 const head=headFor(portrait),col=colors[k],kit=keeper?'#102956':col
 const trim=keeper?white:[2,4,7,8].includes(k)?ink:white
 const stride=stun||dash||kick||charging||dive?0:clamp((sp-18)/(keeper?110:170),0,1)
 const phase=clock*.018+k*1.7,step=sin(phase)*stride
 const force=kick?sin(Math.min(.62,kick/16)*Math.PI):0
 const strike=keeper?0:force,save=keeper?force:0
 const lean=stun?.16:dash?-.93:keeper?.14+save*.48:charging?-.27:
   .08+stride*.32-strike*.58+sin(clock*.004+k)*.025
 const legs=[]
 let hip=0
 for(const side of [-1,1]){
  const swing=side*step,lift=Math.max(0,cos(phase)*side)*stride
  let thigh=side*.29*(1-stride)+.12+swing*.91+lift*.62
  let shin=thigh-.28-lift*1.47,toe=lift*.8
  if(keeper){thigh=side*.51+.33+swing*.3;shin=side*.41-.30-lift*.56-dive*.64}
  if(charging&&side<0){thigh=-.86;shin=-1.87;toe=.94}
  if(strike&&side>0){thigh+=strike*1.56;shin+=strike*1.76;toe=-strike*.88}
  if(dash){thigh=side>0?1.27:1.92;shin=side>0?1.31:.68;toe=-.95}
  const reach=1-lift*.13
  hip=Math.max(hip,19*cos(thigh)+18*cos(shin)*reach)
  legs.push({side,thigh,shin,toe,reach})
 }
 c.save()
 if(dx<0)c.scale(-1,1)
 if(stun){
  c.translate(0,-11-14*Math.abs(sin(stun/50*Math.PI)))
  c.rotate(stun>20?stun*.27:-1.45);c.translate(0,45)
 }
 c.translate(-12*dive,-(dash?12:hip+4)+15*dive)
 if(dive)c.rotate(dive*angle)
 for(const pose of legs)leg(c,pose,head.skin,kit,keeper?col:white,keeper?white:col)
 cel(c,'M-10 -4 H10 L10 3 0 6 -10 3Z',keeper?col:white)
 c.rotate(lean)
 function swing(j){
  let upper=j*.48-step*j*1.02,lower=upper+.55+stride*.66
  if(keeper){
   upper=j*(.83+save*1.1+1.6*dive)
   lower=j*(2.15+save*.1+.82*dive)
  }
  else if(dash||charging||strike){upper=j*1.34;lower=j*(1.72+strike*.27)}
  arm(c,j,upper,lower,keeper,head.skin,col,kit,trim)
 }
 swing(1)
 jersey(c,k,keeper,kit,trim,col,dx<0)
 cel(c,'M-4 -34 L5 -34 4 -27 0 -23 -4 -27Z',head.skin)
 swing(-1)
 c.translate(1,-30);c.rotate(-lean*.58+dy*.012-dive*angle*.32)
 if(protectHead)protectHead(c.getTransform())
 drawHead(c,head,keeper?24:27)
 c.restore()
}
