import {bypass,sectors,mobileCount,meshBase,position,trailEdge} from './alpine.js'
import {groundSampler} from './alpine-land.js'

// Fixed slots after the sky, before the transient effects and car shadows.
export const trapOffset=sectors+mobileCount+1
export const trapMesh=meshBase+sectors+mobileCount
export const rottenSpan=28,breakDelay=336
// Remaining timber on either side of each break, in lateral road units.
export const fractures=[[-84,-36],[-104,-15],[-94,-22],[-111,-1],[-105,-9],[-97,-3],[-108,-27],[-79,-34]]
export const boards=fractures.length
export const deck=position(bypass[rottenSpan],-60,0,54).map(Math.round)
export const crossings=[
  {node:153,delay:0},{node:158,delay:810},
  {node:330,delay:0,snow:true},{node:331,delay:154,snow:true},{node:332,delay:308,snow:true}
]
export const bogSlot=boards+crossings.length,supportSlot=bogSlot+1,trapCount=supportSlot+1
export const bog={from:462,to:468}
export const bogCenter=position(bypass[465]).map(Math.round)

// Signed wetness in trail UVs. The winding edges cross both verges.
export function bogDepth(u,v){
  const bend=.065*Math.sin(5*u+.7)+.028*Math.sin(17*u)+.014*Math.cos(37*u)
  const width=.26+.045*Math.cos(8*u-1)+.022*Math.sin(22*u+1)
  return width-Math.abs(v-.5-bend)
}
let sampleBog
export function inBog(x,z){
  if(Math.abs(x-bogCenter[0])>300||Math.abs(z-bogCenter[2])>300)return false
  if(!sampleBog){
    const triangles=[]
    const edge=(i,u)=>[...trailEdge(i,2*u-1),u,(i-bog.from)/(bog.to-bog.from)]
    for(let i=bog.from;i<bog.to;i++){
      const a=edge(i,0),b=edge(i,1),c=edge(i+1,1),d=edge(i+1,0)
      triangles.push([a,b,c],[a,c,d])
    }
    sampleBog=groundSampler([triangles],(a,b,c,s,t)=>{
      const at=k=>a[k]+(b[k]-a[k])*s+(c[k]-a[k])*t
      return bogDepth(at(3),at(4))>=0
    })
  }
  return !!sampleBog(x,z)
}
