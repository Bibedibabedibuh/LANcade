import {garage} from './garage.mjs'
import {launch} from '../../app/games/funtracks/engine.mjs'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir=fileURLToPath(new URL('../../out/funtracks/previews/',import.meta.url))
mkdirSync(dir,{recursive:true})

const covers=process.argv.includes('--covers')
function capture(track){
  return new Promise((resolve,reject)=>{
    let tick=0
    const pages=[],meshes=[]
    const stop=launch({models:[0],total:6,track,difficulty:1,obstacles:true},s=>{
      if(s.pages.length)pages.push(s.pages)
      if(s.meshes.length)meshes.push(s.meshes)
      if(++tick===(covers?365:track===7?Number(process.env.LC_FT_SHOT??438):270)){
        stop()
        const p=Buffer.concat(pages),m=Buffer.concat(meshes)
        const packet=(kind,a,b,...parts)=>Buffer.concat([Buffer.from(new Uint32Array([0x46543344,1,kind,a,b]).buffer),...parts]).toString('base64')
        resolve([s.cars.map(({model},slot)=>({slot,model})),packet(0,p.length,m.length,s.palette,p,m,s.poses),packet(2,6,tick,s.cameras)])
        return
      }
      return ()=>Buffer.alloc(12,32)
    },reject,0)
  })
}

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  if(!covers&&!process.env.LC_FT_TRACK&&!process.env.LC_FT_GL&&!process.env.LC_FT_CLASSIC&&!process.env.LC_FT_RETRO)await garage(browser,dir)
  const page=await browser.newPage({viewport:covers?{width:960,height:494}:{width:640,height:400}})
  page.on('pageerror',console.error)
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,1200))})
  page.setDefaultTimeout(7500)
  if(process.env.LC_FT_GL==='1')await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
  await page.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname
    if(file==='/')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas id="race" style="width:640px;height:400px"></canvas>'})
    if(file==='/lancade-logo.webp')return route.fulfill({contentType:'image/webp',path:fileURLToPath(new URL('../../app/public/lancade-logo.webp',import.meta.url))})
    if(!['/terrain.js','/alpine.js','/alpine-art.js','/alpine-land.js','/alpine-scenery.js','/alpine-village.js','/scene.js','/retro.js','/paint.js','/nitro.js','/island.js','/courses.js','/gpu.js','/webgl.js','/effects.js','/motion.js','/materials.js','/shading.js','/scenery.js'].includes(file))return route.abort()
    return route.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL('../../app/public/funtracks'+file,import.meta.url))})
  })
  await page.goto('http://localhost:38975/')
  await page.evaluate(async()=>{
    const {raceScene}=await import('/scene.js')
    window.lcPersonal={}
    window.scene=raceScene(document.querySelector('canvas'),document.createElement('canvas'),console.error)
  })
  if(covers)await page.locator('canvas').evaluate(canvas=>{
    canvas.style.cssText='position:absolute;bottom:0;width:960px;height:600px'
    window.scene.changeView(1)
  })
  const sets=process.env.LC_FT_RETRO==='1'?[0]:process.env.LC_FT_CLASSIC==='1'?[1]:[0,1]
  for(let track=0;track<8;track++){
    if(process.env.LC_FT_TRACK && track!==Number(process.env.LC_FT_TRACK))continue
    if(covers&&track!==2)continue
    const [players,...packets]=await capture(track)
    for(const graphicsSet of sets){
      await page.evaluate(([track,packets,graphicsSet,players,covers])=>{
        window.lcPersonal.graphicsSet=graphicsSet
        delete document.querySelector('canvas').dataset.draws
        for(const b of packets)window.scene.packet(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer,{round:1,players,track},covers?4:0)
      },[track,packets,graphicsSet,players,covers])
      await page.waitForFunction(()=>+document.querySelector('canvas').dataset.draws>0)
      const prefix=(process.env.LC_FT_GL==='1'?'gl-':'')+['retro-','ignition-'][graphicsSet]
      const name=prefix+(covers?'cover':track)
      await page.screenshot({path:dir+name+'.jpg',quality:covers?95:92})
      console.log(name,await page.locator('canvas').evaluate(c=>[c.dataset.renderer,c.dataset.replaced,c.dataset.clusters,c.dataset.retextured]))
    }
  }
}finally{await browser.close()}
