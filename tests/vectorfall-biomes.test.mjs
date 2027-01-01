import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../app/public/triggerfriends/three.module.min.js'
import {section,boxMaterial} from '../app/public/vectorfall/route.js'
import {natural} from '../app/public/vectorfall/art.js'
import {thresholds} from '../app/public/vectorfall/stream.js'

const pathFor=sector=>({gates:[],band:()=>({sector,fork:false,n:4}),width:()=>8,gap:()=>0,roads:()=>[0]})
function fixture(){
  const stage=new T.Group()
  const pool=section(stage,new T.MeshBasicMaterial(),boxMaterial(null),{place(){}})
  const geom=stage.children[1].geometry
  return (z,sector,detail,lite)=>{
    pool.build(z,pathFor(sector),detail,lite)
    const {vfCast,vfFloor,position}=geom.attributes
    const faces=[]
    for(let i=0;i<geom.drawRange.count/6*4;i+=4){
      if(vfCast.getW(i)>=0)continue
      const tile=natural.ice-1-vfCast.getW(i)
      assert.ok(tile>=natural.ice&&tile<=natural.reef)
      for(let k=i;k<i+4;k++){
        assert.ok(vfFloor.getW(k)<=0,'nature cannot receive a lane warning')
        assert.ok(vfCast.getX(k)>=0&&vfCast.getX(k)<=1)
        assert.ok(vfCast.getY(k)>=0&&vfCast.getY(k)<=1)
      }
      faces.push({tile,bottom:vfCast.getY(i),top:vfCast.getY(i+2),at:vfCast.getZ(i),points:Array.from(position.array.slice(i*3,i*3+12))})
    }
    return faces
  }
}
test('Both rendering paths preserve the same material IDs and terrain after recycling',()=>{
  const read=fixture()
  for(const lite of [false,true]){
    const found=new Set()
    for(const sector of [3,4,5,6,7]){
      assert.deepEqual(thresholds(pathFor(sector),0,lite),[10,91])
      const near=read(0,sector,1,lite)
      for(const face of near)found.add(face.tile)
      read(64,sector,0,lite)
      read(128,sector,-1,lite)
      assert.deepEqual(near,read(0,sector,1,lite))
    }
    assert.deepEqual(found,new Set(Object.values(natural)))
  }
})
test('Erosion shares exact endpoints across the LOD boundary',()=>{
  const read=fixture()
  for(const sector of [3,5]){
    const id=sector===3?natural.ice:natural.rock
    const edge=(start,z,detail)=>{
      const faces=read(start,sector,detail,true).filter(f=>f.tile===id&&f.at===z)
      // Independent outcrops can precede the continuous eight strata.
      const first=faces.findIndex(f=>f.bottom===0&&Math.abs(f.top-.18)<1e-6)
      assert.ok(first>=0)
      const layers=faces.slice(first,first+8)
      for(let i=1;i<8;i++)assert.equal(layers[i-1].top,layers[i].bottom)
      return layers.map(f=>f.points)
    }
    const a=edge(64,124,1),b=edge(128,132,-1)
    assert.equal(a.length,8)
    assert.equal(b.length,8)
    for(let i=0;i<8;i++){
      assert.deepEqual(a[i].slice(3,6),b[i].slice(0,3))
      assert.deepEqual(a[i].slice(6,9),b[i].slice(9,12))
    }
  }
})
test('Offline art fits the additional 16 MiB texture budget',()=>{
  const bytes=file=>readFileSync(new URL('../app/public/vectorfall/'+file,import.meta.url))
  const atlas=bytes('nature.png')
  assert.deepEqual([atlas.readUInt32BE(16),atlas.readUInt32BE(20)],[1024,1024])
  for(let i=3;i<=7;i++)assert.equal(bytes('vista-'+i+'.webp').toString('ascii',8,12),'WEBP')
  const estimate=4*(1024*1024*4/3+5*256*512+1024*640)
  assert.ok(estimate<16*1024*1024)
})
