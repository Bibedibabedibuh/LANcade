const assert=require('node:assert/strict')
const fs=require('node:fs')

// Run via KART_OBSTACLES=1 node tests/kart95-browser.cjs runtime/LANcade.exe.
// Observe the sprite commands after projection, depth sorting and culling.
// Preserve the entire course, especially the groups outside the current zone.
module.exports=async function sweep(frame){
  const {installPacks}=await import('../app/games/kart95/packs.mjs')
  const {makeRace}=await import('../app/games/kart95/race.mjs')
  const {tracks}=await import('../app/public/kart95/track.js')
  installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
  assert.equal(tracks.length,92)
  const rows=[]
  for(const [index,track] of tracks.entries()){
    for(const mirror of [false,true]){
      const mode=track.arena?'arena':'race'
      const swimmers=track.fish?makeRace([{id:1,driver:0,profile:0,online:true}],
        {track:index,mode,preset:'custom',mirror,cc:1,laps:1,enabled:0}).swimmers:null
      const result=await frame.evaluate(async({index,mirror,mode,swimmers})=>{
        const {course}=await import('./track.js')
        const {view,artImage}=await import('./view.js')
        const road=course(index,mirror,mode),art=road.art
        let el=document.querySelector('#obstacleTest')
        if(!el){
          el=document.createElement('canvas')
          el.id='obstacleTest'
          el.style.cssText='position:fixed;left:0;top:0;width:320px;height:180px;pointer-events:none'
          document.body.append(el)
        }
        const keys=['ground','background','sprites','pipeArt','obstacleArt','fishArt','propArt','panelArt','coinArt','blockArt']
        await Promise.all(keys.filter(k=>art[k]).map(k=>artImage(art[k]).decode()))
        const render=view(el,road,0)
        const ctx=el.getContext('2d'),paint=ctx.drawImage
        const src=art.propArt||art.fishArt||art.obstacleArt||art.pipeArt||art.sprites
        const missing=[]
        let draws=0,seen=false,depth,expected,positions=null,seams=0,samples=0,inView=0
        ctx.drawImage=function(img,...args){
          if(src&&img.src&&img.src.endsWith(src)&&args.length===8&&this.globalAlpha>0){
            const m=this.getTransform()
            // Camera yaw zero. Axial depth fixes the scale. The lateral
            // coordinate at the optical centre identifies the intended object.
            if(positions)positions.push({x:m.e,z:480/Math.abs(m.a)})
            else if(Math.abs(m.e-el.width/2)<.01&&Math.abs(Math.abs(m.a)-2*240/depth)<.01&&
              (expected.frame==null||args[0]===(expected.frame%8)*64&&args[1]===(expected.frame>>3)*64))seen=true
          }
          return paint.call(this,img,...args)
        }
        const focus={...road.nodes[0],sector:0,pipeSector:0,objectGroup:0}
        const state={settings:{preset:'custom',mode},players:[],available:'',objects:[],tick:300,swimmers}
        const props=road.propsAt?.(state.tick)
        const targets=props?props.filter(o=>!o.hidden):swimmers?Object.values(swimmers).flat():art.objectType===1?[]:road.obstacles
        try{
          for(const [i,o] of targets.entries()){
            for(depth of [125,32]){
              expected=o;seen=false
              // Deliberately keep the focus outside this group.
              focus.pipeSector=focus.sector=(Math.floor(i/4)+1)%Math.max(1,Math.ceil(targets.length/4))
              focus.objectGroup=focus.pipeSector*4
              state.shot={x:o.x-depth,y:o.y,yaw:0,height:8+(o.lift||0),vanish:90,fx:240,f:240}
              render(state,focus,.5,5000)
              draws++
              if(targets.length&&!seen)missing.push({i,depth})
            }
          }
          // Also drive the route with its real zone changes. Sample both
          // sides of every cut, plus twelve headings on every course.
          const route=road.nodes,zone={zone:0}
          const legs=route.map(p=>{
            Object.assign(zone,p)
            road.updateZone?.(zone)
            const pipeSector=road.pipeSector?.(zone.zone)||0
            const objectGroup=road.groupAt?.(zone.zone)||0
            let sector=art.fish?.cuts.filter(c=>c<=zone.zone).length||0
            if(!swimmers?.[sector])sector=0
            return {pipeSector,objectGroup,sector}
          })
          const stops=new Set(Array.from({length:12},(_,i)=>Math.floor(i*route.length/12)))
          for(const [i,a] of legs.entries()){
            const prev=(i+legs.length-1)%legs.length,b=legs[prev]
            if(a.pipeSector===b.pipeSector&&a.objectGroup===b.objectGroup&&a.sector===b.sector)continue
            stops.add(prev);stops.add(i);seams++
          }
          for(const i of [...stops].sort((a,b)=>a-b)){
            positions=[]
            const n=route[i],cos=Math.cos(n.dir),sin=Math.sin(n.dir)
            Object.assign(focus,n,legs[i])
            const x=n.x-24.8*cos,y=n.y-24.8*sin
            state.shot={x,y,yaw:n.dir,height:7,vanish:54,fx:240,f:240}
            render(state,focus,.5,5000)
            samples++
            for(const [slot,o] of targets.entries()){
              const z=(o.x-x)*cos+(o.y-y)*sin
              const u=240+240*((o.y-y)*cos-(o.x-x)*sin)/z
              if(z<12||z>415||u<1||u>479)continue
              inView++
              if(!positions.some(p=>Math.abs(p.x-2*u)<.01&&Math.abs(p.z-z)<.01))missing.push({slot,i,z})
            }
          }
        }finally{ctx.drawImage=paint}
        return {index,name:art.name,key:art.key,mirror,mode,renderer:el.dataset.renderer,targets:targets.length,draws,samples,seams,inView,missing}
      },{index,mirror,mode,swimmers})
      rows.push(result)
      if(result.missing.length)console.error(result)
    }
    if(index%8===7||index===tracks.length-1){
      console.log(rows.length+' layouts, '+rows.reduce((n,r)=>n+r.draws+r.samples,0)+' camera checks')
      fs.writeFileSync('out/kart95-obstacle-sweep.json',JSON.stringify(rows,null,2))
    }
  }
  assert.equal(rows.length,184)
  assert.ok(rows.every(r=>r.renderer==='webgl2'||r.renderer==='software'))
  assert.deepEqual(rows.filter(r=>r.missing.length),[])
}
