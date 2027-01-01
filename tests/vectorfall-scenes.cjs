// Offline inspection shots. Only --covers and --world-covers write to the app.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../app/public'),out=path.resolve(__dirname,'../out/vectorfall')
fs.mkdirSync(out,{recursive:true})
async function run(){
  const covers=process.argv.includes('--covers')?'all':process.argv.includes('--world-covers')?'worlds':''
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:960,height:494}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.route('**/*',route=>{
      const {pathname}=new URL(route.request().url())
      if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:960px;height:494px"></canvas></body>'})
      if(/^\/vectorfall\/(vista-[3-7]\.webp|nature\.png)$/.test(pathname))return route.fulfill({path:path.join(root,pathname)})
      if(!/^\/(vectorfall|triggerfriends)\/[\w.-]+\.js$/.test(pathname))return route.abort()
      return route.fulfill({contentType:'text/javascript',path:path.join(root,pathname)})
    })
    await page.goto('http://localhost:4417/')
    const images=await page.evaluate(async covers=>{
      const {scene}=await import('/vectorfall/scene.js'),{course,pilot,travel,sectors}=await import('/vectorfall/rules.js')
      const {Scene}=await import('/triggerfriends/three.module.min.js')
      const canvas=document.querySelector('canvas'),s=scene(canvas),images={}
      if(s.ready&&!await s.ready)throw Error('Missing world artwork')
      let ghosts=0
      const before=Scene.prototype.onBeforeRender
      Scene.prototype.onBeforeRender=function(...args){
        before.apply(this,args)
        this.traverseVisible(o=>{if(o.userData.echo)ghosts++})
      }
      let referencePixels
      const me=pilot({ship:3,profileColor:'#ed3025'},6,{mode:"standard"})
      const r={tempo:100,sector:0,mode:'standard',protect:15,events:true}
      const track=course(31415,r)
      function shot(name,t,options={},mono=false){
        ghosts=0
        s.render({r,t,track,me,prefs:{retro:false},...options})
        const dest=document.createElement('canvas')
        dest.width=960;dest.height=494
        const ctx=dest.getContext('2d')
        if(mono)ctx.filter='grayscale(1)'
        ctx.drawImage(canvas,0,0,960,494)
        if(name==='speed.png')referencePixels=ctx.getImageData(0,0,960,494).data
        if(name==='overlap.png'){
          if(ghosts)throw Error('Overlapping ghost submitted to renderer')
          // Repeated WebGL rasterization may differ on a few edge samples.
          // Bound the total absolute channel error over all 474,240 pixels.
          const pixels=ctx.getImageData(0,0,960,494).data
          let diff=0
          for(let i=0;i<pixels.length;i++)diff+=Math.abs(pixels[i]-referencePixels[i])
          if(diff>128)throw Error('Overlap image error '+diff)
        }
        if(name==='ghosts.png'&&ghosts!==3)throw Error('Expected three visible ghosts, saw '+ghosts)
        images[name]=dest.toDataURL(covers?'image/webp':'image/png',.94).split(',')[1]
      }
      if(covers){
        const approach=[90,90,90,290,122,122,122,122]
        for(let n=covers==='worlds'?3:0;n<sectors.length;n++){
          r.sector=n
          shot('vectorfall/'+n+'.webp',approach[n],{track:course(31415,r)})
        }
        if(covers==='all'){
          r.sector=0
          shot('vectorfallArt.webp',210,{track:course(31415,r),preview:true,poster:true})
        }
      }else{
        const board=document.createElement('canvas'),ctx=board.getContext('2d')
        board.width=1200;board.height=1200
        const {ships}=await import('/vectorfall/rules.js')
        for(let i=0;i<12;i++){
          const x=i%3*400,y=Math.floor(i/3)*300
          s.render({r,t:211,track,me:pilot({ship:i},i,r),prefs:{retro:false,quality:2},preview:true})
          ctx.drawImage(canvas,canvas.width/6,canvas.height*.08,canvas.width*2/3,canvas.height*.79,x,y,400,246)
          ctx.fillStyle='#18202a';ctx.fillRect(x,y+246,400,54)
          ctx.fillStyle='#ffcb31';ctx.font='bold 21px Arial';ctx.fillText(String(i+1).padStart(2,'0'),x+18,y+281)
          ctx.fillStyle='#f0eee3';ctx.fillText(ships[i],x+62,y+281)
        }
        images['gliders.png']=board.toDataURL().split(',')[1]
        shot('start.png',0)
        shot('pads.png',155)
        shot('blast.png',180,{me:{...me,exit:171,flash:191,impact:0,cause:0,brokenGate:171}})
        const hit={...me,crash:{at:171,side:-1},brokenGate:171,shift:-7,flash:191,impact:0,immune:246,hits:1,shield:0}
        for(const age of [8,17,39])shot('panel-'+age+'.png',171+age,{me:hit})
        const airborne=Array.from({length:12},(_,i)=>track(i)).flatMap(b=>b.gates).find(g=>g.highCell&&!track(g.i).fork)
        if(!airborne)throw Error('Missing airborne pickup')
        shot('air-cell.png',airborne.tick-17,{me:{...me,x:airborne.pick,to:airborne.pick}})
        shot('impact.png',176,{me:{...me,flash:191,impact:0,immune:246,hits:1,shield:0}})
        shot('jump.png',400,{me:{...me,air:7}})
        for(let t=632;t<641;t++)s.render({r,track,t,me:{...me,low:t>=635}})
        shot('duck.png',641,{me:{...me,low:true}})
        const gap=Array.from({length:26},(_,i)=>track(i+2)).flatMap(b=>b.gates)
          .find(g=>g.end-g.start>=32&&!track(g.i).fork)
        let lip=gap.tick
        while(travel(lip-1,r).d>=gap.start)lip--
        const falling={...me,exit:lip,cause:gap.k,pitEnd:gap.end,flash:lip+20,impact:gap.k}
        for(const age of [0,16,29,40])shot('fall-'+age+'.png',lip+age,{me:falling})
        shot('chasm-approach.png',gap.tick-22)
        const fastGap=Array.from({length:20},(_,i)=>track(i+28)).flatMap(b=>b.gates)
          .find(g=>g.v===720&&g.start!=null&&!track(g.i).fork)
        shot('chasm-fast.png',fastGap.tick-20,{reduced:true,prefs:{quality:1,retro:false}})
        shot('chasm.png',gap.tick-10,{me:{...me,air:9}})
        for(let t=154;t<166;t++)s.render({r,track,t,me:{...me,x:.5,to:1,sweep:.5}})
        shot('steer.png',166,{me:{...me,x:.5,to:1,sweep:.5}})

        shot('bridge.png',394)
        shot('day.png',528)
        for(let i=3;i<40;i++){
          const block=track(i)
          if(block.fork){
            shot('fork.png',block.base+112,{me:{...me,branch:-1,x:-.5,to:-.5}})
            break
          }
        }
        shot('tunnel.png',638)
        shot('exit.png',743)
        const tick=20160+126
        if(travel(tick,r).v!==720)throw Error('wrong speed')
        for(const [i,name] of ['metro','furnace','core'].entries()){
          const rules={...r,sector:i}
          shot(name+'.png',91,{r:rules,track:course(31415,rules)})
        }
        r.sector=2
        // Compare identical track buffers. Rebuilding the entire course
        // between shots can introduce subpixel differences at section seams.
        const reference=course(31415,r)
        shot('speed.png',tick,{track:reference})
        shot('gray.png',tick,{track:reference},true)
        const others=Array.from({length:11},(_,slot)=>pilot({ship:slot},slot,r))
        shot('overlap.png',tick,{track:reference,others})
        shot('low.png',tick,{track:course(31415,r),reduced:true,prefs:{quality:1,bank:false}})
        const pack=[-1,1,-1].map((x,i)=>({...pilot({ship:i},i,r),x,to:x,air:i===2?18:0}))
        const field=course(31415,r)
        for(let t=tick-14;t<tick;t++)s.render({r,t,track:field,me,others:pack})
        shot('ghosts.png',tick,{track:field,others:pack})
        const longRun=course(4815,r)
        for(let i=0;i<60;i++){
          const b=longRun(i)
          const pilotView={...me,slot:i%12,ship:i%12,x:(b.n-1)/2,to:(b.n-1)/2,branch:b.fork?1:0}
          s.render({r,t:b.base+310,track:longRun,me:pilotView,prefs:{quality:i%3}})
          s.render({r,t:b.base+681,track:longRun,me:pilotView,prefs:{quality:i%3}})
        }
        if(canvas.getContext('webgl2').isContextLost())throw Error('WebGL context lost')
      }
      s.close()
      return images
    },covers)
    assert.deepEqual(errors,[])
    for(const [name,data] of Object.entries(images)){
      const buffer=Buffer.from(data,'base64')
      assert.ok(buffer.length>10000,name)
      fs.writeFileSync(path.join(covers?root:out,name),buffer)
      console.log(name,buffer.length)
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
