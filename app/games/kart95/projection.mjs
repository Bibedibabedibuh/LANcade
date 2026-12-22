// Sprite coordinates for GP contacts. At $80:ACB6 the ground cameras
// both use Lfe = Les = 256 and pitch $3400. That leaves only a heading
// and two relative quarter-pixel coordinates for DSP-1 command $06.
// The Q15 direction comes from the same interpolation as kart velocity.
import {turnUnit,vector} from '../../public/kart95/physics.js'

const axis=angle=>{
  const v={heading:(angle-16384)*turnUnit}
  vector(v,32768)
  return [v.dx,-v.dy]
}
const [pitch,tilt]=axis(0x3400)
export function projection(angle){
  const [sin,cos]=axis(angle)
  return [pitch*-sin>>15,pitch*cos>>15,cos*32767>>15,sin*32767>>15,tilt*-sin>>15,tilt*cos>>15]
}

// Count redundant sign bits. Negative powers of two use one extra bit.
const magnitude=x=>x^(x>>31)
function reciprocal(divisor){
  // The DSP starts with a seven-bit table index and corrects twice.
  if(divisor===16384)return 32767
  let inv=Math.min(32767,Math.round(536870912/(divisor&~127)))
  for(let k=0;k<2;k++)inv=2*(inv+((-inv*(inv*divisor>>15))>>15))
  return inv
}
export function project(axes,x,y,height=0){
  // Normalise both axes to a common exponent. A zero shift on the
  // leading positive mantissa still multiplies it by $7fff.
  const m=Math.min(13,Math.clz32(magnitude(x)|magnitude(y)|magnitude(height))-18)
  let u=x<<m,v=y<<m,z=height<<m
  if(z>=8192)z--
  if(u>=8192)u--
  if(v>=8192)v--
  const depth=(-(u*axes[0]>>15)-(v*axes[1]>>15)-(z*tilt>>15))>>(m-1)
  const d=256+(depth===-1?0:depth>>1)
  const n=Math.min(15,Math.clz32(magnitude(d))-17)
  const factor=d?Math.sign(d)*reciprocal(Math.abs(d<<n))>>1:32767
  const h=((u*axes[2]>>15)+(v*axes[3]>>15))*factor>>15
  const vert=((u*axes[4]>>15)+(v*axes[5]>>15)+(z*pitch>>15))*factor>>15
  // The game compares the unsigned scale even for karts behind the
  // projection plane. Displacements below the DSP shift range vanish.
  const sc=Math.max(-32767,Math.min(32767,Math.floor(factor*2**(n-12))))
  const trunc=v=>Math.clz32(magnitude(v))>=28+n-m?0:Math.floor(v*2**(n-5-m))
  return [sc&65535,trunc(h)-128,trunc(vert)-154]
}
