const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const {chromium}=require('playwright')

async function checkView(frame,software=false){
 const {Battle}=await import('../app/games/castle/battle.mjs')
 const {defaults}=await import('../app/public/castle/rules.js')
 const b=new Battle({...defaults,mode:0,layout:8,fog:0},[{id:'test',k:1,slot:0,bot:true,name:'Probe'}])
 const team=b.teams[0]
 for(let i=0;i<410;i++){b.step();team.fx.length=0}
 const state=JSON.parse(JSON.stringify(b.snapshot(team)))
 return frame.locator('#roster').evaluate(async(el,{state,software})=>{
  const {Field,ready}=await import('./field.js')
  const {defaults,settings}=await import('./rules.js')
  const {maxPitch}=await import('./perspective.js')
  const {pick}=await import('./selection.js')
  await ready
  const cv=document.createElement('canvas'),mini=document.createElement('canvas')
  cv.style.cssText='position:fixed;left:-2000px;width:840px;height:520px'
  document.body.append(cv)
  let pairs=0
  for(const [index,layout] of settings.layout[1].entries()){
   const land=index%6
   const f=new Field(cv,mini,{...defaults,layout,land})
   const s=structuredClone(state),t=s.team,h=t.heroes[0],{x,y}=f.map.end
   const check=(v,msg)=>{if(!v)throw Error([layout,land,f.pitch,msg].join(' · '))}
   try{
    f.reduced={matches:true}
    Object.assign(h,{x:x+115,y:y-44,target:null,orders:[]})
    t.buildings=[{id:10001,k:0,level:2,owner:h.id,x,y:260},{id:10002,k:0,level:1,owner:h.id,x:x-100,y}]
    t.mobs=t.mobs.slice(0,8).map((a,i)=>({...a,x:x+50*i-155,y:120,arrival:null}))
    const [remote,target,order,marker,boss,hit,selected,near]=t.mobs
    Object.assign(near,{x:x-180,y:y+40,hp:3})
    boss.boss=true
    h.target=target.id;h.orders=[{target:order.id}]
    t.numbers=[[hit.id,12,0]]
    t.missiles=[];t.pets=[];t.fx=[];t.vision=null
    f.update(s)
    f.center({x,y})
    const now=f.time+170
    f.marker={target:marker.id,attack:true,start:now-80}
    const draw=(kind='mobs',id=selected.id)=>f.draw(h,null,{kind,id},now,false)
    // Read the terrain before overlays. A readback of the entire GPU
    // surface can alter batching and rounding of translucent effects.
    const cache=f.groundBuffer,terrain=f.terrain
    let floor
    f.terrain=(c,view,effects,...args)=>terrain(c,view,()=>{
     floor=c.canvas.toDataURL()
     effects()
    },...args)
    for(const angle of [0,maxPitch]){
     f.pitch=angle;f.zoom=angle?1.98:1
     cv.style.width=angle?'946px':'840px'
     draw();draw()
     check(!!f.depth===!!(angle&&!software),'Kameramodus')
     check(cache.valid,'Puffer inaktiv')
     for(const a of [target,order,marker,boss,hit,selected,near,t.buildings[1]])check(f.poses.has(a.id),'Pose fehlt '+a.id)
     check(!f.poses.has(remote.id)&&!f.poses.has(10001),'Fernobjekt nicht ausgespart')
     const click=pick(t,f.map,near,f.poses,f.depth)
     check(click?.kind==='mobs'&&click.id===near.id,'Treffertest')
     const view=cv.toDataURL(),overview=mini.toDataURL(),cached=floor
     f.cullDistant=false
     draw()
     check(f.poses.has(remote.id)&&f.poses.has(10001),'Referenz')
     check(view===cv.toDataURL(),'Sichtprüfung verändert Bildpixel')
     f.groundBuffer=null
     try{draw()}finally{f.groundBuffer=cache;f.cullDistant=true}
     check(cached===floor,'Abweichender Boden')
     check(view===cv.toDataURL(),'Abweichende Bildpixel')
     check(overview===mini.toDataURL(),'Abweichende Minikarte')
     pairs++
     draw('buildings',10001)
     check(f.poses.has(10001),'Gebäudeauswahl')
     f.center(remote);draw()
     check(f.poses.has(remote.id)&&f.poses.has(10001),'Rückkehr')
     f.center({x,y})
    }
   }finally{f.dispose()}
  }
  cv.remove()
  return pairs
 },{state,software})
}
module.exports=checkView

if(require.main===module){
 const exe=process.argv[2]&&path.resolve(process.argv[2])
 const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
 let browser
 ;(async()=>{
  const url=await new Promise((ok,fail)=>{
   const timer=setTimeout(()=>fail(Error('Kein Testserver')),20000)
   server.on('error',fail)
   server.stdout.on('data',d=>{
    const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(u){clearTimeout(timer);ok(u)}
   })
  })
  const software=!!process.env.CASTLE_NO_GPU
  browser=await chromium.launch({channel:'chrome',headless:true,args:software?['--disable-gpu','--disable-webgl']:[]})
  const tab=await browser.newPage({viewport:{width:1366,height:820}})
  const errors=[]
  tab.on('pageerror',e=>errors.push(e.message))
  await tab.goto(url)
  await tab.click('#soloMode');await tab.click('[data-game=castle] .enter')
  const a=tab.frameLocator('iframe')
  await a.locator('#roster button').first().waitFor()
  assert.equal(await checkView(a,software),14)
  assert.deepEqual(errors,[])
  console.log('Alle sieben Karten, Puffer, Sichtgrenzen, Auswahl und Minikarte OK',software?'ohne GPU':'mit WebGL')
 })().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill()})
}
