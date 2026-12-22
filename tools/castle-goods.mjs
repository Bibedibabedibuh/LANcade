// Original 46 × 38 inventory portraits. Run with Node from the project root.
import {writeFileSync} from 'node:fs'
import {deflateSync,crc32} from 'node:zlib'
const w=46,h=38,width=w*8,stride=width*3+1
const data=Buffer.alloc(h*stride)
const [abs,min,max,floor,round,hypot]=['abs','min','max','floor','round','hypot'].map(k=>Math[k])
const colors=s=>s.split(' ').map(x=>parseInt(x,16))
const [white,black]=[0xffffff,0x080404]
const gold=colors('291109 5a2a0a 9d5318 c88121 f8c24c fff19c fffff0')
const glass=colors('131023 3c3444 5d5866 878483 a7adb2 d9ddeb ffffff')
const paper=colors('351507 60300f 976028 bd823d d3a15a eac683 ffe1a2 fff5ce')
const rose=colors('290617 48082d 700b49 9e0c65 b11a7f ec439c ff80eb ffd6fa')
const ruby=colors('27000a 61000e 92000e b10612 da0914 fe1c11 ff5736 ffbb89')
const tint=[ruby,colors('060a33 08135a 071f8a 062abc 084fed 1b8aff 62ccff caf7ff'),colors('262041 44446c 746d96 9297c8 b4bde0 dde6f6 f9faff ffffff'),rose]
const noise=(x,y)=>(x*83+y*41+x*y*11+99991)%17
const ramp=(p,n)=>p[max(0,min(p.length-1,floor(n)))]
function paint(i,draw){
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  data.writeUIntBE(draw(x,y)??0,y*stride+1+3*(i*w+x),3)
 }
}
function flask(i,x,y){
 const roundBody=i>1,u=x-22+(y-18)*.22,v=y-22
 const a=abs(u),p=tint[i],grain=noise(x,y)
 // Stopper and flared, doubly banded lip.
 if(y<12){
  if(y<1)return
  if(y<5&&a<=4.8){
   if(a>3.9||y===1&&a>3)return black
   return ramp(gold,3.8-.4*u-(y>2?1:0)+(grain<4?1:0))
  }
  if(y>=5&&y<=9&&a<=7){
   if(y===5||a>6||y===9)return glass[0]
   return ramp(glass,5.3-(y-6)*1.3-.26*u+(a<2?1:0)-(a>5?2:0))
  }
  if(y>=10&&a<5.4)return ramp(glass,a>4?0:u<-1?4:1)
  return
 }
 const d=roundBody?hypot(u,v):max(a*.98,abs(v)*.94,(a+abs(v))*.575)
 if(d>13.65&&!(v<0&&a<5.3))return
 if(d>12.85)return glass[0]
 const light=-u*.18-v*.13+(grain<3?.65:0)
 if(d>11.1)return ramp(glass,2.4+light-(d>12?1:0)+(v>9?2.2:0))
 if(y<17+(x%12===2?1:0))return ramp(glass,1.3+light*.85+(v<-9?1:0))
 if(y===17||y===18&&u<0)return ramp(p,6+light*.55)
 if((x===20&&y===23)||(x===25&&y===20)||(x===19&&y===29))return p[7]
 const depth=d>9.6?-2:d>8?-.8:0
 return ramp(p,4.2+light+depth+max(0,3-abs(v-7)*.8-abs(u-2)*.38))
}
function sparkle(x,y,r){
 if(!x&&!y||abs(x)+abs(y)<2)return white
 if(!x&&abs(y)<=r||!y&&abs(x)<r)return 0xfff9cd
}
for(let i=0;i<4;i++)paint(i,(x,y)=>{
 const c=flask(i,x,y)
 if(!c)return
 if(y>=13&&y<24&&x===15+round((19-y)*.15))return glass[5]
 if(y>=13&&y<21&&x===16+round((19-y)*.15))return white
 return sparkle(x-17,y-15,3)??sparkle(x-28,y-29,2)??c
})
function scroll(i,x,y){
 const u=round(x-22+(y-19)*.36),v=round(y-19-(x-22)*.28)
 const a=abs(u),b=abs(v),n=noise(x,y)
 if(b>9&&b<=15&&a<=14){
  const k=v>0?15-b:b-10
  if(k===0||k===5||a===14&&k!==3)return paper[0]
  if(a>=11)return ramp(paper,a===12&&k===3?0:a===11?2:5)
  return ramp(paper,[1,4,7,5,3][k]-(n<4?.8:0)-u*.08)
 }
 if(b>9||a>11||(u===11||u===-11)&&n<4)return
 if(a===11)return paper[1]
 const d=abs(u)+abs(v)
 const runes=i===4?colors('610a0b 9e0700 e51506 ff6853 ffffff'):colors('07270c 00511a 078925 57ed37 e0ff90')
 // Large central ward and two smaller mirrored glyphs.
 const center=i===4?(d===6||d===5||!u&&b<5||!v&&a<3):a<=1&&b<=6||b<=1&&a<=5
 if(center)return runes[i===4&&d<5?4:!u||!v?3:1]
 if(a===8&&b<6||a===7&&(b===3||b===5)||b===8&&a%3!==0)return runes[n<6?1:2]
 if(i===4&&d<5)return runes[1]
 return ramp(paper,5.2-u*.11-(n<4?.9:0)-(a>=9?2:0)-(v<-7?2:0))
}
for(const i of [4,5])paint(i,(x,y)=>scroll(i,x,y))
paint(6,(x,y)=>{
 // Red-violet leather, gilt corner plates, page block and embossed keep.
 const u=round(x-22+(y-18)*.31),v=round(y-18-(x-22)*.22),n=noise(x,y)
 const a=abs(u),b=abs(v)
 if(u < -16||u>14||v< -14||v>15)return
 if(v>11||u>11){
  if(v===15||u===14||u<-13)return rose[1]
  return ramp(paper,4+(v%2)*2-(n<4?1:0)-(u>11?2:0))
 }
 if(v===-14||v===11||u===-16||u===11)return rose[0]
 if(u< -10)return ramp(b===9||b===8?gold:rose,[2,4,6,3,1][u+15])
 if(a+b>16||u===-9||u===9||v===-12||v===9)return ramp(gold,n%3+3-(u>1?1:0))
 const tower=abs(u-1)<=5&&v>=-4&&v<=4
 if(tower&&(v!==-4||u%3!==0)&&!(abs(u-1)<2&&v>0))return ramp(gold,4.8-u*.22-v*.16)
 if(v===-5&&u===1||v===-6&&u===1||v===-7&&u>=1&&u<=4)return gold[5]
 return ramp(rose,4-u*.11-v*.11-(n<4?1:0))
})
paint(7,(x,y)=>{
 const glow=hypot((x-23)*.82,y-19),n=noise(x,y)
 const u=x-23+(y-19)*.32,v=y-19,a=abs(u)
 const edge=min(10-abs(v+6)*.31,11-max(0,v+2)*.5,1+(v+16)*.98,1+(16-v)*.68)
 const spark=sparkle(x-24,y-10,4)??sparkle(x-31,y-16,3)??sparkle(x-15,y-25,2)
 if(spark)return spark
 if(a>edge||abs(v)>16){
  const layer=round(7-glow*.33+(n<5?.45:0))
  return layer<1?0:[0,0x160004,0x2a0004,0x440003,0x640004,0x940000,0xba1000,0xfa2800][layer]
 }
 const d=u+3-v*.09
 if(a>edge-1)return u<0?0xffae59:0xfd330d
 if(abs(d)<.8||abs(v+5+u*.36)<.75)return 0xffe7a6
 if(v<-5-u*.36)return ramp(ruby,6-u*.28)
 if(d<0)return ramp(ruby,4+(a-edge)*.28-v*.1)
 if(u>5-v*.2)return ramp(ruby,2.8+v*.18)
 return ramp(ruby,4.6-.42*d+v*.12)
})
function num(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,bytes){
 const b=Buffer.concat([Buffer.from(type),bytes])
 return Buffer.concat([num(bytes.length),b,num(crc32(b))])
}
writeFileSync(new URL('../app/public/castle/art/goods.png',import.meta.url),Buffer.concat([
 Buffer.from('89504e470d0a1a0a','hex'),
 chunk('IHDR',Buffer.concat([num(width),num(h),Buffer.from([8,2,0,0,0])])),
 chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))
]))
