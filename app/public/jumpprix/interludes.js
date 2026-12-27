import {gold,white,noise} from './pixels.js'
import {place} from './goals.js'
import {lineWidth,pixelLine,sign} from './echoes.js'

export function travelEffects(){
  let last,warp
  function reset(){last=warp=null}
  function draw(s,f,mode){
    const {pose,seq,calm}=f
    if(calm){reset();return}
    const x=pose.x-pose.cx,y=pose.y-pose.cy
    if(mode===11)return
    const jump=last&&(last.map!==pose.map||Math.abs(last.x-pose.x)+Math.abs(last.y-pose.y)>15)
    if(jump){
      warp={x:last.u,y:last.v,seq}
      last=null
    }
    if(mode===13&&warp)warp.seq=seq
    if(mode!==14)return
    last={x:pose.x,y:pose.y,map:pose.map,u:x,v:y}
    if(!warp)return
    const t=seq-warp.seq
    if(t>36||t<0){warp=null;return}
    for(let i=0;i<32;i++){
      const d=(t-i*.49)/18
      if(d<0||d>1)continue
      const u=warp.x+(x-warp.x)*d
      const v=warp.y+(y-warp.y)*d-32*Math.sin(Math.PI*d)
      if(i%6===0)s.star(u,v,gold,1-i/36,2)
      else s.dot(u+noise(i)*8-4,v+noise(i+9)*9-4,i%2?white:gold,1-i/32)
    }
  }
  return {draw,reset}
}

// The HUD plane uses 3x integer pixels. Never delay input or level entry.
export function courseTitle(){
  let current,start
  return (ctx,p,seq,calm,occupied)=>{
    if(p.scene==='map'){current=null;return}
    if(p.scene!=='level'||p.light!==15)return
    if(p.level!==current){current=p.level;start=seq}
    const t=seq-start
    if(t<0||t>=99||occupied||p.stun||p.y-p.cy<60)return
    const text=place(p),width=lineWidth(text)+36
    const edge=calm?1:Math.min(1,t/11,(99-t)/11)
    const x=384,y=123
    ctx.save()
    ctx.beginPath()
    const reveal=Math.ceil(width*edge/6)*3
    ctx.rect(x-reveal,y-3,2*reveal,43);ctx.clip()
    sign(ctx,x,y,width,36)
    pixelLine(ctx,text,x,y+11,width-30,'#fff')
    for(const dir of [-1,1]){
      const u=x+dir*(width/2-14),v=y+18
      const length=calm?6:3+3*((t>>3)&1)
      ctx.fillStyle='#ffdf42';ctx.fillRect(u-1,v-length,3,length*2+1);ctx.fillRect(u-length,v-1,length*2+1,3)
      ctx.fillStyle='#fff';ctx.fillRect(u-1,v-1,3,3)
    }
    ctx.restore()
  }
}
