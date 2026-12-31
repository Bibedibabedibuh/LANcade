const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const out='out/trigger-squad/crates'
fs.mkdirSync(out,{recursive:true})
const exe=process.argv[2]
const server=require('node:child_process').spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
;(async()=>{
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('server timeout')),15000)
    server.stdout.on('data',v=>{
      const m=String(v).match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(m){clearTimeout(timer);resolve(m[0])}
    })
  })
  const b=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await b.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(url)
    const {tacticalMatch,tacticalView}=await import('../app/games/triggerfriends/tactics.mjs')
    const s=tacticalMatch(Array.from({length:12},(_,i)=>({id:'s'+i,avatar:i,name:'Unit'+i,team:i%2})),123,0,{mode:3})
    const player=s.players[1]
    Object.assign(s,{stage:'live',t:1500,until:3000,radio:{t:0,text:'Move out'}})
    Object.assign(player,{x:11.5,y:19.1,a:0})
    const result=await page.evaluate(async state=>{
      const {operation,equipment}=await import('/triggerfriends/operations.js')
      const {fieldReady,weapon}=await import('/triggerfriends/field.js')
      const {spatialScene}=await import('/triggerfriends/spatial.js')
      await fieldReady
      const m=operation(3,0,12),scene=spatialScene(m),canvas=document.createElement('canvas')
      canvas.width=1024;canvas.height=512
      const c=canvas.getContext('2d',{willReadFrequently:true}),opened=m.doors.map(()=>0)
      const changes=[]
      for(const [i,px,tilt] of [[1,64,.411],[4,32,.488],[2,64,.21]]){
        const [x,y]=m.crates[i],top=Math.round(px*(i===4?1.84:1.13)*Math.tan(tilt))
        let last,peak=0
        // Move in whole pixels, keeping the sampled lid in register.
        for(let j=0;j<20;j++){
          const dx=105+7*j,dy=-90+15*j
          const me={x:x-dx/px,y:y-dy/px,alive:true}
          c.setTransform(px,0,0,px,512-me.x*px,256-me.y*px)
          scene.paint(c,me,1024/px,opened,0,null,[],0,[],[],null,tilt)
          const lid=c.getImageData(512+dx-px*3/8,256+dy-top-px*3/8,px*.75,px*.75).data
          if(last){
            let diff=0
            for(let k=0;k<lid.length;k+=4)if(Math.abs(lid[k]-last[k])>24)diff++
            peak=Math.max(peak,diff*4/lid.length)
          }
          last=lid
        }
        changes.push(peak)
      }
      const shots={},actor={...state.players[1],x:17,y:m.beams[0][1]-m.beams[0][3]/2-.57,a:.1}
      const blit=c.drawImage.bind(c),opacity=[]
      c.drawImage=(...args)=>{opacity.push(c.globalAlpha);blit(...args)}
      const paint=(people,bomb)=>{
        c.setTransform(96,0,0,96,512-actor.x*96,256-actor.y*96)
        scene.paint(c,actor,1024/96,opened,0,null,people,10,[],[],bomb,.411)
        return c.getImageData(450,164,124,112).data
      }
      const roof=paint([]),hidden=paint([actor])
      shots.roof=canvas.toDataURL()
      const coveredBomb=paint([],{x:actor.x,y:actor.y,armed:true,seconds:12,pulse:true})
      if(coveredBomb.some((v,i)=>Math.abs(v-roof[i])>3))throw Error('Bomb visible through roof')
      actor.y-=3;paint([actor])
      const contrast=hidden.reduce((n,v,i)=>n+(Math.abs(v-roof[i])>5),0)
      scene.dispose()
      c.resetTransform()
      canvas.width=800;canvas.height=400
      c.fillStyle='#161a13';c.fillRect(0,0,800,400)
      const forms=new Set()
      for(const [i,k] of [11,0,20,2,3,14,4,5,19,9].entries()){
        const x=i%5*160+80,y=i<5?84:280
        c.save();c.translate(x,y);c.scale(116,84);weapon(c,k);c.restore()
        forms.add(c.getImageData(x-70,y-38,140,76).data.join())
        c.fillStyle='#ffeaca';c.font='bold 17px Segoe UI';c.textAlign='center'
        c.fillText(equipment[k].name,x,y+60)
      }
      if(forms.size!==10)throw Error('Duplicate HUD silhouettes')
      shots.weapons=canvas.toDataURL()
      const {tacticalRenderer}=await import('/triggerfriends/squad.js')
      const root=document.createElement('div')
      root.style='width:1536px;height:768px;position:fixed;left:0;top:0'
      document.body.append(root)
      const screen=document.createElement('canvas');root.append(screen)
      const r=tacticalRenderer(screen),prefs={cameraScale:1.9,tilt:.411,gore:0}
      state.planted={x:13.6,y:20.5}
      r.accept(state,'s1',prefs,()=>{})
      for(let j=0;j<90&&screen.dataset.renderer!=='webgl2';j++)await new Promise(resolve=>requestAnimationFrame(resolve))
      const draw=()=>r.draw(state,'s1',performance.now()+20,prefs,.4,false,{x:.75,y:.3},false)
      draw()
      if(screen.dataset.actors!=='3d')throw Error('Missing 3D scene')
      shots.gear=screen.toDataURL()
      const [x,y]=m.crates[0]
      state.zones=[{x,y,k:9,radius:2.55,until:1800}]
      draw()
      shots.cloud=screen.toDataURL()
      const sample=()=>screen.getContext('2d').getImageData(580,375,70,102).data
      const covered=sample()
      state.broken=1;draw()
      const different=sample().reduce((n,v,i)=>n+(Math.abs(v-covered[i])>2),0)
      state.t+=60;draw()
      const movement=sample().reduce((n,v,i)=>n+(Math.abs(v-covered[i])>4),0)
      r.release();root.remove()
      return {changes,opacity,contrast,different,movement,shots}
    },tacticalView(s,player))
    for(const [name,url] of Object.entries(result.shots))fs.writeFileSync(out+'/'+name+'.png',Buffer.from(url.split(',')[1],'base64'))
    delete result.shots
    console.log(result)
    assert.deepEqual(errors,[])
    assert(result.changes.every(v=>v<.02))
    assert.deepEqual(result.opacity.map(v=>Math.round(v*100)),[100,100,30,100,100])
    assert(result.contrast>500)
    assert.equal(result.different,0)
    assert(result.movement>500)
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.kill())
