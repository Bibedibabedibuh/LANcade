import {sky,land,water,rgb,white,gold,blue,fire,mix,noise,tileAt} from './pixels.js'
import {outdoors} from './atmosphere.js'

const green=rgb(115,240,54),leaf=rgb(63,177,28),dust=rgb(220,172,111)
const stone=rgb(180,173,186)
const rainbow=[fire,gold,green,blue,rgb(230,136,250)]
const bush=t=>t>=0x45&&t<=0x63
const grassy=env=>['island','forest','donut','twin'].includes(env)

function vegetation(s,f,vx,flight){
  const {cx,cy,x,y,r,env}=f
  if(!grassy(env)||!vx||f.calm)return false
  let leaves=false
  const dx=Math.sign(vx),reach=flight?42:19
  for(let u=Math.max(1,x-reach);u<Math.min(255,x+reach);u++){
    const d=Math.abs(u-x),bend=dx*Math.ceil((1-d/reach)*3)
    for(let v=Math.max(42,y-23);v<Math.min(223,y+(flight?44:7));v++){
      const i=v*256+u,t=tileAt(r,cx+u,cy+v)
      if(s.kind[i]!==land)continue
      if(t===0x100&&(u+cx)%5===0){
        // SMW draws the black lip one scanline above the solid Map16 tile.
        // Leave that outline intact and bend the grass into open air.
        const lip=s.kind[i-256]===land&&f.base[i-256]===0?1:0
        if(s.kind[i-256*(1+lip)]===sky){
          s.dot(u,v-1-lip,leaf,.92,true)
          s.dot(u+bend,v-2-lip,green,.78,true)
        }
      }
      if(!bush(t))continue
      const c=f.base[i],g=c>>8&255
      if(g<(c>>16)+38||g<(c&255)+32)continue
      leaves=true
    }
  }
  return leaves
}

function ring(s,x,y,d,c,flat=1){
  const radius=3+d*(flat===1?52:24)
  for(let j=0;j<68;j++){
    const a=j*Math.PI/34
    s.dot(x+radius*Math.cos(a),y+radius*flat*Math.sin(a),j%4?c:white,.85*(1-d))
  }
}

export function reactions(){
  let last,lastSpark
  const events=[]
  function reset(){last=lastSpark=null;events.length=0}
  function draw(s,f){
    const {seq,r,cx,cy,env,x,y,weather:w,calm}=f
    const u=x+cx,v=y+cy,vx=r[0x7b]<<24>>24,vy=r[0x7d]<<24>>24
    const air=!!r[0x72],wet=!!r[0x75],ride=!!r[0x187a]
    const power=r[0x19],flight=power===2&&air&&(r[0x1407]||Math.abs(vx)>30)
    const snow=w.kind==='snow'&&outdoors(env),ground=tileAt(r,u,v+3)
    const soil=snow?white:wet?blue:ground===0x100&&grassy(env)?green:['castle','cave','vanilla','ghost'].includes(env)||ground>0x105?stone:dust
    const now={seq,u,v,wet,air,vy,power,star:r[0x1490],reserve:r[0xdc2],
      life:r[0xdbe]+r[0x18e4],switch:Math.max(r[0x14ad],r[0x14ae]),mid:r[0x13ce],goal:r[0x1493]}
    if(calm||last&&(seq<=last.seq||seq-last.seq>10||Math.abs(last.u-u)+Math.abs(last.v-v)>64))reset()
    if(calm)return
    function add(type,color,life=24,a=u,b=v-12,amount=7){
      if(events.length>=56)events.shift()
      events.push({type,color,x:a,y:b,t:seq,life,amount,dx:Math.sign(vx)})
    }
    const leaves=vegetation(s,f,vx,flight)
    if(last){
      const beat=n=>seq%n<seq-last.seq
      if(!air&&!wet&&last.air&&last.vy>0)add('puff',soil,19,u,v-2,ride?16:9)
      if(ride&&!air&&!wet&&Math.abs(vx)>4&&beat(7))add('puff',soil,15,u,v-3,6)
      if(leaves&&beat(8))add('leaves',green,26,u,v-9,3)
      if(flight&&beat(4)){
        add('feather',gold,22,u-Math.sign(vx)*11,v-19,2)
        for(let dy=0;dy<45;dy+=4){
          const tile=tileAt(r,u,v+dy)
          if(tile===0x100||bush(tile)){
            add(bush(tile)?'leaves':'puff',bush(tile)?green:soil,21,u,v+dy-2,3)
            break
          }
        }
      }
      if(wet&&!last.wet){
        let surface=y-7
        for(let d=-29;d<14;d++)if(s.kind[(y+d)*256+x+9]===water){surface=y+d;break}
        add('ripples',blue,33,u,surface+cy)
      }
      const reserve=now.reserve!==last.reserve?now.reserve:0
      if(power!==last.power&&power===1&&last.power===0||reserve===1){
        add('rise',gold);add('pulse',gold,14)
      }
      if(power===3&&last.power!==3||reserve===2){
        add('sparks',fire,32,u,v-14,15);add('pulse',fire,26)
      }
      if(power===2&&last.power!==2||reserve===4)add('feather',gold,28,u,v-20,12)
      if(now.star&&!last.star)add('stars',gold,28,u,v-13,11)
      if(now.life>last.life){
        add('sparks',green,23,u,v-15,16);add('stars',green,33,u,v-17,5)
      }
      if(now.switch>last.switch)add('wave',blue,32,u,v)
      if(now.mid&&!last.mid)add('wave',gold,32)
      if(now.goal&&!last.goal)add('confetti',gold,82,u,v-24,54)
    }
    last=now
    if(!now.star)lastSpark=null
    else if(lastSpark==null||seq-lastSpark>=3){
      lastSpark=seq
      add('stars',gold,14,u,v-13,2)
    }
    for(let i=events.length-1;i>=0;i--){
      const e=events[i],age=seq-e.t,d=age/e.life,a=e.x-cx,b=e.y-cy,c=e.color
      if(d>=1){events.splice(i,1);continue}
      if(e.type==='pulse'){s.glow(a,b,24,c,.56*(1-d));continue}
      if(e.type==='wave'){ring(s,a,b,d,c);continue}
      if(e.type==='ripples'){
        for(let j=0;j<3;j++)if(d>j*.18)ring(s,a,b,d-j*.18,j===1?blue:white,.17)
        continue
      }
      for(let j=0;j<e.amount;j++){
        const k=noise(j+e.t*17),q=noise(j*43+e.t),fade=1-d*d
        const dx=(k-.5)*age*2,dy=-age*(.5+q*1.9)+age*age*.098
        switch(e.type){
          case 'confetti':{
            const px=a+dx*2.7+Math.sin(j+age*.3)*4,py=b-age*(2+q*3)+age*age*.081
            s.dot(px,py,rainbow[j%5],fade);s.dot(px+Math.sin(age*.5+j),py+1,rainbow[j%5],fade)
            break
          }
          case 'stars':s.star(a+(k-.5)*(20+age),b-12*q-age*.69,j%2?c:white,fade,2);break
          case 'rise':s.dot(a+(k-.5)*20,b-age*(1+q),j%2?c:white,fade);break
          case 'feather':s.star(a+dx*.7-age*e.dx*.35,b+Math.sin(age*.29+j)*4+q*9,c,fade,1);break
          case 'sparks':s.dot(a+dx*1.5,b+dy*.82,j%3?c:white,fade);break
          case 'leaves':{
            const px=a+dx+Math.sin(j+age*.3)*4,py=b-age*q+age*age*.045
            s.dot(px,py,leaf,fade);s.dot(px+1,py-1,c,fade)
            break
          }
          default:{
            const px=a+Math.sign(k-.5)*(3+age*(.45+q)),py=b-age*k*.6
            s.dot(px,py,c,fade*.9);s.dot(px+1,py,mix(c,white,.5),fade*.77)
          }
        }
      }
    }
  }
  return {draw,reset}
}
