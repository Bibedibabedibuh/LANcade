// Isolate DSP rounding from driving errors. These recorded positions
// are operands of a math test only. kart95-launch runs the host from
// the lobby independently, with controller input as its only stimulus.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {projection,project} from '../app/games/kart95/projection.mjs'
import {recoilSpeed} from '../app/public/kart95/physics.js'

for(const pack of ['classic','horizons']){
  const data=JSON.parse(readFileSync('out/kart95-snes/gp-view-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  assert.equal(data.runs.length,96)
  let scales=0,fresh=0,selected=0,ranges=0,formerErrors=0
  for(const {frames,rivals,views} of data.runs)for(const seat of [0,1]){
    assert.equal(views.length,80)
    for(let t=1;t<80;t++){
      const [list,sizes,x,y,a,who,distance,coords]=views[t][seat]
      const prev=views[t-1][seat],axes=projection(a)
      const ports=frames[t-data.first],field=ports.concat(rivals[t])
      const [px,py]=ports[seat]
      assert.equal(x,Math.floor(px*4))
      assert.equal(y,Math.floor(py*4))
      assert.equal(a,(frames[t-data.first-1][seat][3]+(seat?0:192))<<16>>16)
      assert.equal(sizes[seat],264)
      for(const [i,[u,v]] of field.entries()){
        if(i===seat)continue
        const old=prev[1][i],clip=old>=512
        const col=clip?Math.floor(u)*4:Math.floor(u*4)
        const row=clip?Math.floor(v)*4:Math.floor(v*4)
        const [scale,h,k]=project(axes,col-x,row-y)
        const refresh=!clip||((337+t)&7)===i
        assert.equal(sizes[i],refresh?scale:old)
        if(refresh){
          // Re-evaluate the earlier continuous depth estimate on these
          // very same input coordinates without propagating its errors.
          const yaw=a*Math.PI/32768
          const depth=(row-y)*Math.cos(yaw)-(col-x)*Math.sin(yaw)
          const dz=Math.ceil(depth*Math.sin(0x3400*Math.PI/32768))
          if(sizes[i]!==Math.floor(65535/Math.max(1,256-dz)))formerErrors++
        }
        assert.deepEqual(coords[i],clip?prev[7][i]:[h,k+seat*112])
        scales++
        if(!clip)fresh++
      }
      const phase=(t+1-3*seat)&7
      if(!phase){
        const q=list[list.indexOf(seat)-1]
        assert.equal(who,q==null?0:(16+q)*256)
        selected++
      }else assert.equal(who,prev[5])
      if(phase===2){
        if(t<2)continue
        const [, ,cx,cy]=views[t-2][seat]
        const [qx,qy]=who?field[who/256-16]:[0,0]
        assert.equal(distance,who?recoilSpeed(Math.floor(qx)-(cx>>2),Math.floor(qy)-(cy>>2)):65535)
        ranges++
      }else assert.equal(distance,prev[6])
    }
  }
  assert.equal(scales,106176)
  assert.equal(fresh,pack==='classic'?100785:100848)
  assert.equal(formerErrors,pack==='classic'?1374:1411)
  assert.equal(selected,1920)
  assert.equal(ranges,1824)
  console.log(pack,{scales,fresh,selected,ranges,formerErrors})
}
