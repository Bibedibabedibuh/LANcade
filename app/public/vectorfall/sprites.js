import * as T from '../triggerfriends/three.module.min.js'
import {paint} from './art.js'
import {mix} from './rules.js'

// Four columns, two rows. Generate once per renderer, with transparent
// gutters for linear filtering. The masks never change during a race.
export function spriteLimits(atlas){
  const pixels=atlas.image.getContext('2d').getImageData(0,0,512,256).data
  // Symmetric extent around a sprite's original pivot, plus four texels
  // for filtering. The two road-aligned shock waves keep their full quad.
  return Array.from({length:6},(_,tile)=>{
    let x=0,y=0
    const base=tile%4*128+(tile<4?128:0)*512
    for(let j=0;j<128;j++)for(let i=0;i<128;i++){
      if(!pixels[(base+j*512+i)*4+3])continue
      x=Math.max(x,Math.abs(i-63.5));y=Math.max(y,Math.abs(j-63.5))
    }
    return [Math.min(1,(x+4.5)/(.482*128)),Math.min(1,(y+4.5)/(.482*128))]
  })
}

export function blastAtlas(){
  const map=paint(c=>{
    let seed=0
    const rand=()=>mix(739,seed++)/4294967296
    function puff(x,y,r,stops){
      const g=c.createRadialGradient(x,y,0,x,y,r)
      stops.forEach((value,i)=>g.addColorStop(i/(stops.length-1),value))
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
    function polygon(col,xy){
      c.beginPath()
      for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
      c.closePath();c.fillStyle=col;c.fill()
    }
    for(let tile=0;tile<8;tile++){
      c.save()
      c.translate(tile%4*128+64,tile<4?192:64)
      if(tile<3){
        const smoke=tile===2
        // Layer lobes from the outer plume inwards. Bright inner rims
        // and shaded undersides remain visible as the fire cools.
        for(let i=0;i<94;i++){
          const a=rand()*6.283,r=39*(1-i/94)**.57
          const x=r*Math.cos(a),y=r*Math.sin(a),s=Math.min(60-r,8+rand()*19)
          const light=1-r/42+rand()*.21
          puff(x,y,s,smoke?
            [y<0?'#6c6464':'#383238','#292232f0','#25263697','#211e2c00']:
            light<.44?['#ffad38','#f13e0c','#90150bd4','#60110c00']:
            light<.72||tile===1?['#fff2a1','#ffac18','#ff5412ef','#d22a0000']:
            ['#ffffff','#fffab7','#ffd034f0','#ff6d0000'])
        }
        if(!smoke)puff(0,0,49,['#ffffff','#fffac4da','#ff9d0020','#ff550000'])
      }else if(tile===3){
        // Torn armour with a glowing broken edge and bolt holes.
        polygon('#192332',[-53,8,-20,-22,27,-16,52,5,14,9,10,19,-34,19])
        polygon('#747c82',[-53,8,-20,-22,27,-16,1,1,-29,0])
        polygon('#b5c3c0',[-49,6,-20,-22,27,-16,-18,-16])
        polygon('#ec5523',[-48,8,-29,0,1,1,27,-16,3,5,-29,5])
        polygon('#ffde84',[-8,2,1,1,27,-16,2,3])
        for(let i=0;i<3;i++)puff(i*10-21,-9,3,['#16141e','#16141e','#34374900'])
      }else if(tile===4||tile===5){
        c.scale(1,.38)
        puff(0,0,60,[tile===4?'#ffe788':'#d0ffff',tile===4?'#ff8d2480':'#36deff99','#ff721000'])
        polygon(tile===4?'#ffb341':'#45d6ff',[-60,0,28,-10,52,0,28,10])
        polygon('#ffffff',[-48,0,32,-5,48,0,32,5])
      }else{
        const g=c.createRadialGradient(0,0,0,0,0,61)
        const tint=tile===6?'#ff8225':'#3defff'
        for(const [u,col] of [[0,tint+'00'],[.64,tint+'00'],[.84,tint+'61'],[.89,'#fffae9'],[.92,tint+'91'],[1,tint+'00']])g.addColorStop(u,col)
        c.fillStyle=g;c.fillRect(-62,-62,124,124)
      }
      c.restore()
    }
  },512,256)
  map.magFilter=T.LinearFilter
  return map
}
