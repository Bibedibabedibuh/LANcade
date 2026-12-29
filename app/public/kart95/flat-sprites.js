// The same square, top-down texels are sampled by the WebGL floor and
// the software Mode 7 plane. The camera alone determines foreshortening.
export const flatSize=128,flatDensity=5,atlasWidth=8*flatSize,atlasHeight=6*flatSize
const rims=[[0xfffbd6,0xffab21],[0xffda14,0xf85810],[0xff7942,0xd52415]]
let atlas
export function hornAtlas(){
  if(atlas)return atlas
  atlas=new Uint8Array(atlasWidth*atlasHeight*4)
  // 24 frames each for a distant pulse and the full three-ring wave.
  for(let frame=0;frame<48;frame++){
    const full=frame>=24,age=frame%24
    const start=(frame%8+Math.floor(frame/8)*atlasWidth)*flatSize
    for(let k=0;k<(full?3:1);k++){
      const radius=(age+1-k*4)*.47
      if(radius<=0)break
      const alpha=Math.round(255*(1-radius/12)*(full?1:.72))
      const outer=radius*flatDensity,inner=Math.max(0,outer-(full?2.2:1.2))
      for(let y=0;y<flatSize;y++){
        const dy=y+.5-flatSize/2
        if(Math.abs(dy)>outer)continue
        for(let x=0;x<flatSize;x++){
          const dx=x+.5-flatSize/2,d=dx*dx+dy*dy
          if(d>outer*outer||d<inner*inner)continue
          const i=4*(start+y*atlasWidth+x)
          const rgb=rims[k][full&&d<(outer-1.1)**2?1:0]
          atlas[i]=rgb>>16;atlas[i+1]=rgb>>8;atlas[i+2]=rgb;atlas[i+3]=alpha
        }
      }
    }
  }
  return atlas
}

export function hornTile(sprites,x,y,remaining,full){
  const frame=(full?24:0)+24-Math.max(1,Math.min(24,Math.ceil(remaining)))
  sprites.push(x,y,(frame%8)*flatSize,Math.floor(frame/8)*flatSize)
}

const mix=(channel,c,a)=>Math.round(channel*(1-a)+c*a)
export function flatPixel(rgb,sprites,x,y){
  for(let i=0;i<sprites.length;i+=4){
    const u=Math.floor((x-sprites[i])*flatDensity+flatSize/2)
    if(u<0||u>=flatSize)continue
    const v=Math.floor((y-sprites[i+1])*flatDensity+flatSize/2)
    if(v<0||v>=flatSize)continue
    const j=4*(u+sprites[i+2]+(v+sprites[i+3])*atlasWidth)
    const data=hornAtlas(),a=data[j+3]/255
    if(!a)continue
    rgb=0xff000000|mix(rgb&255,data[j],a)|mix(rgb>>8&255,data[j+1],a)<<8|mix(rgb>>16&255,data[j+2],a)<<16
  }
  return rgb
}
