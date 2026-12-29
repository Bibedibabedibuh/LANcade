import {main,bypass,branches,position} from '../../public/funtracks/alpine.js'
import {trailHeight} from '../../public/funtracks/alpine-land.js'
import {bottleId,refill} from '../../public/funtracks/nitro.js'

// Road-node heights include a separate simulation scale. Use the actual
// sector vertices, resolving stacked decks by their approximate road height.
export function roadBottles(edges,meshes,poses,total){
  const heights=new Map(),chunks=[]
  const words=b=>new Int32Array(b.buffer,b.byteOffset,b.length/4)
  const data=words(meshes),objects=words(poses),nodes=words(edges)
  for(let i=0;i<data.length;i+=data[i]+1)chunks.push(data.subarray(i+1,i+1+data[i]))
  for(let i=total*40;i<objects.length-8*total;i+=8){
    const m=chunks[objects[i]]
    if(!m||objects[i+7]>=100||objects[i+4]||objects[i+5]||objects[i+6])continue
    for(let j=2;j<2+3*m[0];j+=3){
      const key=(objects[i+1]+m[j])*131072+objects[i+3]+m[j+2]
      if(!heights.has(key))heights.set(key,[])
      heights.get(key).push(objects[i+2]-m[j+1])
    }
  }
  function point(i){
    const x=nodes[i],y=nodes[i+1]/3,z=nodes[i+2]
    const values=heights.get(x*131072+z)
    if(!values)return
    const h=values.reduce((a,b)=>Math.abs(a-y)<Math.abs(b-y)?a:b)
    if(Math.abs(h-y)<105)return [x,h,z]
  }
  const spots=[]
  for(let i=4;i<nodes.length/6-3;i++){
    const a=point(i*6),b=point(i*6+3)
    if(!a||!b)continue
    const width=Math.hypot(a[0]-b[0],a[2]-b[2])
    if(width<155||width>640||Math.abs(a[1]-b[1])>75)continue
    const t=.5+[0,-.18,.16,-.1,.2,0,.12,-.2][spots.length%8]
    const xyz=a.map((v,k)=>v+(b[k]-v)*t)
    if(spots.some(([x,y,z])=>Math.hypot(x-xyz[0],y-xyz[1],z-xyz[2])<750))continue
    spots.push(xyz)
    i+=9
  }
  return spots
}

export function alpineBottles(){
  const spots=[]
  for(let i=7;i<main.length-5;i+=21){
    spots.push(position(main[i],[0,-58,51,-35,68,0][spots.length%6]))
  }
  for(const branch of branches){
    const {from,to}=branch
    const [x,y,z]=position(bypass[from+Math.floor((to-from)*.32)])
    spots.push([x,trailHeight(branch,x,z,y),z])
  }
  return spots
}

// Shared, authoritative pickups. The mesh remains in the same slot on every
// client, so disappearance and respawn use normal scene deltas and replays.
export function nitroField(spots){
  const records=Buffer.alloc(spots.length*32),ready=spots.map(()=>0)
  const collected=new Uint32Array(12),bank=Buffer.alloc(12),awards=Buffer.alloc(12)
  // Tank awards accumulate. Show the pending reserve until the step that credits it.
  const gain=new Uint8Array(12),tank=new Uint32Array(12)
  for(const [j,[x,y,z]] of spots.entries()){
    records.writeInt32LE(Math.round(x),j*32+4)
    records.writeInt32LE(Math.round(y+32),j*32+8)
    records.writeInt32LE(Math.round(z),j*32+12)
  }
  function tick(cars,poses,elapsed,green,keys){
    awards.fill(0)
    const eligible=[]
    for(const [i,car] of cars.entries()){
      car.nitro=collected[i]
      car.nitroGain=gain[i]
      car.nitroTank=tank[i]
      car.nitroReserve=bank[i]
      const k=i*160
      if(!green||car.place||keys[i]&16||poses.readInt32LE(k+28)&160||poses.readInt32LE(k+124)&3)continue
      // Keep a full tank and its reserve until the boost has ended. The
      // native tracks drain gradually, Alpine empties the tank on ignition.
      const storing=car.turbo||car.charge>=100
      if(!storing&&bank[i]){
        awards[i]=Math.min(bank[i],100-car.charge)
        bank[i]-=awards[i]
      }
      const remaining=100-(storing?bank[i]:car.charge+awards[i])
      if(remaining<=0)continue
      eligible.push({i,storing,remaining,x:poses.readInt32LE(k+4),y:poses.readInt32LE(k+8),z:poses.readInt32LE(k+12)})
    }
    for(const [j,[x,y,z]] of spots.entries()){
      if(elapsed>=ready[j]){
        let winner,best=48**2
        for(const p of eligible){
          if(!p.remaining)continue
          const d=(p.x-x)**2+(p.z-z)**2
          if(d<best&&Math.abs(p.y-y-22)<48){winner=p;best=d}
        }
        if(winner){
          const {i,storing,remaining}=winner,car=cars[i]
          car.nitroGain=gain[i]=Math.min(refill,remaining)
          winner.remaining-=car.nitroGain
          if(storing){
            car.nitroReserve=bank[i]+=car.nitroGain
          }else{
            // Both engines clamp the refill to available tank space.
            awards[i]=Math.min(100,awards[i]+refill)
            car.nitroTank=tank[i]+=car.nitroGain
          }
          car.nitro=++collected[i]
          ready[j]=elapsed+8000
        }
      }
      // The initial scene also announces the bottle mesh to late joiners.
      records.writeInt32LE(!green||elapsed>=ready[j]?bottleId:-1,j*32)
    }
    // Shadows must stay in the last slot of each driver's scene.
    const end=poses.length-32*cars.length
    return Buffer.concat([poses.subarray(0,end),records,poses.subarray(end)])
  }
  return {tick,awards}
}
