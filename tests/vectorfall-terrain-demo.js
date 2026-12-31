// Appended only to the two offline versions of scene.js by the gallery builder.
import {pilot,course} from './rules.js'
export function tour(canvas){
  const renderer=scene(canvas)
  let sector,track,r,me
  return (at,velocity,sec,quality,t)=>{
    if(sector!==sec){
      sector=sec
      r={tempo:100,sector,mode:'solo',protect:0,events:false}
      const base=course(31415,r)
      track=i=>({...base(i),n:3,sector,fork:false,event:-1,gates:[]})
      me=pilot({ship:3,profileColor:'#ea2c21'},6,r)
    }
    renderer.render({t,at,velocity,r,me,track,prefs:{quality,retro:false}})
  }
}
export function terrain(){
  const world=new T.Scene(),map=atlas(),kit=hardware(world,map,false),models=machinery(kit,world)
  const stage=new T.Group(),material=boxMaterial(map),panels=surface(map)
  const relief=weatherAtlas(map.image),ground=groundShadows(panels)
  const lights=beacons(world,panels,material,{map,opacity:1})
  const grade=palette(panels,material,relief,false)
  const piece=section(stage,panels,material,models),effects=boxes(stage,material,200,true)
  const animate=typeof districtMotion==='function'?districtMotion(effects.put,lights):null
  world.add(stage)
  let key,path,model
  return (start,sector,t)=>{
    if(key!==start+sector){
      key=start+sector
      const block={n:3,sector,event:-1,prev:3,next:3,fork:false}
      path={exhibit:true,band:()=>block,width:()=>6,roads:()=>[0],gap:()=>0,gates:[]}
      piece.build(start,path,1)
      stage.position.set(-cx(start),-cy(start),start)
      const mid=start+28
      model={world,center:new T.Vector3(cx(mid)-cx(start),cy(mid)-cy(start)+(sector===0?6:3),-28),radius:sector===0?38:33}
      grade(sector,sector,1,2)
      kit.daylight(sector,sector,1,2,0)
    }
    models.begin(start,cx(start),cy(start),t,false,false)
    lights.begin(start,cx(start),cy(start),false)
    effects.mesh.count=0
    piece.show(true,null)
    if(animate)animate(path,start,t,false,false,null,start+64)
    effects.finish();models.finish();lights.finish()
    return model
  }
}
