// Build an offline exhibit from the saved baseline and the live renderer.
// No test hooks ship in LANcade. File URLs need no server or fetch access.
const fs=require('fs'),path=require('path')
const cells='out/vectorfall/cells',land='out/vectorfall/cityscape'
const root='out/vectorfall/hangar',pub='app/public'
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
const data=f=>'data:image/webp;base64,'+fs.readFileSync(f).toString('base64')
const imports={}
const uri=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64')
imports.three=uri(read(pub+'/triggerfriends/three.module.min.js'))
function exhibit(src){
  const prefix=src.slice(0,src.indexOf('export function scene')).split('\n')
    .filter(line=>!line.startsWith('import')||/three.module|art.js|machinery.js|hardware.js|route.js|hazards.js|rules.js|beacons.js|cells.js/.test(line)).join('\n')
  const obstacle=src.slice(src.indexOf('    function obstacle(base)'),src.indexOf('    // Once the pilot clears'))
  if(!obstacle.includes('function obstacle'))throw Error('Missing obstacle function')
  return prefix+`
  export function hangar(){
    const world=new T.Scene(),map=atlas(),kit=hardware(world,map,false),models=machinery(kit,world)
    const material=boxMaterial(map),effects=boxes(world,material,760,true,models.place),part=effects.put
    const glow=beacons(world,new T.MeshBasicMaterial(),material,{map,opacity:1})
    const skip=()=>{},dummy={spread:skip,beam:skip,sprite:skip,deck:skip}
    const gap=()=>0,roads=()=>[0],compact=false,mobile=false,me={},d=0
    return (hazard,k,i,sector,cell=0,tick=0)=>{
      const lights=cell?glow:dummy,powers=!!cell,motion=powers
      const band=()=>({sector}),[,,metal,signal]=palettes[sector]
      const t=cell?tick:100,time=t,dt=cell?42:hazard==='collapse'?49:k===13?14:0
      effects.mesh.count=0
      models.begin(0,0,0,cell?t:0,false,false);glow.begin(0,0,0,false)
      ${obstacle}
      if(cell)obstacle({i,j:0,k:0,n:3,tick:t+300,d:3,closed:[],cell,pick:0})
      else obstacle({i,j:0,k,n:3,tick:t+dt,d:hazard==='collapse'?4:0,closed:[0],hazard})
      effects.finish();models.finish();glow.finish()
      if(cell){
        const fleet=world.getObjectByName('Obstacle fleet')
        if(fleet&&!fleet.geometry.drawRange.count&&!effects.mesh.count)throw Error('Missing 3D cell')
        return {world,center:new T.Vector3(0,1.62,0),radius:1.26}
      }
      world.updateMatrixWorld(true)
      const bounds=new T.Box3(),temp=new T.Box3(),point=new T.Vector3()
      world.traverseVisible(o=>{
        if(!o.isMesh)return
        if(o.isInstancedMesh){
          if(!o.count)return
          o.computeBoundingBox();bounds.union(temp.copy(o.boundingBox).applyMatrix4(o.matrixWorld))
        }else{
          const g=o.geometry
          for(let j=0;j<g.drawRange.count;j++)bounds.expandByPoint(point.fromBufferAttribute(g.attributes.position,g.index.getX(j)))
        }
      })
      return {world,center:bounds.getCenter(new T.Vector3()),radius:bounds.getSize(new T.Vector3()).length()*.5}
    }
  }`
}
function include(version,name){
  const id=version+'/'+name
  if(id in imports)return id
  imports[id]=''
  const landscape=version.startsWith('land'),race=landscape||version.startsWith('ride')
  const dir=version==='before'?root+'/before':version==='oldCell'||version==='rideOld'?cells+'/before':version==='landNew'?pub:land+'/before'
  let src=read(dir+'/vectorfall/'+name)
  if(landscape&&name==='route.js'){
    // A cutaway of the real road, without the distant skyline that would
    // obscure its underside when orbiting. Race view keeps every layer.
    src=src.replace('if(!tunnel&&!b.fork&&!bridge)district','if(!path.exhibit&&!tunnel&&!b.fork&&!bridge)district')
  }
  if(landscape&&name==='scene.js'){
    src=src.replace('const {d,v}=run,','const d=frame.at,v=frame.velocity,')+'\n'+read('tests/vectorfall-terrain-demo.js')
    if(!src.includes('d=frame.at'))throw Error('Missing distance override')
  }else if(name==='scene.js')src=race?src+'\n'+read('tests/vectorfall-cell-demo.js'):exhibit(src)
  if(!race&&name==='beacons.js')src=src.replace(/function position\(z,x,y\)\{[^]*?\n  \}/,
    'function position(z,x,y){return centre.set(x,y,-z)}').replace('const v=position(z,x,y),a=yaw(z),b=bank(z)','const v=position(z,x,y),a=0,b=0')
  if(!race&&name==='route.js')src=src.replace('const a=yaw(z),b=vertical?0:bank(z)','const a=0,b=0')
    .replace(/pose.position.set\(cx\(z\).*?\n/,'pose.position.set(x,y,-z)\n')
    .replace('vertical?0:pitch(z),a,roll+b','0,0,roll')
  src=src.replaceAll('../triggerfriends/three.module.min.js','three')
    .replace(/from '\.\/([\w.-]+\.js)'/g,(_,n)=>"from '"+include(version,n)+"'")
  imports[id]=uri(src)
  return id
}
for(const v of ['before','after','oldCell','rideNew','rideOld','landOld','landNew'])include(v,'scene.js')
const shots=JSON.parse(read(root+'/after/shots.json'))
// The two generic reference frames are also available by model/sector.
delete shots.traffic;delete shots.convoy
for(const [id,row] of Object.entries(shots)){
  for(const v of ['before','after'])row[v]=data(root+'/'+v+'/'+id+'.webp')
}
const perf=['windows','windows-android-layout'].map(id=>['before','after'].map(v=>{
  const runs=JSON.parse(read(land+'/'+id+'-'+v+'.json')).runs
  const peak=k=>Math.max(...runs.map(r=>r[k]))
  return [Math.min(...runs.map(r=>r.fps)).toFixed(2),peak('cpu95'),peak('maxCalls'),runs]
}))
const districtStats=['windows','windows-android-layout'].map(id=>['before','after'].map(v=>
  JSON.parse(read(land+'/districts-'+id+'-'+v+'.json')).runs))
const html=read('tests/vectorfall-hangar.html').replace('/*districtStats*/',JSON.stringify(districtStats)).replace('/*modules*/',JSON.stringify({imports}))
  .replace('/*shots*/',JSON.stringify(shots)).replace('/*perf*/',JSON.stringify(perf))
const file=path.resolve(root,'VECTOR-FALL.html')
fs.writeFileSync(file,html)
console.log(file,fs.statSync(file).size)
if(process.argv.includes('--check'))(async()=>{
  const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11']})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:840}}),errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
    page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
    await page.goto(require('url').pathToFileURL(file).href)
    if(errors.length)throw Error(errors.join(' '))
    await page.waitForSelector('body.ready',{timeout:8500})
    if(await page.locator('#tables tbody tr').count()<62)throw Error('Missing measurements')
    const choose=async i=>{
      await page.selectOption('#asset',String(i))
      await page.waitForFunction(()=>document.body.dataset.drawn===document.querySelector('#asset').value,null,{timeout:5000})
      if(errors.length)throw Error(errors.join(' '))
    }
    for(let i=25;i<49;i++){
      await choose(i)
      await page.screenshot({path:land+'/model'+i+'.jpg',quality:90})
    }
    await page.click('#race')
    await page.waitForFunction(()=>document.body.dataset.tour==='48')
    const previousPosition=await page.evaluate(()=>document.body.dataset.position)
    await page.waitForFunction(p=>document.body.dataset.position!==p,previousPosition)
    await page.click('#pause')
    for(let i=25;i<49;i++){
      await page.selectOption('#speed',{index:i%3})
      await choose(i)
      await page.locator('#progress').evaluate(el=>{el.value=24;el.dispatchEvent(new Event('input'))})
      await page.waitForFunction(()=>document.body.dataset.position==='24')
      await page.screenshot({path:land+'/tour'+i+'.jpg',quality:90})
    }
    await page.setViewportSize({width:412,height:850})
    await page.selectOption('#quality','1')
    await page.screenshot({path:land+'/portrait.jpg'})
    await page.setViewportSize({width:1440,height:840})
    await page.selectOption('#quality','2')
    await page.click('#model')
    await page.click('#pause')
    for(let i=22;i<25;i++){
      await page.selectOption('#asset',String(i))
      await page.waitForFunction(()=>document.body.dataset.drawn===document.querySelector('#asset').value)
      await page.screenshot({path:cells+'/model'+i+'.jpg',quality:94})
    }
    await page.click('#pickup')
    await page.click('#pause')
    for(let i=0;i<3;i++){
      await page.selectOption('#asset',String(22+i))
      await page.selectOption('#district',String(i))
      await page.selectOption('#speed',{index:i})
      for(const dt of [-24*216/[180,400,720][i],2,7,13,22]){
        await page.locator('#progress').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},dt)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        if(errors.length)throw Error(errors.join(' '))
        await page.screenshot({path:cells+'/ride'+i+'-'+Math.round(dt)+'.jpg',quality:91})
      }
    }
    await page.click('#model')
    for(let i=0;i<22;i++){
      await page.selectOption('#asset',String(i))
      await page.selectOption('#district',String(i%3))
      await page.waitForFunction(()=>document.body.dataset.drawn===document.querySelector('#asset').value)
      if([0,1,2,3,4,5,6,9,13,16,19].includes(i))await page.screenshot({path:root+'/view'+i+'.jpg',quality:90})
    }
    await page.selectOption('#asset','0')
    await page.mouse.move(400,370);await page.mouse.down();await page.mouse.move(550,444);await page.mouse.up()
    await page.mouse.wheel(0,-150)
    await page.click('#race');await page.locator('#photos img').first().waitFor()
    for(let i=0;i<22;i++){
      await page.selectOption('#asset',String(i))
      for(let s=0;s<(i<5?3:1);s++){
        if(i<5)await page.selectOption('#district',String(s))
        await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('#photos img'),img=>img.decode())))
      }
    }
    await page.selectOption('#asset','0')
    await page.setViewportSize({width:412,height:850})
    await page.click('#model');await page.screenshot({path:root+'/portrait.jpg'})
    if(errors.length)throw Error(errors.join(' '))
    console.log('49 paired exhibits, 24 synchronised district replays, animations, orbit, zoom, 32 race pairs, 3 pickup replays and portrait OK')
  }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,600));process.exitCode=1})
