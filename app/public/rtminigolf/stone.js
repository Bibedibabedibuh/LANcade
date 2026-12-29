// Periodic relief maps. Only the three small tiles survive a change of hole.
// The low frequencies tint the stone, the derivatives light its rough surface.
const tiles=[]
const size=384
function relief(theme){
  let seed=812+theme
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const field=new Float32Array(size*size)
  const ease=t=>t*t*(3-2*t)
  for(let n=4,gain=1;n<=128;n*=2,gain*=.68){
    const grid=Float32Array.from({length:n*n},noise)
    const step=size/n
    for(let y=0;y<size;y++){
      const v=y/step,j=Math.floor(v),t=ease(v-j)
      const row=j*n,next=(j+1)%n*n
      for(let x=0;x<size;x++){
        const u=x/step,i=Math.floor(u),s=ease(u-i),end=(i+1)%n
        const a=grid[row+i]*(1-s)+grid[row+end]*s
        const b=grid[next+i]*(1-s)+grid[next+end]*s
        field[y*size+x]+=gain*(a+(b-a)*t)
      }
    }
  }
  const tile=document.createElement('canvas')
  tile.width=tile.height=size
  const g=tile.getContext('2d'),image=g.createImageData(size,size)
  const dark=[[117,48,20],[93,46,26],[28,64,108]][theme]
  for(let i=0;i<field.length;i++){
    const u=i%size,h=field[i]
    const normal=2*h-field[i+(u?-1:size-1)]-field[(i+field.length-size)%field.length]
    let light=h*42+normal*255+noise()*22
    if(theme===0){
      // Fine sediment layers and occasional inclusions in sandstone.
      light+=6*Math.sin(i/size*24*Math.PI/size+h*4)
      if(noise()>.485)light-=47
    }else if(theme===1){
      light+=normal*155+noise()*12
    }else{
      // Thin, branching mineral veins in polished moonstone.
      light+=Math.max(0,1-Math.abs(h+.07)*22)*46
    }
    const rgb=light>0?[255,255,245]:dark
    const j=i*4
    image.data[j]=rgb[0];image.data[j+1]=rgb[1];image.data[j+2]=rgb[2]
    image.data[j+3]=Math.min(76,Math.abs(light))
  }
  g.putImageData(image,0,0)
  return tile
}

// Called with the fairway clip active. The pattern origin is stable at any
// zoom and independent of the order in which the preview cards were opened.
export function grain(g,c,w,h){
  const tile=tiles[c.theme]??=relief(c.theme)
  g.save()
  g.translate(-(c.plan*83%size),-(c.plan*47%size))
  g.fillStyle=g.createPattern(tile,'repeat')
  g.fillRect(0,0,w+size,h+size)
  g.restore()
}

// Light falls from the upper left. Both the occlusion and the narrow cast
// shadow are clipped to the playing surface, including holes in the track.
export function contact(g,path,theme){
  g.save()
  g.lineJoin='round'
  g.clip(path,'evenodd')
  g.strokeStyle=theme===2?'#0c143b15':'#441e1714'
  for(const width of [54,41,31]){g.lineWidth=width;g.stroke(path)}
  g.translate(5,8)
  g.strokeStyle=theme===2?'#13163735':'#56271731'
  g.lineWidth=23;g.stroke(path)
  g.restore()
}
