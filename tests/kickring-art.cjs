// node tests/kickring-art.cjs [runtime/LANcade.exe]
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const path=require('node:path')
const assert=require('node:assert/strict')

async function check(){
 const {teamPortraits,kickringPortraits}=await import('../app/public/kickring/portraits.js')
 const {MAX_TEAMS}=await import('../app/public/kickring/game.js')
 assert.equal(kickringPortraits.length,MAX_TEAMS)
 assert.equal(kickringPortraits[11].file,'portraits/ishizaki.webp')
 for(let n=2;n<=MAX_TEAMS;n++){
  for(const face of [0,1,kickringPortraits.length]){
   const teams=Array.from({length:n},()=>({face}))
   const picked=teamPortraits(teams)
   assert.equal(new Set(picked.map(p=>p.file)).size,n,'distinct faces even for identical choices')
   assert.equal(picked[0],kickringPortraits[face?face-1:0])
   assert(teams.every(t=>t.face===face),'saved selections remain intact')
  }
 }
 assert.equal(teamPortraits([{}, {face:1}, {face:1}])[1],kickringPortraits[0])
 const exe=process.argv[2]&&path.resolve(process.argv[2])
 const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
 let browser
 try{
  const url=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('server timeout')),20000)
   server.once('error',e=>{clearTimeout(timer);reject(e)})
   server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
   })
  })
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Capture the actual image sources drawn for both players on each team.
  await page.addInitScript(()=>{
   if(!location.pathname.includes('/kickring/'))return
   const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
   window.drawnHeads=[]
   proto.drawImage=function(image,...args){
    if(this.canvas.id==='pitch'&&image.src?.includes('/portraits/')&&args[2]===256){
     window.drawnHeads.push(image.src.split('/').pop())
     if(window.drawnHeads.length>24)window.drawnHeads.shift()
    }
    return draw.call(this,image,...args)
   }
  })
  await page.goto(url)
  await page.click('#profile')
  await page.fill('#nick','Test')
  await page.click('#saveName')
  await page.click('[data-game=kickring] .enter')
  const room=page.frameLocator('#game iframe')
  const pitch=room.locator('#pitch')
  await room.locator('#readyAll:enabled').waitFor()
  await pitch.evaluate(async ()=>{
   const {kickringPortraits}=await import('./portraits.js')
   const images=[...document.querySelectorAll('header .lineup img')]
   if(images.length!==kickringPortraits.length)throw Error('Missing header portraits')
   for(const [i,img] of images.entries()){
    await img.decode()
    if(img.getAttribute('src')!==kickringPortraits[i].file)throw Error('Wrong portrait '+i)
   }
   for(const [src,width] of [['/kickArt.webp',960],['volley.webp',1920],['drive.webp',768],['stands.webp',1440]]){
    const img=new Image()
    img.src=src
    await img.decode()
    if(img.naturalWidth!==width)throw Error('Wrong asset size '+src)
   }
  })
  await room.locator('#roster .mine .ace[title="Tsubasa Ozora"]').waitFor()
  await room.locator('.personal-gallery summary').first().click()
  await room.locator('.personal-card').filter({hasText:'Ryo Ishizaki'}).click()
  await room.locator('#roster .mine .ace[title="Ryo Ishizaki"]').waitFor()
  await room.locator('#roster .who:not(.mine) .ace[title="Tsubasa Ozora"]').waitFor()
  await room.locator('[data-bot-action=fill]').click()
  await room.locator('#roster .ace').nth(11).waitFor({state:'attached'})
  const expected=await room.locator('#roster .ace').evaluateAll(nodes=>nodes.map(el=>
   getComputedStyle(el).backgroundImage.split('/').pop().split('"')[0]))
  assert.equal(new Set(expected).size,MAX_TEAMS,'distinct lobby portraits')
  for(const {file} of kickringPortraits)assert(expected.includes(path.basename(file)))
  await room.locator('#readyAll').click()
  await room.locator('#start:enabled:not([inert])').click()
  await room.locator('#table .ace').nth(11).waitFor()
  await room.locator('.lineup').waitFor()
  await room.locator('#table .mine .ace[title="Ryo Ishizaki"]').waitFor()
  await pitch.evaluate(()=>{window.drawnHeads=[]})
  await page.waitForTimeout(3000)
  const scoreboard=await room.locator('#table .ace').evaluateAll(nodes=>nodes.map(el=>el.title))
  assert.equal(new Set(scoreboard).size,MAX_TEAMS,'distinct scoreboard portraits')
  const drawn=await pitch.evaluate(()=>window.drawnHeads)
  assert.deepEqual(drawn.sort(),expected.concat(expected).sort(),'fielders and keepers match the lobby')
  assert.equal(await pitch.evaluate(canvas=>{
   const c=canvas.getContext('2d')
   const w=Math.floor(canvas.width/3),h=Math.floor(canvas.height/3)
   const pixels=c.getImageData(w,h,w,h).data
   let grass=0
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+1]>pixels[i]&&pixels[i+1]>pixels[i+2])grass++
   }
   return grass>w*h*.5
  }),true,'green pitch after the intro')
  assert.deepEqual(errors,[])
  console.log('PASS Kickring covers, individual portrait choice, twelve teams and 24 on-field portraits')
 }finally{
  await browser?.close()
  server.kill()
 }
}
check().catch(error=>{console.error(error);process.exitCode=1})
