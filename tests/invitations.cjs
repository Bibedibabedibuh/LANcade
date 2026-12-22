// Playwright + Chrome. The optional TLS test uses a documentation IP mapped
// to loopback in an isolated browser. No router, public listener or real token.
const {chromium}=require('playwright')
const {spawn,execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const http=require('node:http'),https=require('node:https'),net=require('node:net')
const path=require('node:path')
const shots=path.resolve(__dirname,'../shots')
require('node:fs').mkdirSync(shots,{recursive:true})
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),15000)
  server.on('error',reject)
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})
const ip='203.0.113.8',errors=[]
let browser,proxy
async function startProxy(port){
  // PowerShell 7 can also create the disposable fixture entirely in memory.
  // No local certificate store or trust settings are changed.
  const pem=process.env.LANCADE_TEST_OPENSSL?execFileSync(process.env.LANCADE_TEST_OPENSSL,['req','-new','-newkey','rsa:2048','-x509','-nodes',
    '-keyout','-','-out','-','-days','1','-subj','/CN='+ip],{stdio:['ignore','pipe','ignore'],windowsHide:true})
    :execFileSync(process.env.LANCADE_TEST_PWSH,['-NoProfile','-NonInteractive','-Command',`
      $ErrorActionPreference='Stop'
      $key=[System.Security.Cryptography.RSA]::Create(2048)
      $req=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
        'CN=${ip}', $key, [System.Security.Cryptography.HashAlgorithmName]::SHA256,
        [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
      $now=[DateTimeOffset]::UtcNow
      $cert=$req.CreateSelfSigned($now.AddMinutes(-1),$now.AddMinutes(30))
      $key.ExportPkcs8PrivateKeyPem()
      $cert.ExportCertificatePem()
    `],{windowsHide:true})
  const headers=req=>({...req.headers,'x-forwarded-proto':'https'})
  proxy=https.createServer({key:pem,cert:pem},(req,res)=>{
    const upstream=http.request({hostname:'127.0.0.1',port,path:req.url,headers:headers(req)},r=>{
      res.writeHead(r.statusCode,r.headers)
      r.pipe(res)
    })
    upstream.on('error',()=>res.destroy())
    req.pipe(upstream)
  })
  proxy.on('upgrade',(req,socket,head)=>{
    const upstream=net.connect(port,'127.0.0.1',()=>{
      upstream.write('GET '+req.url+' HTTP/1.1\r\n'+Object.entries(headers(req)).map(([k,v])=>k+': '+v+'\r\n').join('')+'\r\n')
      upstream.write(head)
      upstream.pipe(socket).pipe(upstream)
    })
    for(const s of [socket,upstream])s.on('error',()=>{socket.destroy();upstream.destroy()})
  })
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve))
  return ip+':'+proxy.address().port
}
async function join(url,name,host=false){
  const p=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:1366,height:768}})
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(7500)
  await p.goto(url)
  if(host)await p.click('#profile')
  await p.fill('#nick',name)
  await p.click('#saveName')
  await p.waitForSelector('#who',{state:'hidden'})
  return p
}
async function run(){
  const url=await ready,guest=url.replace('127.0.0.1','localhost')
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-proxy-server','--host-resolver-rules=MAP '+ip+' 127.0.0.1']})
  const host=await join(url,'Mika',true),player=await join(guest,'Lena'),other=await join(guest,'Ben')
  await host.click('[data-game=kickring] .enter')
  await host.waitForSelector('#roomLoad',{state:'hidden'})
  await host.click('#share')
  await host.waitForSelector('#invitePlayers button')
  assert.equal(await host.locator('#invitePlayers button').count(),2)
  const qr=await host.locator('#bigQr').getAttribute('src')
  const lan=await host.evaluate(()=>window.PARTY.url)
  if(lan)assert(lan.endsWith('/?spiel=kickring')&&qr)
  await host.getByRole('button',{name:'Lena einladen'}).click()
  await player.waitForSelector('#gameOffer[open]')
  assert.match(await player.textContent('#offerText'),/Mika/)
  assert.equal(await other.isVisible('#gameOffer'),false)
  await player.click('#acceptOffer')
  await player.waitForSelector('#game iframe')
  await host.locator('#invitePlayers button').filter({hasText:'Einladen'}).first().waitFor()
  await host.waitForFunction(()=>document.querySelectorAll('#invitePlayers button').length===1)
  await host.waitForTimeout(510)
  await host.getByRole('button',{name:'Ben einladen'}).click()
  await other.click('#declineOffer')
  assert.equal(await other.isVisible('#game iframe'),false)
  await host.click('#externalSettings summary')
  await host.fill('#publicAddress','192.168.1.1')
  await host.click('#externalForm .primary')
  await host.getByText(/Bitte eine öffentliche IPv4/).waitFor()
  assert(!await host.isVisible('#copyExternal'))
  if(process.env.LANCADE_TEST_OPENSSL||process.env.LANCADE_TEST_PWSH){
    const address=await startProxy(+new URL(url).port)
    const forwarded=async(hostHeader,proto)=>host.request.get(url,{headers:{Host:hostHeader,'X-Forwarded-Proto':proto}})
    assert.equal((await forwarded(address,'https')).status(),403)
    assert.equal((await forwarded(new URL(url).host,'https')).status(),403)
    await host.fill('#publicAddress',address)
    await host.click('#externalForm .primary')
    await host.waitForSelector('#copyExternal')
    const external=await host.textContent('#copyExternal b')
    assert.equal(external,'https://'+address+'/?spiel=kickring')
    assert.equal(await host.locator('#bigQr').getAttribute('src'),qr)
    assert.equal((await forwarded(address,'http')).status(),403)
    await host.screenshot({path:path.join(shots,'invite-options.png')})
    const remote=await join(external,'Jona')
    await remote.waitForSelector('#game iframe')
    await remote.waitForSelector('#roomLoad',{state:'hidden'})
    assert.equal(await remote.evaluate(()=>window.PARTY.host),false)
    await remote.click('#share')
    assert(!await remote.isVisible('#bigQr'))
    assert(!await remote.isVisible('#externalSettings'))
    assert.equal(await remote.textContent('#copyExternal b'),external)
    assert((await remote.context().cookies()).every(cookie=>cookie.secure&&cookie.name!=='lancadeDevice'))
    assert(await remote.isHidden('#dashboardOpen'))
    await remote.close()
    await host.click('#externalSettings summary')
    await host.click('#disableExternal')
    await host.waitForSelector('#copyExternal',{state:'hidden'})
    const resp=await host.request.get('https://127.0.0.1:'+proxy.address().port+'/',{headers:{Host:address},ignoreHTTPSErrors:true})
    assert.equal(resp.status(),403)
    console.log('PASS HTTPS and WSS guest, internal QR unchanged, external access revoked')
  }
  await host.setViewportSize({width:360,height:740})
  assert(await host.locator('#invite').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  assert.deepEqual(errors,[])
  console.log('PASS lobby selection, private delivery, accept, decline, IPv4 validation and mobile dialog')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
 .finally(async()=>{await browser?.close();proxy?.close();server.kill()})
