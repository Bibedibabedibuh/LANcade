import {mix,rgb,actor,land,sky,water,white,noise,wrap,tileAt} from './pixels.js'
import {outdoors} from './atmosphere.js'

const ash=rgb(65,49,86),blush=rgb(255,154,168)
const frost=rgb(174,217,248),orchid=rgb(187,124,255),mint=rgb(95,244,197)
const sin=Math.sin
function bird(s,x,y,t){
  for(const d of [-1,1])for(let i=0;i<4;i++)s.dot(x+d*i,y-Math.sin(i*.65)*2+Math.round(sin(t*.17)*i*.62),ash,.69,true)
}
function cosmos(s,f){
  const {time:t,cx,env}=f
  const special=env==='special'
  for(let x=0;x<256;x++){
    const u=x+cx*.19
    const y=76+sin(u*.039+t*.018)*8+sin(u*.064+t*.011)*5
    const h=special?24+sin(u*.15+t*.014)*8:11+sin(u*.1)*5
    for(let i=0;i<h;i++){
      const c=special?mix(mint,orchid,.5+.48*sin(u*.025+t*.009)):orchid
      s.dot(x,y+(special?-i:i),c,(1-i/h)*(special?.45:.24),true)
    }
  }
}

// All distant decoration is clipped by the native background plane.
export function landscape(s,f){
  const {time:t,cx,cy,env}=f
  if(env==='island'||env==='twin'){
    for(let i=0;i<(env==='twin'?8:3);i++){
      const u=wrap(55+t*.33-cx*.14-12*i,340)-26
      bird(s,u,58+Math.abs(i-3)*5+sin(t*.023+i)*3,t+i*5)
    }
  }
  if(env==='donut'){
    for(let i=0;i<16;i++){
      const u=wrap(i*87+t*(.24+noise(i)*.27)-cx*.68,256)
      const v=42+wrap(i*19+t*.21+sin(t*.07+i)*3-cy*.38,175)
      s.dot(u,v,blush,.93,true)
      s.dot(u+1,v-1,white,.84,true)
      s.dot(u-1,v+sin(t*.21+i),blush,.94,true)
    }
  }
  if(env==='twin')for(let j=0;j<5;j++){
    const y=60+j*23
    for(let i=0;i<68;i++)s.dot(wrap(i+t*(.8+j*.18)+j*57-cx*.27,320)-32,y+sin(i*.1+j)*2,white,.36*sin(i*.046),true)
  }
  if(env==='valley'){
    for(let i=0;i<32;i++){
      const u=wrap(i*87-cx*.41+sin(t*.024+i)*7+t*.18,256)
      const v=41+wrap(i*49+t*(.36+noise(i)*.57)-cy*.28,183)
      s.dot(u,v,i%3?frost:ash,.47,true)
      if(i%5===0)s.dot(u+1,v,white,.43,true)
    }
  }
  if(env==='special'||env==='star')cosmos(s,f)
}

export function weatherSurface(s,f){
  const {kind,pixels}=s,{cx,cy,time:t,env,weather:w,map,calm}=f
  if(!outdoors(env))return
  if(w.kind==='fog')for(let j=0;j<3;j++){
    const size=20+7*j
    for(let x=0;x<256;x++){
      const u=x+cx*(.16+.29*j)-t*(.13+.14*j)
      const mid=Math.round(78+j*48+9*sin(u*.048)+4*sin(u*.084+j))
      for(let d=-size;d<=size;d++){
        const i=(mid+d)*256+x,k=kind[i]
        if(k!==sky&&(!map&&j!==2||k!==land))continue
        const a=(1-Math.abs(d)/size)*(.12+.05*sin(u*.033))*w.power
        pixels[i]=mix(pixels[i],frost,a)
      }
    }
  }
  if(map||!w.rain||calm)return
  for(let x=0;x<256;x++){
    // The uppermost exposed terrain receives precipitation.
    for(let y=41;y<224;y++){
      const i=y*256+x
      if(kind[i]!==land&&kind[i]!==water)continue
      if(kind[i-256]===actor)break
      const tile=tileAt(f.r,cx+x,cy+y)
      const foliage=tile>=0x45&&tile<=0x63
      // Coins, exposed berry tiles and decorations are not roofs.
      const lip=tile===0x25&&tileAt(f.r,cx+x,cy+y+1)===0x100
      if(kind[i]===land&&tile>0&&tile<0x100&&!foliage&&!lip)continue
      if(foliage&&kind[i-256]===land)continue
      // Independent, world-locked impacts instead of a travelling dotted
      // line (neighbouring pairs used to be just one tick apart).
      const seed=noise((x+cx)+(y+cy)*8191)
      const a=wrap(t+Math.floor(seed*113),w.kind==='storm'?73:113)
      if(a<8&&seed>.25){
        const h=a*(.07+.10*seed)*(8-a)
        const tint=kind[i]===water?frost:white
        for(const d of [-1,1])s.dot(x+d*a*.37+w.wind*a*.35,y-h-1,tint,(1-a/9)*w.power,true)
      }
      if(!foliage)break
    }
  }
}
