// Runs in the regular node --test suite, including on Windows without Playwright.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {extname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {formation} from '../app/public/thronewars/kingdoms.js'
import {War} from '../app/games/thronewars/war.mjs'

const browser=[process.env.CW_BROWSER_PATH,
  ...[process.env['ProgramFiles(x86)'],process.env.ProgramFiles].filter(Boolean).flatMap(dir=>[
    join(dir,'Microsoft/Edge/Application/msedge.exe'),join(dir,'Google/Chrome/Application/chrome.exe')]),
  '/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f=>f&&existsSync(f))
const root=fileURLToPath(new URL('../app/public/',import.meta.url))
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.ttf':'font/ttf','.png':'image/png','.svg':'image/svg+xml'}

test('Castle Wars · Heimat und Ziel bleiben bei Größenwechsel frei · 20 Karten', {timeout:90000},async t=>{
  if(!browser&&process.platform!=='win32')return t.skip('CW_BROWSER_PATH für Chromium setzen')
  assert.ok(browser,'Edge oder Chrome erforderlich (CW_BROWSER_PATH)')
  const slots=formation(12,3,false),options={land:0,grouped:true,duration:360,gore:0}
  const seats=slots.map((_,i)=>({id:i+1,name:'Grossmeister_'+i+'Nord'}))
  const fixture=JSON.stringify(Array.from({length:20},(_,i)=>{
    const seed=7919+i
    const room={type:'room',phase:'running',round:i+1,mode:'single',speed:1,slots,teams:3,
      seats,seed,side:0,host:true,watch:false,options:{...options,grouped:i%2===0}}
    const w=new War(seed,slots,room.options)
    for(const p of w.players)w.command(p.id,{type:'build',kind:0,plot:0})
    w.command(0,{type:'target',to:0})
    while(!w.order&&w.tick<950){
      w.step()
      if(w.tick===199||w.tick===349)w.command(0,{type:'target',to:w.tick===199?1:2})
      if(w.tick===300)for(const p of w.players)w.command(p.id,{type:'build',kind:1,plot:1})
    }
    assert.equal(w.tick,950,'Überblick bei Tick 950 · Seed '+seed)
    return {room,state:w.snapshot()}
  }))
  const profile=await mkdtemp(join(tmpdir(),'lancade-war-hud-'))
  const result=Promise.withResolvers()
  let lastRequest
  const server=createServer(async(req,res)=>{
    try{
      const path=new URL(req.url,'http://localhost').pathname
      lastRequest=path
      if(path==='/result'&&req.method==='POST'){
        let body=''
        for await(const part of req)body+=part
        res.end('ok')
        result.resolve(JSON.parse(body))
        return
      }
      if(path==='/fixture')return res.writeHead(200,{'Content-Type':'application/json'}).end(fixture)
      const file=resolve(root,'.'+path)
      if(path!=='/'&&!file.startsWith(root))throw Error()
      const data=await readFile(path==='/'?new URL('./castle-wars-hud.html',import.meta.url):file)
      res.setHeader('Content-Type',path==='/'?'text/html; charset=utf-8':types[extname(file)]||'application/octet-stream')
      res.end(path==='/thronewars/index.html'?data.toString().replace('<head>',
        '<head><script>window.onerror=(_,url,line,col,error)=>parent.reportError(error?.stack||[_,url,line])</script>'):data)
    }catch(error){
      if(req.url==='/'||req.url==='/result')result.reject(error)
      if(!res.headersSent)res.writeHead(404)
      res.end()
    }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const child=spawn(browser,['--headless=new','--edge-skip-compat-layer-relaunch','--no-first-run','--disable-background-networking',
    '--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:['ignore','ignore','pipe']})
  let diagnostics=''
  child.stderr.on('data',d=>{diagnostics=(diagnostics+d).slice(-600)})
  child.on('error',result.reject)
  child.on('exit',code=>result.reject(Error('Browser beendet vor der HUD-Prüfung · '+code+' '+diagnostics)))
  t.after(async()=>{
    server.closeAllConnections()
    server.close()
    if(child.exitCode===null&&child.signalCode===null){
      const exit=once(child,'exit')
      if(child.kill())await exit
    }
    await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200})
  })
  const timer=setTimeout(()=>result.reject(Error('HUD-Timeout · '+lastRequest+' · '+diagnostics)),65000)
  t.after(()=>clearTimeout(timer))
  const report=await result.promise
  assert.deepEqual(report.errors,[])
  assert.equal(report.checked,20*3)
})
