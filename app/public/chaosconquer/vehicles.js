import * as T from '../triggerfriends/three.module.min.js'
import {wrench} from './models.js'

const iron=0x465269,black=0x151b27,rubber=0x252731,glass=0x173b4a,bronze=0xba6441,
 silver=0xaaa99c,bone=0xf5ebca,gold=0xffac20,rust=0xa84324,lit=0xffef99
const can=new T.CylinderGeometry(.5,.5,1,8)
const sides=[-1,1]
const across=Math.PI/2

// Chassis local origin sits 1.22 m above the tyres. +X is the nose.
function roadWheels(b){
 for(const d of sides){
  b(0,0,d*1.23,1.36,.62,1.36,rubber,0,0,across,can)
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4
   b(Math.cos(a)*.67,Math.sin(a)*.67,d*1.23,.13,.32,.67,black,a)
  }
  b(0,0,d*1.57,.91,.11,.91,iron,0,0,across,can)
  b(0,0,d*1.66,.47,.12,.47,bronze,0,0,across,can)
  b(.23,0,d*1.74,.39,.11,.05,bone)
 }
}
function buggy(b,c){
 b(0,-.55,0,3.54,.35,1.53,black)
 b(0,-.27,0,3.39,.38,1.85,c)
 b(1.25,.04,0,1.31,.47,1.74,c,-.19)
 b(1.8,-.11,0,.19,.53,1.63,iron)
 for(let j=-2;j<=2;j++)b(1.91,-.1,j*.21,.09,.38,.112,black)
 b(1.94,-.44,0,.25,.19,2.52,silver)
 // Driver in the exposed cage, with a folded windscreen on the hood.
 b(-.61,.17,0,.24,.89,1.35,0x644533,.15)
 b(.01,.17,0,.58,.61,.8,iron)
 b(.08,.58,0,.62,.48,.62,c,0,0,0,can)
 b(.32,.54,0,.24,.21,.56,glass)
 b(.51,.21,0,.11,.48,.56,black,-.31)
 b(.79,.43,0,.12,.37,1.76,glass,.56)
 b(-.04,1.05,0,1.31,.14,2,c)
 for(const d of sides){
  b(1.96,.1,d*.87,.17,.35,.37,lit)
  b(1.28,.32,d*.24,.9,.045,.18,bone,-.19)
  b(1.28,.18,d*1.13,1.49,.12,.72,iron,-.16)
  b(-1.22,.19,d*1.17,1.46,.13,.79,c,.13)
  b(.69,.49,d*.87,.16,1.25,.16,black,.47)
  b(-.76,.49,d*.87,.16,1.3,.16,black,-.32)
  b(-.11,.16,d*.94,1.62,.17,.15,c,.19)
  b(-1.21,.53,d*.83,1.45,.14,.15,iron,.74)
  b(-1.36,.39,d*.93,.24,1.23,.24,bronze,.15,0,0,can)
  b(-1.46,1.03,d*.93,.26,.18,.26,black,.15,0,0,can)
 }
 b(-1.59,.48,0,1.47,.5,1.47,black,across,0,0,can)
 b(-1.88,.48,0,.78,.13,.78,iron,across,0,0,can)
 b(-1.97,.48,0,.36,.15,.36,bronze,across,0,0,can)
}
function machineGun(b,c){
 b(0,0,0,1.16,.22,.93,iron,0,0,0,can)
 b(0,.27,0,.46,.54,.42,black)
 b(-.08,.55,0,1.27,.41,.42,iron)
 b(-.42,.51,.44,.69,.66,.48,0x86804d)
 for(let j=0;j<5;j++)b(-.68+j*.14,.91,.38,.075,.09,.48,gold)
 for(const d of sides){
  b(.43,.58,d*.49,.14,.88,.61,c,.16,d*.46)
  b(.36,.97,d*.49,.16,.12,.67,black,.16,d*.46)
  b(-.74,.5,d*.19,.14,.43,.09,black,-.32)
 }
 b(.04,.85,0,.19,.22,.14,bone)
}
function mgBarrel(b){
 b(.97,0,0,2.07,.17,.17,black)
 b(.49,0,0,1,.28,.28,iron)
 for(let j=0;j<4;j++)b(.16+j*.21,0,0,.09,.31,.31,black)
 b(1.97,0,0,.36,.26,.26,iron)
 b(2.16,0,0,.05,.16,.16,black)
 b(1.58,.17,0,.096,.27,.12,black)
}

function service(b,c){
 // High forward cab, yellow breakdown lights and an open hydraulic work bed.
 b(-.11,-.52,0,3.97,.47,2.06,black)
 b(-.11,-.19,0,3.92,.38,2.17,c)
 b(1.05,.51,0,1.58,1.46,2.05,c)
 b(1.08,.81,0,1.65,.69,2.11,glass)
 b(1.91,.73,0,.09,.75,.1,iron)
 b(1.04,1.24,0,1.88,.21,2.28,iron)
 b(1.04,1.38,0,1.57,.089,2.15,black)
 // Rotate the service sign so it reads across the cab from either side.
 wrench((x,y,z,w,h,d,color,rz,ry=0)=>b(1.04-z,y,x,w,h,d,color,rz,ry-across),0,1.46,0,.73)
 b(1.93,-.02,0,.14,.58,1.53,black)
 for(let j=0;j<4;j++)b(2,-.26+j*.14,0,.08,.063,1.4,silver)
 b(2.05,-.36,0,.31,.25,2.85,iron)
 b(-.97,.13,0,2.04,.28,2.05,iron)
 for(const d of sides){
  b(1.83,.78,d*.99,.16,.9,.16,c)
  b(2.01,.36,d*.87,.37,.45,.53,rubber)
  b(2.21,.4,d*.87,.13,.3,.43,lit)
  b(.38,1.5,d*.86,.31,.38,.34,gold,0,0,0,can)
  b(0,.1,d*1.25,4.12,.22,.67,iron)
  b(-.99,.53,d*1.09,2.14,.77,.44,c)
  b(-.99,.95,d*1.09,2.21,.12,.51,silver)
  b(-.99,.57,d*1.33,1.89,.52,.06,iron)
  for(let j=0;j<4;j++)b(-1.74+j*.48,.6,d*1.38,.21,.48,.07,gold,-.43)
  b(-2.01,.2,d*.83,.14,.37,.3,rust)
  b(-.07,.42,d*.64,.38,.93,.38,bronze,0,0,0,can)
  b(-.07,.97,d*.64,.18,.21,.18,silver)
 }
}
function winch(b,c){
 b(0,0,0,1.34,.32,1.34,iron,0,0,0,can)
 for(const d of sides){
  b(0,.49,d*.36,.76,.98,.18,c)
  b(0,.77,d*.53,.48,.22,.48,iron,0,0,across,can)
  b(-.37,.38,d*.28,.51,.56,.58,black,0,0,across,can)
 }
}
function boom(b){
 b(.83,0,0,2.39,.38,.49,gold)
 b(2.02,0,0,1.19,.25,.32,silver)
 b(2.6,-.02,0,.46,.52,.54,black)
 b(.81,-.29,0,1.56,.14,.18,iron,.17)
 for(let j=0;j<4;j++)b(1.06+j*.24,0,0,.115,.39,.51,black,-.34)
 for(const d of sides)b(2.88,-.11,d*.21,.67,.16,.14,bone,-.48,d*.39)
 b(2.84,-.09,0,.31,.16,.18,0x65ffc5)
}

function armor(b,c){
 b(0,-.52,0,4.32,.81,2.4,black)
 b(0,.01,0,4.72,.81,2.71,iron)
 b(-.15,.42,0,3.98,.49,2.61,c)
 b(1.95,.3,0,1.14,.42,2.71,c,-.39)
 b(2.33,-.18,0,.39,.39,2.52,iron,-.29)
 for(const d of sides){
  // Laminated track guards, sloping glacis and individually spaced skirt plates.
  b(0,-.55,d*1.52,4.39,1.17,.83,black)
  for(const end of sides)b(end*2.18,-.56,d*1.52,1.13,.91,1.13,black,0,0,across,can)
  b(0,.21,d*1.52,4.66,.25,1.06,iron)
  for(let i=-2;i<=2;i++){
   b(i*.91,.39,d*1.55,.84,.19,.91,i===-2?iron:c)
   b(i*.91,-.01,d*1.99,.86,.54,.12,i===-2?bronze:iron)
   b(i*.91,.02,d*2.065,.47,.12,.06,silver)
   b(i*.91-.25,.51,d*1.83,.12,.06,.12,iron)
  }
  b(d*.91,.51,d*1.53,.61,.06,.51,bronze,0,.12*d)
  b(d*.91,.55,d*1.51,.49,.04,.14,silver,0,-.2*d)
  b(2.42,.34,d*.87,.55,.44,.56,black)
  b(2.72,.38,d*.87,.12,.27,.39,lit)
  b(-2.27,.39,d*.86,.31,.76,.32,bronze,0,0,0,can)
  b(-2.27,.84,d*.86,.37,.22,.37,black,0,0,0,can)
  b(-2.36,-.23,d*.68,.15,.23,.32,rust)
  for(let j=0;j<4;j++)b(-2.03+j*.18,.7,d*.54,.12,.09,.75,black)
  b(1.93,.55,d*.54,.9,.09,.21,bone,-.39)
 }
}
function rollers(b){
 for(const d of sides){
  b(0,0,d*1.93,1.03,.15,1.03,rubber,0,0,across,can)
  b(0,0,d*2.02,.76,.12,.76,iron,0,0,across,can)
  b(0,0,d*2.1,.42,.09,.42,bronze,0,0,across,can)
  b(.13,0,d*2.16,.33,.09,.052,silver)
 }
}
function tankTurret(b,c){
 b(0,0,0,2.66,.31,2.44,black,0,0,0,can)
 b(0,.47,0,2.93,1,2.54,c,0,0,0,can)
 b(-.29,.91,0,1.88,.18,1.86,iron)
 b(-.31,1.07,-.12,1.14,.27,1.14,black,0,0,0,can)
 b(-.31,1.24,-.12,.96,.16,.96,c,0,0,0,can)
 b(-.27,1.34,-.12,.61,.09,.11,bone)
 b(.51,1.08,-.43,.31,.35,.47,black)
 b(.68,1.13,-.43,.1,.11,.34,glass)
 b(-1.38,.54,0,.56,.67,1.92,rust)
 b(-1.34,.9,0,.54,.09,1.99,iron)
 b(-1.14,1.71,-.79,.059,2.03,.054,black,.19)
 b(1.09,.53,0,.86,.82,1.23,iron,-.12)
 for(const d of sides){
  b(.44,.55,d*1.02,1.23,.68,.26,iron,0,d*.39)
  for(let i=0;i<3;i++)b(-.71+i*.29,.69,d*1.16,.23,.64,.24,black,-.32,0,-d*.61,can)
 }
}
function cannon(b){
 b(1.44,0,0,.42,3.32,.42,iron,across,0,0,can)
 b(.44,0,0,.68,1.09,.68,black,across,0,0,can)
 b(1.02,0,0,.54,.6,.54,silver,across,0,0,can)
 b(2.48,0,0,.49,.25,.49,bone,across,0,0,can)
 b(3.08,0,0,.85,.67,.71,iron)
 b(3.52,0,0,.08,.42,.46,black)
 for(const d of sides)for(const x of [2.91,3.21])b(x,0,d*.36,.16,.44,.04,black,.22)
}

export function vehicle(k,c,shape){
 const [body,axle,turret,barrel]=k===4?[armor,rollers,tankTurret,cannon]:
  k===3?[service,roadWheels,winch,boom]:[buggy,roadWheels,machineGun,mgBarrel]
 const parts={body:shape(b=>body(b,c)),axle:shape(axle),turret:shape(b=>turret(b,c)),barrel:shape(barrel)}
 if(k===4)parts.link=shape(b=>{
  for(const d of sides)b(0,0,d*1.52,.38,.16,1.05,0x353942)
 })
 return parts
}
