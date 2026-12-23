import {rect,glow} from './art.js'
import {rollX} from './hulls.js'
import {primaryRadius} from './rules.js'
import {hudBox,label} from './pixels.js'

const colors=['#5bdeff','#ad94ff','#ffbf50']
const white='#fbffff'

// Keep the bright core separate from the softer wake. At full power the
// plasma pulses travel with the salvo, even across a subsequent downgrade.
function plasma(c,x,y,max,time){
  const pulse=max?(1+Math.sin(time*23+y*.07))*.5:0
  const r=pulse>.5?3:2
  if(max)glow(c,x,y,7+4*pulse,'#29c8ff90')
  rect(c,x-1,y+3,3,7,max?'#158cff94':'#5986ed80')
  rect(c,x,y+5,1,7,'#adfaffae')
  rect(c,x-r,y-2,2*r+1,6,max?'#088cdd':'#4c70bb')
  rect(c,x-r+1,y-4,2*r-1,9,max?'#4bffff':'#89cdff')
  rect(c,x-1,y-3,3,5,'#cdfbff')
  rect(c,x,y-5,1,10,white)
  if(max)rect(c,x-r,y,2*r+1,1,white)
}

function laser(c,x,y,length,tier,time){
  const r=primaryRadius[1][tier]-1,max=tier===4
  rect(c,x-r-1,y-1,r*2+3,length+2,max?'#8042ff63':'#2179ff50')
  rect(c,x-r,y-2,r*2+1,length,max?'#925eff':'#4379fd')
  rect(c,x-r+1,y-2,r*2-1,length-2,max?'#ecbbff':'#83e2ff')
  rect(c,x,y-3,1,length-1,white)
  rect(c,x-r,y-3,r*2+1,2,'#deffff')
  if(max){
    glow(c,x,y,11,'#cc8effae')
    for(let i=0;i<length-3;i+=3){
      const u=Math.round(Math.sin(time*24+i*.22)*r)
      rect(c,x+u,y+i,1,3,white)
      rect(c,x-u,y+i,1,2,'#80fcff')
    }
  }
}

function shell(c,x,y,slope,heavy,max){
  const scale=1/Math.hypot(slope,1)
  const dx=scale*slope
  if(max)glow(c,x,y,7,'#ffb02460')
  // Align each projectile and its tracer with its own ray in the fan.
  for(let i=heavy?12:8;i>=-3;i--){
    const u=x-i*dx,v=y+i*scale
    const r=i>4||i===-3?0:heavy?2:1
    const col=i>5?'#ffb63a99':i>2?'#ee6220':i===-3?white:'#ffb139'
    rect(c,u-r,v,2*r+1,1,col)
    if(i>=-2&&i<5)rect(c,u,v,1,1,white)
    if(heavy&&i>=-1&&i<=1)rect(c,u-1,v,3,1,'#fff6b8')
  }
}
export function primaryRound(c,kind,x,y,shape,tier,time){
  if(kind===0)plasma(c,x,y,tier===4,time)
  else if(kind===1)laser(c,x,y,shape,tier,time)
  else shell(c,x,y,shape/100,tier>=2,tier===4)
}

// Bolt-on twin turrets, laser emitters and rotary launchers. Roll them
// with the wing instead of painting a static attachment over the canopy.
export function gunPods(c,x,y,bank,kind,time,flash){
  const accent=colors[kind]
  for(const d of [-1,1]){
    const u=x+rollX(d*[8,9,12][kind],6,bank),v=y-[8,10,6][kind]
    rect(c,u-3,v-3,7,13,'#0d1625')
    rect(c,u-2,v-4,5,13,'#495068')
    rect(c,u-1,v-4,3,11,'#8997a9')
    rect(c,u+1,v-3,1,10,'#d7e5ef')
    for(let i=0;i<3;i++)rect(c,u-2,v+3+i*2,4,1,'#242f44')
    if(kind===0){
      for(const barrel of [-2,1]){
        rect(c,u+barrel-1,v-6,3,7,'#192d47')
        rect(c,u+barrel,v-7,1,7,'#94bfda')
        rect(c,u+barrel-1,v-6,3,2,accent)
      }
    }else if(kind===1){
      rect(c,u-1,v-7,3,9,'#362377')
      rect(c,u,v-8,1,10,white)
      for(let j=0;j<3;j++)rect(c,u-2,v-j*3,5,1,accent)
    }else{
      rect(c,u-3,v-6,7,7,'#2c2833')
      for(let j=-1;j<=1;j++){
        rect(c,u+j*2,v-7,1,6,'#b4bcc3')
        rect(c,u+j*2,v-7+(j===0?0:1),1,2,accent)
      }
    }
    rect(c,u-2,v+1,5,1,accent)
    glow(c,u,v-6,5+Math.sin(time*16),accent+'77')
    if(flash){
      glow(c,u,v-8,14*flash,accent+'cc')
      rect(c,u-1,v-7-7*flash,3,7*flash,accent)
      rect(c,u,v-7-9*flash,1,10*flash,white)
      rect(c,u-4,v-8,9,1,white)
    }
  }
}

export function maximumBanner(c,y,kind,age){
  const color=colors[kind],span=Math.round(87*Math.min(1,age*8))
  c.save()
  c.globalAlpha=Math.min(1,age*12,(1.5-age)*4)
  hudBox(c,145,y,174,21,'#08101af2')
  for(const h of [0,20])hudBox(c,232-span,y+h,span*2,1,color)
  for(const d of [-1,1])for(let i=0;i<3;i++){
    const u=232+d*(68+i*7)
    for(let k=-4;k<=4;k++)hudBox(c,u+d*Math.abs(k),y+10+k,2,1,i===Math.floor(age*9)%3?white:color)
  }
  label(c,'MAXIMUM POWER',232,y+16,color,14,'center')
  label(c,'MAXIMUM POWER',232,y+15,white,14,'center')
  c.restore()
}
