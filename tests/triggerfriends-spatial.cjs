const assert=require('node:assert/strict')
const fs=require('node:fs'),{chromium}=require('playwright')
fs.mkdirSync('out/trigger-squad',{recursive:true})
const server=require('node:child_process').spawn(process.execPath,['app/server.mjs','--test'],{windowsHide:true})
;(async()=>{
 const url=await new Promise(r=>server.stdout.on('data',v=>{const m=String(v).match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)r(m[0])}))
 const {tacticalMatch,tacticalView}=await import('../app/games/triggerfriends/tactics.mjs')
 const {fits,solids}=await import('../app/public/triggerfriends/rules.js')
 const fallback=process.env.HTF_NO_WEBGL==='1'
 const b=await chromium.launch({channel:'chrome',headless:true,args:fallback?['--disable-webgl']:[]})
 try{
 const page=await b.newPage({viewport:{width:1600,height:800}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error'||e.text().includes('Trigger Squad 3D'))errors.push(e.text())})
 await page.goto(url)
 const guns=await page.evaluate(async()=>{
   const {fieldReady,soldier}=await import('/triggerfriends/field.js')
   const {equipment}=await import('/triggerfriends/operations.js')
   await fieldReady
   const c=document.createElement('canvas'),p=c.getContext('2d')
   c.width=1250;c.height=960
   const list=equipment.filter(v=>v.mag||[8,9,10,21].includes(v.id))
   const hashes=new Set()
   for(const [i,w] of list.entries()){
     const x=i%5*250,y=Math.floor(i/5)*240
     p.fillStyle='#455461';p.fillRect(x+1,y+1,248,238)
     p.save();p.translate(x+125,y+146);p.scale(83,83)
     soldier(p,{x:0,y:0,a:-Math.PI/2,role:0,avatar:1,weapon:w.id},0)
     p.restore()
     hashes.add(p.getImageData(x+95,y+10,60,114).data.join())
     p.font='bold 18px Segoe UI';p.textAlign='center';p.fillStyle='#f0f3f5';p.fillText(w.name,x+125,y+222)
   }
   if(hashes.size!==list.length)throw Error('Indistinguishable silhouettes')
   return c.toDataURL()
 })
 fs.writeFileSync('out/trigger-squad/Waffen.png',Buffer.from(guns.split(',')[1],'base64'))
 for(const n of fallback?[12]:[12,6,2])for(const [mode,index,x,y,k] of [
   [3,0,39,9,14],[3,1,40,7,5],[3,2,38,10,19],[3,3,39,7,16],[3,4,36,7,18],
   [4,0,34,13,4],[4,1,44,5.5,2],[4,2,32,12,17],[4,3,37,14,12],[4,4,38,14,3]
 ]){
 const s=tacticalMatch(Array.from({length:n},(_,i)=>i).map(i=>({id:'s'+i,avatar:i,name:'Unit'+i,team:i%2})),123,index,{mode})
 const {W,H}=s.map
 s.t=1550;s.stage='live';s.until=s.t+74*60;s.radio={t:0,text:'Move out'}
 const actor=s.players[mode===3?1:0]
 function place(p,x,y,a){
   for(let j=0;j<320;j++){
     const u=x*W/56+Math.cos(j*2.4)*j*.018,v=y*H/28+Math.sin(j*2.4)*j*.018
     if(fits(s.blocks,u,v,.53)){Object.assign(p,{x:u,y:v,a});return}
   }
   throw Error('obstacle '+s.map.name)
 }
 place(actor,x,y,-.4)
 place(s.players[mode===3?0:1],x+3.4,y-1.6,2.7)
 actor.guns[1]={k,ammo:5,stock:30};actor.slot=1
 s.map.doors.forEach(([u,v,w],i)=>{if(Math.abs(actor.y-v)<1.25&&Math.abs(actor.x-u)<w/2+.5)s.open|=1<<i})
 s.blocks=solids(s.map,0,s.open)
 const state=tacticalView(s,actor)
 const img=await page.evaluate(async({state,id,fallback,W,H})=>{
 const {tacticalRenderer}=await import('/triggerfriends/squad.js')
 const {fieldReady}=await import('/triggerfriends/field.js')
 await fieldReady
 const root=document.createElement('div')
 root.style='width:1600px;height:800px;position:fixed;left:0;top:0'
 document.body.append(root)
 const c=document.createElement('canvas');root.append(c)
 const r=tacticalRenderer(c),prefs={sound:0,gore:0}
 const check=state.players.length===12&&state.arena===0
 const proto=HTMLCanvasElement.prototype,get=proto.getContext,floors=new Set()
 let gl
 if(check)proto.getContext=function(type,...args){
   const context=get.call(this,type,...args)
   if(type==='2d'&&this.width===W*44&&this.height===H*44)floors.add(this)
   if(type==='webgl2'&&context)gl=context
   return context
 }
 r.accept(state,id,prefs,()=>{})
 if(floors.size)throw Error('Eager fallback on accept')
 const draw=(s)=>r.draw(s,id,performance.now()+20,prefs,-.4,false,null,false)
 // One first paint before the import resolves, and one cold WebGL start.
 const early=check&&state.mode===4
 if(early){
   draw(state)
   if(floors.size!==1)throw Error('Missing initial 2D floor')
 }
 await import('/triggerfriends/spatial.js')
 const expected=fallback?'2d':'webgl2'
 if(fallback)await new Promise(requestAnimationFrame)
 for(let i=0;i<200&&c.dataset.renderer!==expected;i++)await new Promise(r=>setTimeout(r,25))
 if(c.dataset.renderer!==expected)throw Error('Missing '+expected+' '+state.mode+' '+state.arena)
 draw(state)
 if(check){
   if(!fallback&&([...floors].some(f=>f.width)||floors.size!==Number(early)))throw Error('Duplicate 2D floor')
   if(fallback&&floors.size!==1)throw Error('2D floor not cached')
   proto.getContext=get
 }
 const url=!fallback&&state.players.length===12?c.toDataURL():null
 if(!fallback&&state.players.length===12&&state.arena===0){
   const {spatialScene}=await import('/triggerfriends/spatial.js')
   const {operation}=await import('/triggerfriends/operations.js')
   const map=operation(state.mode,0,12),scene=spatialScene(map)
   const ink=document.createElement('canvas'),ctx=ink.getContext('2d',{willReadFrequently:true})
   ink.width=640;ink.height=320
   const player={...state.players.find(p=>p.id===id),x:3,y:32,a:0}
   const render=(people,stain,tilt)=>{
     ctx.setTransform(40,0,0,40,320-player.x*40,160-player.y*40)
     scene.paint(ctx,player,16,map.doors.map(()=>0),0,null,people,10,[],[],null,tilt,
       stain?g=>{g.fillStyle='#fe0012';g.fillRect(player.x-2,player.y-2,4,4)}:null)
     return ctx.getImageData(294,125,55,60).data
   }
   const clean=render([player],false,0),wet=render([player],true,0),bare=render([],true,0)
   let protectedPixels=0,redFloor=0
   for(let i=0;i<wet.length;i+=4){
     if(bare[i]>240&&bare[i+1]<10){
       if(wet[i]>240&&wet[i+1]<10)redFloor++
       if(wet[i]<210&&wet[i]===clean[i]&&wet[i+1]===clean[i+1])protectedPixels++
     }
   }
   if(protectedPixels<90||redFloor<100)throw Error('Floor over player '+[protectedPixels,redFloor])
   if(state.mode===3){
     const [x,y,w,d]=map.beams[0]
     player.x=x;player.y=y-d/2-.5
     player.alive=false
     const roof=render([],false,.488),hidden=render([player],false,.488)
     const changed=roof.reduce((sum,v,i)=>sum+(Math.abs(v-hidden[i])>4),0)
     if(changed>40)throw Error('Actor on roof '+changed)
     player.alive=true
     const pitch=.488
     const adjusted=render([],false,pitch),visible=render([player],false,pitch)
     if(!adjusted.some((v,i)=>Math.abs(v-visible[i])>30))throw Error('Local operator hidden')
   }
   scene.dispose()
 }
 const sample=()=>c.getContext('2d').getImageData(500,270,120,105).data.join()
 const before=sample()
 const shifted=structuredClone(state)
 shifted.t+=3;shifted.open=-1;shifted.broken=-1
 const me=shifted.players.find(p=>p.id===id)
 me.x+=.6;me.zoom=true;me.fired=shifted.t
 me.hp=71;me.utility=[8,9,10];me.loading=shifted.t+45
 if(shifted.mode===3){
   shifted.carrier=null;shifted.planted={x:me.x+1.5,y:me.y+.85}
 }
 shifted.events.push({id:900,t:shifted.t,type:'shot',k:me.weapon,x:me.x,y:me.y})
 r.accept(shifted,id,prefs,()=>{})
 for(let j=0;j<4;j++)draw(shifted)
 if(sample()===before)throw Error('Scene did not update')
 const action=url&&state.mode===3&&state.arena===0?c.toDataURL():null
 if(check){
   const ctx=c.getContext('2d'),alphas=[]
   let rings=0
   ctx.fillRect=function(...args){
     if(this.fillStyle==='#e1b658')alphas.push(this.globalAlpha)
     CanvasRenderingContext2D.prototype.fillRect.apply(this,args)
   }
   ctx.stroke=function(...args){
     if(this.strokeStyle.startsWith('rgba(4, 18, 27,'))rings++
     CanvasRenderingContext2D.prototype.stroke.apply(this,args)
   }
   for(const age of [1,61,96])draw({...shifted,t:shifted.t+age-1})
   if(alphas.length!==2||Math.abs(alphas[0]-.78)>.001||Math.abs(alphas[1]-.39)>.001||ctx.globalAlpha!==1)throw Error('Casing fade '+alphas)
   if(!fallback){
     const team=shifted.players.filter(p=>p.alive&&p.x!=null&&p.team===me.team)
     if(rings!==3*team.length)throw Error('Wrong ring count '+rings+' / '+team.length)
     gl.getExtension('WEBGL_lose_context').loseContext()
     proto.getContext=function(type,...args){
       if(type==='2d'&&this.width===W*44&&this.height===H*44)floors.add(this)
       return get.call(this,type,...args)
     }
     draw(shifted);draw(shifted)
     proto.getContext=get
     if(c.dataset.renderer!=='2d'||floors.size!==1+Number(early))throw Error('Context loss fallback failed')
   }
 }
 r.release()
 if([...floors].some(f=>f.width))throw Error('Retained bitmap after release')
 root.remove();return {url,action}
 },{state,id:actor.id,fallback,W,H})
 if(img.action)fs.writeFileSync('out/trigger-squad/HUD-Action.png',Buffer.from(img.action.split(',')[1],'base64'))
 if(img.url)fs.writeFileSync('out/trigger-squad/'+s.map.name+'-3D-12.png',Buffer.from(img.url.split(',')[1],'base64'))
 assert.deepEqual(errors,[]);console.log('PASS',s.map.name,n)
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.kill())
