import {bottleMesh} from './nitro.js'
// Body paint is a per-driver material, never a global palette edit. The
// preview generator uses the same paint masks as the running race.
export function colorBytes(hex){
  if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))return null
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
}
export function paintShade(model,r,g,b,u,v){
  const red=r>30&&r>g*1.6&&g<r*.49&&b<r*.5
  const yellow=r>40&&g>r*.49&&b<g*.55&&g<=r*1.12
  const blue=b>40&&b>r*1.5&&b>g*1.08
  switch(model){
    case 0:case 4:case 8:
      if(red)return .48+r/420
      break
    case 1:case 5:case 6:case 10:
      if(yellow)return .33+r/390
      break
    case 2:
      if(g>30&&g>r*1.38&&g>b*1.35)return .42+g/280
      break
    case 7:
      if(blue)return .34+b/390
      break
    case 3:case 9:{
      // Dark lacquer shares grey palette entries with the windows. The
      // windshield, rear window and light bar occupy separate atlas tiles.
      const tile=(u>>6)+4*(v>>6)
      const panel=model===3 ? (tile===10 || tile===12&&v>=201 || tile===7&&v>=95)
                            : (tile===2 || tile===4 || tile===3&&v>=9 || tile===15&&v>=224)
      if(!panel||r!==g||g!==b||r>48)return 0
      return .63+r/160
    }
  }
  return 0
}
function recolor(page,model,rgb){
  const out=page.slice()
  for(let i=0;i<65536;i++){
    const k=4*i
    if(!page[k+3])continue
    const shade=paintShade(model,page[k],page[k+1],page[k+2],i&255,i>>8)
    if(!shade)continue
    for(let j=0;j<3;j++)out[k+j]=Math.min(255,rgb[j]*shade+5)
  }
  return out
}

// Clone only the small body ranges. Reference the original page for wheels,
// shadows and unpainted details. Generated layers are GPU-local and never
// shift the indices in later network asset packets.
export function paintedGrid(world,poses){
  const {pages,vertices,meshes,players}=world
  const layers=pages.slice(),extra=[],bodies=[],variants=new Map()
  for(const p of players){
    const rgb=colorBytes(p.profileColor)
    if(!rgb)continue
    const id=poses[p.slot*40],mesh=meshes[id]
    if(!mesh)continue
    const key=id+':'+p.profileColor
    if(variants.has(key)){bodies[p.slot]=variants.get(key);continue}
    const first=(vertices.length+extra.length)/12
    const body={...mesh,id,first,blendFirst:first+mesh.count}
    const remap=new Map()
    for(let i=mesh.first*12;i<(mesh.blendFirst+mesh.blendCount)*12;i+=12){
      const layer=vertices[i+5],surface=vertices[i+8]
      const tint=layer>=0&&surface!==37&&(surface!==17||p.model===6)&&vertices[i+9]!==7&&vertices[i+9]!==8
      if(tint&&!remap.has(layer)){
        const page=recolor(pages[layer],p.model,rgb)
        remap.set(layer,layers.push(page)-1)
      }
      for(let j=0;j<12;j++)extra.push(j===5&&tint?remap.get(layer):vertices[i+j])
    }
    bodies[p.slot]=body
    variants.set(key,body)
  }
  if(world.nitro)world.bottle=bottleMesh(layers,extra,(vertices.length+extra.length)/12)
  const data=new Float32Array(vertices.length+extra.length)
  data.set(vertices)
  data.set(extra,vertices.length)
  return {data,layers,bodies}
}
