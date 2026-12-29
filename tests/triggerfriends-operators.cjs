const assert=require('node:assert/strict')
const fs=require('node:fs'),{chromium}=require('playwright')
fs.mkdirSync('out/trigger-squad',{recursive:true})
const server=require('node:child_process').spawn(process.execPath,['app/server.mjs','--test'],{windowsHide:true})
;(async()=>{
 const url=await new Promise(r=>server.stdout.on('data',v=>{const m=String(v).match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)r(m[0])}))
 const {tacticalMatch,tacticalView}=await import('../app/games/triggerfriends/tactics.mjs')
 const {fits,solids}=await import('../app/public/triggerfriends/rules.js')
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const page=await b.newPage({viewport:{width:1600,height:800}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||e.text().includes('Trigger Squad 3D'))errors.push(e.text())})
 await page.goto(url)
 const assets=await page.evaluate(async()=>{
   const T=await import('/triggerfriends/three.module.min.js')
   const {company,casualties}=await import('/triggerfriends/operators.js')
   const {equipment}=await import('/triggerfriends/operations.js')
   const renderer=new T.WebGLRenderer({antialias:true})
   renderer.setSize(360,300)
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.62,1.62,1.35,-1.35,.1,80)
   camera.position.set(1,5,10);camera.lookAt(.15,.88,0)
   const lamp=new T.DirectionalLight(0xffefd7,3.2);lamp.position.set(-5,8,7)
   scene.background=new T.Color(0x304355)
   scene.add(lamp,new T.HemisphereLight(0xf1fbff,0xd4bcb6,1.75))
   const group=company(scene),frame={x:-3,y:-3,w:6,h:6}
   const board=document.createElement('canvas'),p=board.getContext('2d')
   const list=equipment.filter(v=>v.mag||[8,9,10,21].includes(v.id))
   board.width=1800;board.height=1360
   function render(actor,t){
     group.update(frame,[{x:-.43,y:-.54,a:.42,role:0,id:'a',avatar:0,weapon:4,...actor}],t)
     renderer.render(scene,camera)
   }
   const hashes=new Set()
   for(const [i,w] of list.entries()){
     const x=i%5*360,y=Math.floor(i/5)*340
     render({weapon:w.id},61)
     p.drawImage(renderer.domElement,x,y,359,299)
     p.fillStyle='#192832';p.fillRect(x,y+299,359,41)
     p.fillStyle='#e7eae9';p.textAlign='center';p.font='bold 20px Segoe UI'
     p.fillText(w.name,x+180,y+325)
     const pixels=p.getImageData(x+171,y+65,160,119).data.join()
     if(hashes.has(pixels))throw Error('Indistinguishable 3D weapon '+w.name)
     hashes.add(pixels)
   }
   if(hashes.size!==list.length)throw Error('Indistinguishable 3D weapons')
   const strip=document.createElement('canvas'),ctx=strip.getContext('2d')
   strip.width=1440;strip.height=1800
   for(const [row,states] of [
     [0,[0,.36,.78,1.17].map(x=>({x:x-.43,walk:true,stride:0}))],
     [1,[0,1,3,7].map(age=>({fired:100-age}))],
     [2,[115,81,48,1].map(left=>({loading:100+left}))],
     ...[0,1,2].map(fallStyle=>[3+fallStyle,[1,14,25,50].map(age=>({deadAt:100-age,fallStyle,x:0,y:-.54*Math.max(0,1-age/32)}))])
   ]){
     const frames=new Set()
     for(const [j,actor] of states.entries()){
       render(actor,100)
       ctx.drawImage(renderer.domElement,j*360,row*300,358,298)
       frames.add(ctx.getImageData(j*360,row*300,358,298).data.join())
     }
     if(frames.size<3)throw Error('Static motion '+row)
   }
   const finalPoses=new Set([3,4,5].map(i=>ctx.getImageData(1080,i*300,358,298).data.join()))
   if(finalPoses.size!==3)throw Error('Collapse poses must differ')
   const uniforms=document.createElement('canvas'),u=uniforms.getContext('2d')
   uniforms.width=2160;uniforms.height=600
   const kits=new Set()
   for(let role=0;role<2;role++)for(let model=0;model<6;model++){
     render({role,model,weapon:role?14:4},135)
     u.drawImage(renderer.domElement,model*360,role*300,359,299)
     kits.add(u.getImageData(model*360+40,role*300+12,124,145).data.join())
   }
   if(kits.size!==12)throw Error('Repeated kit')
   const hostages=document.createElement('canvas'),h=hostages.getContext('2d')
   hostages.width=1440;hostages.height=300
   const samples=new Set()
   for(let j=0;j<4;j++){
     render({civilian:true,model:j%2,moving:j>=2,id:'civil'+j},135)
     h.drawImage(renderer.domElement,j*360,0,359,299)
     samples.add(h.getImageData(j*360,0,359,299).data.join())
   }
   if(samples.size!==4)throw Error('Hostages or escort poses indistinguishable')
   const actions=document.createElement('canvas'),ac=actions.getContext('2d')
   const rows=[
     ['Anlegen',4,[0,.33,.67,1].map(zoom=>({zoom:zoom>0,t:100+zoom*9}))],
     ['Hocke',14,[0,1.5,3,9].map(n=>({crouch:n>0,t:100+n}))],
     ['Wechsel',4,[0,1,6,13].map(n=>({weapon:n?4:1,t:100+n}))],
     ['Pumpgriff',3,[0,6,15,28].map(n=>({fired:100,t:100+n}))],
     ['Verschluss',17,[0,14,25,42].map(n=>({fired:100,t:100+n}))],
     ['Gurtkasten',19,[1,83,133,253].map(n=>({loading:370,t:100+n}))],
     ['Messer',20,[0,5,11,18].map(n=>({fired:100,t:100+n}))]
   ]
   actions.width=1440;actions.height=rows.length*324
   for(const [i,[title,weapon,states]] of rows.entries()){
     const samples=new Set()
     for(const [j,actor] of states.entries()){
       render({id:'demo'+i,weapon,...actor},actor.t)
       ac.drawImage(renderer.domElement,j*360,i*324,359,299)
       samples.add(ac.getImageData(j*360,i*324,359,299).data.join())
     }
     if(samples.size<3)throw Error('Pose did not change '+title)
     ac.fillStyle='#192832';ac.fillRect(0,i*324+299,1440,25)
     ac.fillStyle='#e7eae9';ac.textAlign='center';ac.font='bold 17px Segoe UI'
     ac.fillText(title,720,i*324+318)
   }
   const {bloodEffects}=await import('/triggerfriends/blood.js')
   const {fxReady}=await import('/triggerfriends/effects.js')
   await fxReady
   const fx=bloodEffects(),classic=bloodEffects()
   const bloodBoard=document.createElement('canvas'),panel=bloodBoard.getContext('2d')
   const test=document.createElement('canvas'),bloodCtx=test.getContext('2d',{willReadFrequently:true})
   bloodBoard.width=768;bloodBoard.height=576
   test.width=test.height=256
   bloodCtx.translate(128,128);bloodCtx.scale(36,36)
   panel.fillStyle='#192327';panel.fillRect(0,0,768,576)
   panel.font='bold 17px sans-serif';panel.textAlign='center'
   const clear=()=>bloodCtx.clearRect(-4,-4,8,8)
   function coverage(x=0){
     const data=bloodCtx.getImageData(x,0,256-x,256).data
     let sum=0
     for(let i=3;i<data.length;i+=4)sum+=data[i]
     return sum
   }
   const impact={id:41,x:0,y:0,t:0,type:'out'}
   for(let row=0;row<2;row++){
     let previous=0
     for(let gore=0;gore<3;gore++){
       clear()
       const blood=row?classic:fx
       blood.add(impact,[],gore)
       blood.draw(bloodCtx,33,gore,-4,-4,8,8,{players:[],broken:0},[])
       const sum=coverage()
       if(gore?sum<=previous:sum!==0)throw Error('Blood coverage '+[row,gore,previous,sum])
       previous=sum
       panel.fillStyle='#8c8b7e';panel.fillRect(256*gore+2,row*288+32,252,252)
       panel.drawImage(test,256*gore,row*288+31)
       panel.fillStyle='#f9e5bc'
       panel.fillText((row?'Arcade':'DE / CS')+' · '+['Keins','Normal','Lächerlich viel'][gore],128+256*gore,23+row*288)
     }
     clear()
     for(const gore of [0,2]){
       ;(row?classic:fx).draw(bloodCtx,35,gore,-4,-4,8,8,{players:[],broken:0},[])
       if(coverage())throw Error('Stale blood after toggle')
     }
   }
   const pellets=bloodEffects()
   for(let id=1;id<=8;id++)pellets.add({...impact,id,type:'hit'},[],2)
   let particles=0
   pellets.airborne(1,()=>particles++)
   if(particles!==28)throw Error('One impact texture per pellet fan')
   pellets.add(impact,[],2)
   particles=0
   pellets.airborne(1,()=>particles++)
   if(particles!==39)throw Error('Lost fatal pellet impact')
   fx.add(impact,[{l:.35,r:.85,t:-10,b:10}],2)
   const drops=[]
   fx.airborne(2,(x,y,z)=>drops.push({x,y,z}))
   if(!drops.length||drops.some(d=>d.x>.35||d.z<1))throw Error('Missing airborne impact')
   fx.draw(bloodCtx,33,2,-4,-4,8,8)
   if(!coverage()||coverage(143))throw Error('Stain crosses wall')
   clear()
   fx.draw(bloodCtx,1081,2,-4,-4,8,8)
   if(!coverage()||coverage(143))throw Error('Lost or unclipped round stain')
   fx.reset();clear()
   for(const gore of [1,2]){
     const sim=bloodEffects()
     sim.add({...impact,type:'hit'},[],gore)
     sim.draw(bloodCtx,2,gore,-4,-4,8,8)
     if(coverage())throw Error('Spray landed before falling')
     sim.draw(bloodCtx,34,gore,-4,-4,8,8)
     const landed=coverage()
     if(!landed)throw Error('Missing landed droplets')
     sim.airborne(34,()=>{throw Error('A landed droplet remained airborne')})
     for(let i=0;i<60;i++)sim.add({...impact,type:'hit',x:20,t:60+i,id:i+100},[],gore)
     clear();sim.draw(bloodCtx,200,gore,16,-4,8,8)
     clear();sim.draw(bloodCtx,7200,gore,-4,-4,8,8)
     if(coverage()!==landed)throw Error('Old stain lost on return to the impact site')
     sim.reset();clear();sim.draw(bloodCtx,7201,gore,-4,-4,8,8)
     if(coverage()||sim.active(gore))throw Error('Previous round visible')
   }
   // In tactical mode the same pool can transfer blood to shoes, but
   // neither unseen players nor a level change may leave a new trail.
   for(const gore of [0,1,2]){
     const sim=bloodEffects(),p={id:'shoe',x:0,y:0,alive:true},state={players:[p],broken:0}
     sim.add(impact,[],gore)
     let pieces=0
     const draw=bloodCtx.drawImage.bind(bloodCtx)
     bloodCtx.drawImage=(tile,...args)=>{if(tile.width<=80&&tile.height<=80)pieces++;draw(tile,...args)}
     for(let t=0;t<=60;t++){
       clear();p.x=t*.095
       sim.draw(bloodCtx,t,gore,-4,-4,8,8,state,[])
     }
     bloodCtx.drawImage=draw
     if((pieces>0)!==(gore===2))throw Error('Debris level '+gore)
     // After the particles expire, inspect the trail outside the stain.
     clear();p.x=3.55
     sim.draw(bloodCtx,190,gore,-4,-4,8,8,state,[])
     if((coverage(245)>0)!==(gore===2))throw Error('Shoe prints level '+gore)
     clear();sim.draw(bloodCtx,191,0,-4,-4,8,8,state,[])
     if(coverage()||sim.active(0))throw Error('Effects survived reset')
   }
   const infected=document.createElement('canvas'),ic=infected.getContext('2d')
   infected.width=1440;infected.height=900
   for(let i=0;i<12;i++){
     render({id:'z'+i,avatar:i,role:i%2,model:Math.floor(i/2),infected:true,weapon:undefined,walk:true,bite:i%3===1?150:0},120)
     ic.drawImage(renderer.domElement,i%4*360,Math.floor(i/4)*300,359,299)
   }
   const dead=casualties(),a={seed:1,players:[{id:'a',x:3,y:7,alive:true,deaths:0}],events:[],t:60}
   const hidden={...a,t:61,players:[{id:'a',deaths:0}]}
   dead.accept(a,hidden)
   if(dead.list.length)throw Error('Leaving view must not trigger death')
   dead.accept(a,{...hidden,players:[{id:'a',deaths:1}],events:[{type:'out',t:61,x:3,y:7}]})
   if(dead.list.length!==1)throw Error('Missing fall')
   dead.accept(hidden,{...a,t:177})
   if(dead.list.length)throw Error('Respawn must clear death')
   group.dispose();renderer.dispose();renderer.forceContextLoss()
   return {infected:infected.toDataURL(),blood:bloodBoard.toDataURL(),actions:actions.toDataURL(),hostages:hostages.toDataURL(),weapons:board.toDataURL(),poses:strip.toDataURL(),kits:uniforms.toDataURL()}
 })
 for(const [name,img] of Object.entries(assets))fs.writeFileSync('out/trigger-squad/'+name+'-3D.png',Buffer.from(img.split(',')[1],'base64'))
 console.log('PASS 12 kits, 20 3D items, walk, recoil, reload, 3 falls, visibility, debris, tracks and effect reset')
 if(process.env.HTF_ASSETS_ONLY)return
 const arcade=await page.evaluate(async()=>{
    const {renderer,ready}=await import('/triggerfriends/board.js')
    await ready
    const root=document.createElement('div')
    root.style='width:1600px;height:800px;position:fixed;left:0;top:0'
    document.body.append(root)
    const c=document.createElement('canvas');root.append(c)
    const r=renderer(c),prefs={sound:0,gore:2}
    const ctx=c.getContext('2d'),drawImage=ctx.drawImage
    let surface,floor
    ctx.drawImage=function(image,...args){
      if(image instanceof HTMLCanvasElement){
        if(args.length===8&&image.width>2000)floor=image
        if(image.width===c.width&&image.height===c.height)surface=image
      }
      return drawImage.call(this,image,...args)
    }
    const result=[]
    for(const mode of [0,1,2])for(let arena=0;arena<10;arena++){
      for(let j=0;j<3;j++){
        const s={mode,seed:1+arena+10*mode,arena,t:100+j,broken:0,open:0,events:[[1,100,'out',18,12,0,.1]],shots:[],pads:[],teamPlay:mode===1}
        s.players=Array.from({length:12},(_,i)=>({id:'s'+i,avatar:i,hp:100,alive:true,x:18+i%4*3+.07*j,y:12+Math.floor(i/4)*4,a:i*.51,k:i%10,hit:-99,shot:i*2+100,walk:true,name:'Player'+i,shield:0,slide:0,team:i%2}))
        if(mode===2)s.zombies=Array.from({length:16},(_,i)=>({id:'z'+i,avatar:i%12,hp:50,maxHP:100,x:20+i%4*4,y:9+Math.floor(i/4)*3.9,a:2.6,walk:true}))
        r.accept(s,null,prefs,()=>{})
        if(j===0&&floor?.width)throw Error('Stale arcade floor after map change')
        r.draw(s,null,r.prepare(s,null,j*16.667),prefs,0,false,null)
        if(c.dataset.actors!=='3d')throw Error('Missing arcade 3D pass')
        if(j===2&&arena===0){
          surface.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
          r.draw(s,null,r.prepare(s,null,50),prefs,0,false,null)
          if(c.dataset.renderer!=='2d'||!floor?.width)throw Error('Missing arcade 2D floor')
          const cached=floor
          r.draw(s,null,r.prepare(s,null,67),prefs,0,false,null)
          if(floor!==cached)throw Error('Arcade fallback rebuilt every frame')
        }
      }
      result.push(mode+"/"+arena)
    }
    r.release();root.remove()
    return result
 })
 console.log('PASS 12 players in modes',arcade)
 const reports=[]
 for(const mode of [3,4])for(let index=0;index<5;index++){
   const s=tacticalMatch(Array.from({length:12},(_,i)=>({id:'s'+i,avatar:i,name:'Unit'+i,team:i%2})),123,index,{mode})
   s.t=300;s.stage='live';s.until=4800;s.radio={t:0,text:'Move out'}
   const state=tacticalView(s,null)
   const viewer=tacticalView(s,s.players[5])
   state.players[5]=viewer.players[5]
   state.watching=viewer.watching
   // Every path is inside the narrowest scoped frame and clear of buildings.
   const positions=[]
   for(let y=6;y<s.map.H-5&&!positions.length;y+=2)for(let x=11;x<s.map.W-10;x+=2){
     const seats=[]
     for(let dy=-3;dy<=3;dy+=3)for(let dx=-9;dx<=9;dx+=3){
       if(fits(s.blocks,x+dx,y+dy,1.18)&&fits(s.blocks,x+dx,y+dy+1,1))
         seats.push({x:x+dx,y:y+dy})
     }
     const focus=seats.findIndex(p=>p.x===x&&p.y===y)
     if(focus<0||seats.length<12)continue
     const [center]=seats.splice(focus,1)
     seats.splice(5,0,center)
     positions.push(...seats.slice(0,12));break
   }
   assert.equal(positions.length,12,s.map.name)
   state.players.forEach((p,i)=>Object.assign(p,positions[i]))
   const report=await page.evaluate(async state=>{
     const {tacticalRenderer}=await import('/triggerfriends/squad.js')
     const root=document.createElement('div')
     root.style='width:1600px;height:800px;position:fixed;left:0;top:0'
     document.body.append(root)
     const c=document.createElement('canvas');root.append(c)
     const r=tacticalRenderer(c),prefs={sound:0,gore:2},id='s5',sound=()=>{}
     r.accept(state,id,prefs,sound)
     for(let i=0;i<200&&c.dataset.renderer!=='webgl2';i++)await new Promise(r=>setTimeout(r,25))
     const samples=[]
     let prev
     for(let j=0;j<390;j++){
       const now=await new Promise(requestAnimationFrame)
       const t=state.t+j
       const players=state.players.map((p,i)=>{
         const a=t*.041+i
         return {...p,x:p.x+.8*Math.cos(a),y:p.y+.8*Math.sin(a),moving:true,stride:a+1.57,
           a,weapon:[14,4,3,17][(i+Math.floor((j+7*i)/120))%4],crouch:(i+j)%105<24,zoom:(i+j)%135<50,
           fired:t-(j+7*i)%47,loading:i%3===0?t+116-j%116:0}
       })
       const next={...state,t,players,events:[{id:2*j+1,t,type:'shot',x:players[2].x,y:players[2].y,k:3}]}
       if(j%6===0){
         const target=players[(j/6+Math.floor(j/24))%12]
         next.events.push({id:2*j+2,t,type:j%24===0?'out':'hit',x:target.x,y:target.y,k:3})
       }
       r.accept(next,id,prefs,sound);r.draw(next,id,now+18,prefs,t*.041,false,null,false)
       if(c.dataset.actors!=='3d')throw Error('3D actor pass missing')
       if(j>=30)samples.push(now-prev)
       prev=now
     }
     samples.sort((a,b)=>a-b)
     const result={mode:state.mode,actors:12,frames:samples.length,ms:Math.round(samples.reduce((a,b)=>a+b,0)),
       p95:+samples[Math.floor(samples.length*.95)].toFixed(2),max:+samples.at(-1).toFixed(2)}
     result.fps=+(result.frames*1000/result.ms).toFixed(1)
     // Capture outside the measured interval so PNG encoding cannot
     // introduce an artificial slow frame.
     if(state.arena===0)result.image=c.toDataURL()
     r.release();root.remove()
     return result
   },state)
   if(report.image){
     fs.writeFileSync('out/trigger-squad/'+(mode===3?'DE':'CS')+'-12-Effekte.png',Buffer.from(report.image.split(',')[1],'base64'))
     delete report.image
   }
   report.name=s.map.name
   reports.push(report)
   console.log('STRESS',report)
 }
 fs.writeFileSync('out/trigger-squad/12-visible.json',JSON.stringify(reports,null,2))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.kill())
