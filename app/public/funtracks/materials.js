// Non-destructive texture derivatives. RG stores the tangent-space normal,
// B the roughness and A the short-range occlusion of the original texels.
export function materialMap(color){
  const packed=new Uint8Array(color.length)
  const heights=new Uint8Array(65536)
  for(let i=0,j=0;i<65536;i++,j+=4)
    heights[i]=(color[j]*3+color[j+1]*6+color[j+2])/10
  for(let i=0,j=0;i<65536;i++,j+=4){
    const l=heights[(i&65280)|((i-1)&255)],r=heights[(i&65280)|((i+1)&255)]
    const t=heights[(i-256)&65535],b=heights[(i+256)&65535]
    const x=(l-r)/135,y=(t-b)/135,k=127/Math.sqrt(1+x*x+y*y)
    const hollow=(l+r+t+b)*.25-heights[i]
    packed[j]=128+x*k
    packed[j+1]=128+y*k
    packed[j+2]=Math.min(245,198-heights[i]*.32+Math.abs(hollow)*.56)
    packed[j+3]=255-Math.min(60,Math.max(0,hollow)*.55)
  }
  return packed
}

// Independently downsample every layer, keeping transparent edges free of
// colour bleed. No atlas layer ever borrows pixels from a different vehicle.
export function mipChain(base,alpha){
  const levels=[base]
  for(let w=256;w>1;w>>=1){
    const next=new Uint8Array(w*w)
    for(let y=0,d=0;y<w;y+=2)for(let x=0;x<w;x+=2,d+=4){
      const a=(y*w+x)*4,b=a+4,c=a+w*4,e=c+4
      const sum=base[a+3]+base[b+3]+base[c+3]+base[e+3]
      for(let j=0;j<3;j++)next[d+j]=alpha&&sum?
        (base[a+j]*base[a+3]+base[b+j]*base[b+3]+base[c+j]*base[c+3]+base[e+j]*base[e+3])/sum:
        (base[a+j]+base[b+j]+base[c+j]+base[e+j]+2)>>2
      next[d+3]=(sum+2)>>2
    }
    levels.push(next)
    base=next
  }
  return levels
}

// Sky, fog, RGB grade, saturation, contrast, density of mist and night lighting.
const climates=[
  [[.54,.72,.84],[1.06,1.02,.93],1.09,1.04,.17,0],
  [[.93,.74,.54],[1.09,1.01,.90],1.06,1.04,.11,0],
  [[.42,.78,.91],[1.00,1.04,1.06],1.13,1.03,.12,0],
  [[.48,.65,.56],[.98,1.06,.97],1.08,1.06,.40,0],
  [[.75,.85,.96],[.97,1.01,1.07],1.05,1.04,.24,0],
  [[.55,.76,.89],[1.03,1.03,.99],1.1,1.04,.16,0],
  [[.055,.065,.16],[1.03,1.01,1.12],1.15,1.06,.28,1],
  [[.60,.79,.93],[1.035,1.02,1.01],1.08,1.04,.18,0]
]
export function climate(track){return climates[track]??climates[0]}

// A small procedural reflection panorama per circuit. The low-frequency
// horizon remains visible in paint and glass even with the overhead camera.
export function environment(track){
  const [sky,,,,,night]=climate(track)
  const data=new Uint8ClampedArray(256*128*4)
  for(let x=0;x<256;x++){
    const a=x*Math.PI/128
    const ridge=night?.035+.21*Math.abs(Math.sin(Math.floor(x/7)*47)):.1+.06*Math.sin(7*a)+.035*Math.cos(21*a)
    for(let y=0;y<128;y++){
      const v=y/64-1,i=(y*256+x)*4
      const sun=night?0:Math.pow(Math.max(0,Math.cos(a-1.6)),32)*Math.exp(-90*(v-.5)**2)
      const lit=night&&v>0&&v<ridge&&x%3===0&&y%3===0
      for(let j=0;j<3;j++){
        const color=v<0?.12+.05*(v+1):v<ridge?lit?[.95,.66,.42][j]:sky[j]*.32:
          sky[j]*(1-.22*v)+(.27-.21*night)*(1-v)**3+sun
        data[i+j]=color*255
      }
      data[i+3]=255
    }
  }
  return new Uint8Array(data.buffer)
}
