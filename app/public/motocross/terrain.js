// Cutaway geology below the collision line. Cache vector paths in world space
// so camera zoom never stretches a raster texture or moves the top of the track.
import {ground} from './physics.js'
import {landscapes} from './landscapes.js'
import {noise} from './vector.js'

const span=12
function cutaway(theme,start){
  const [,dark,mid,light,lower,edge]=theme.soil
  const layers=new Map()
  function layer(colour){
    if(!layers.has(colour))layers.set(colour,new Path2D())
    return layers.get(colour)
  }
  // Coordinates use depth below the local surface, including on steep ramps.
  function facet(colour,...points){
    const p=layer(colour)
    p.moveTo(points[0],points[1]-ground(points[0]))
    for(let i=2;i<points.length;i+=2)p.lineTo(points[i],points[i+1]-ground(points[i]))
    p.closePath()
  }
  function rock(x,y,r){
    facet(dark,x-r,y,x-.45*r,y-.6*r,x+.6*r,y-.48*r,x+r,y+.12*r,x+.18*r,y+.55*r,x-.7*r,y+.4*r)
    facet(mid,x-r,y,x-.45*r,y-.6*r,x+.6*r,y-.48*r,x+.1*r,y+.04*r)
    facet(light,x-.8*r,y-.1*r,x-.45*r,y-.6*r,x+.32*r,y-.51*r,x-.31*r,y-.37*r)
  }
  // Reserve the paint order before grouping shapes by fill.
  for(const c of [dark,mid,light])layer(c)
  for(let i=start;i<start+span;i++){
    const a=noise(i+4),b=noise(i+532),x=i+a*.55
    if(theme===landscapes.city){
      const steel='#313063'
      facet(dark,i,0,i+1,0,i+1,1.34,i,1.34)
      facet(mid,i,1.25,i+1,1.25,i+1,1.37,i,1.37)
      facet(steel,i,1.35,i+.12,1.35,i+1,2.77,i+1,2.96)
      facet(steel,i+.89,1.35,i+1,1.35,i+1,3,i+.89,3)
      facet(steel,i,2.91,i+1,2.91,i+1,3.04,i,3.04)
      facet('#604d93',i,1.35,i+.08,1.35,i+.89,2.64,i+.89,2.76)
      facet('#100f2b',i+.05,.65,i+.95,.65,i+.95,1.15,i+.05,1.15)
      for(let j=0;j<3;j++){
        const u=i+.14+j*.24
        facet(i%4?light:edge,u,.98,u+.09,.81,u+.23,.81,u+.14,.98)
      }
      continue
    }
    if(theme===landscapes.alpine){
      const d=1.35+1.6*b,lean=.47*Math.sin(i*.68)
      facet(dark,x-.86,.32,x+.84,.32,x+.46+lean,d,x-.43+lean,d+.5,x-.25,d-.48,x-.89,d)
      facet(mid,x-.64,.42,x+.6,.41,x+.14+lean,d-.12,x-.44+lean,d+.23,x-.19,d-.72)
      facet(light,x-.45,.47,x+.4,.4,x-.21+lean,d-.52)
      for(let k=0;k<3;k++){
        const u=i+k*.31+.09*noise(i*3+k),r=.03+.11*noise(u+1),tip=.5+r*(3+3*noise(u))
        facet('#629dc4',u-r,.3,u+r,.3,u+.02,tip)
        facet('#bdeeff',u-r*.8,.32,u,.28,u+.02,tip-.1)
      }
    }else if(theme===landscapes.forest){
      rock(x,.88+b*1.65,.18+.47*a)
      if(a>.52){
        const y=1.3+b
        const spread=.6+noise(i-13)*.75
        facet('#311f22',x-.19,.34,x+.09,.38,x+.17,.94,x-.31,y,x-.15,y+.58,x-.45,y,x+.02,.9)
        facet('#aa6a38',x-.13,.45,x+.02,.54,x+.12,.92,x-.28,y,x+.02,.93)
        facet('#311f22',x+.08,.89,x+.62*spread,1.18,x+.77*spread,y+.37,x+.53*spread,1.23,x+.04,1.03)
      }
      facet(lower,i,.41,i+.96,.39,x+.2,.72+b*.24)
    }else if(theme===landscapes.canyon){
      if(i%3===0)rock(x,2.4+b*1.8,.34+a*.56)
      // Fractures interrupt the broad sediment bands.
      if(a>.61){
        const u=x+.75*b-.42,v=.75+noise(i+57)*.57,s=.6*noise(i)-.3
        facet('#742d2e',x,.51,x+.06,.5,u+.047,v,u+s,v+.19,u+2*s-.16,v+.3+a*.61,u+s-.04,v+.2,u-.033,v)
        facet('#ffb65588',u,v,u-.09,v+.1,x-.06,.58,x,.53)
      }
      if(b>.5)facet('#ffd07888',i,.67,i+.45+a*.5,.58,i+.35,.7)
    }else{
      if(i%4===0)rock(x,2.55+b,.24+.34*a)
      facet('#ffdf8a99',x-.55,.74+b*.66,x+.41,.62+b*.66,x,.75+b*.66)
    }
    for(let k=0;k<5;k++){
      const u=i+noise(17*i+k),y=-ground(u)+.5+noise(k+8*i)*3.3,r=.015+noise(k+19*i)*.041
      const p=layer(k%2?'#fff5b74d':'#120e254d')
      p.moveTo(u+r,y);p.arc(u,y,r,0,Math.PI*2)
    }
  }
  return layers
}

// Extend one sample past the shared boundary to avoid hairlines between fills.
// The track clip trims the top of each band to the exact riding surface.
function strata(theme,start){
  const desert=theme===landscapes.desert,canyon=theme===landscapes.canyon
  const bands=desert?['#a65a25','#c5782c','#df8d32','#f3ac44','#ffcb65']:
    canyon?['#622537','#8b3031','#af4030','#cf5031','#ec773b']:
    theme===landscapes.forest?['#422a28','#593629','#70412b']:[]
  return bands.map((colour,j)=>{
    const path=new Path2D(),end=start+span+.125
    const depth=(bands.length-j)*(desert?.81:.66)
    let top=Infinity
    for(let x=start;x<=end;x+=.125){
      const y=-ground(x)
      top=Math.min(top,y)
      const wave=desert?.42*Math.sin(x*.72+j)+.22*Math.sin(x*1.2+j*.64):
        .145*Math.sin(x*1.7+j*.4)+.065*Math.cos(x*3.1+j*.31)+.046*noise(Math.floor(x*2))
      path.lineTo(x,y+depth+wave)
    }
    path.lineTo(end,top-1);path.lineTo(start,top-1);path.closePath()
    return [colour,path]
  })
}

export function paintSubsoil(g,left,right,theme,cache){
  if(cache.theme!==theme){
    cache.theme=theme
    cache.paths.clear()
  }
  const visible=[]
  for(let x=Math.floor((left-2)/span)*span;x<right+2;x+=span){
    if(!cache.paths.has(x)){
      if(cache.paths.size>=10)cache.paths.delete(cache.paths.keys().next().value)
      cache.paths.set(x,{bands:strata(theme,x),details:cutaway(theme,x)})
    }
    visible.push(cache.paths.get(x))
  }
  // Draw all bands before details that overhang the neighbouring section.
  for(const key of ['bands','details'])for(const section of visible){
    for(const [colour,path] of section[key]){
      g.fillStyle=colour;g.fill(path)
    }
  }
}
