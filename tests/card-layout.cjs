// Room status must not move card artwork, titles, actions or neighbouring cards.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const exe=process.argv[2]&&path.resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],
  {cwd:path.resolve(__dirname,'..'),windowsHide:true})
const errors=[]
let browser
const address=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('server timeout')),30000)
  server.on('error',reject)
  server.stderr.on('data',d=>errors.push(String(d)))
  server.stdout.on('data',d=>{
    const url=String(d).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(url){clearTimeout(timer);resolve(url)}
  })
})

async function run(){
  const url=await address
  browser=await chromium.launch({channel:'chrome',headless:true})
  async function player(name,width){
    const p=await browser.newPage({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600})
    p.setDefaultTimeout(7500)
    p.on('pageerror',e=>errors.push(e.stack))
    await p.goto(name?url.replace('127.0.0.1','localhost'):url)
    if(name){await p.fill('#nick',name);await p.click('#saveName')}
    await p.waitForSelector('#home:visible .enter:enabled')
    return p
  }
  const host=await player('',1600)
  for(const width of [1920,1600,1366,1100,900,720,390,320]){
    await host.setViewportSize({width,height:900})
    await host.locator('[data-game=cableclash] .facts .card-rating').waitFor()
    const diffs=await host.evaluate(async()=>{
      await document.fonts.ready
      const cards=[...document.querySelectorAll('#gameCards article.card')]
      const renamed={jumpprix:'JUMP PRIX',kronenkrawall:'CLAN WARS',chaosconquer:'CHAOS & CONQUER'}
      for(const c of cards){
        const title=c.querySelector('.art h3')
        const expected=renamed[c.dataset.game]??title.textContent.toUpperCase()
        if(title.innerText!==expected||getComputedStyle(title).textTransform!=='uppercase')
          throw Error('Unexpected game title for '+c.dataset.game+': '+title.innerText)
        if(title.getBoundingClientRect().right>c.querySelector('.art').getBoundingClientRect().right+1)
          throw Error('Clipped title for '+c.dataset.game+' at '+innerWidth)
        const rating=c.querySelector('.facts .card-rating')
        if(!rating||rating.hidden||c.querySelector('.art .card-rating')||!c.querySelector('.card-count').hidden)
          throw Error('Unexpected card facts for '+c.dataset.game)
        rating.querySelector('strong').textContent='4,8'
        rating.querySelector('span').textContent='(123)'
      }
      const measure=c=>[c,...c.querySelectorAll('.art,h3,.actions')].flatMap(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return [x,y,width,height]
      })
      const before=cards.map(measure),diffs=[]
      for(const kind of ['mine','open','live','full','invite','done']){
        for(const c of cards){
          c.dataset.room=kind
          c.querySelector('.end').hidden=kind!=='mine'
          c.querySelector('.watch').hidden=kind!=='open'
          c.querySelector('.facts span').textContent=kind==='done'?'Runde beendet':'Offen'
          const count=c.querySelector('.card-count')
          count.hidden=false
          count.textContent='12 / 12'
          const faces=c.querySelector('.roomFaces')
          faces.hidden=false
          faces.innerHTML='<span class="avatar"></span>'
        }
        cards.forEach((c,i)=>{
          const now=measure(c)
          const facts=c.querySelector('.facts'),rating=c.querySelector('.card-rating').getBoundingClientRect()
          if(facts.scrollWidth>facts.clientWidth+1||Math.abs(rating.right-facts.getBoundingClientRect().right)>1)
            diffs.push([kind,c.dataset.game,'rating overflow',facts.scrollWidth,facts.clientWidth])
          if(now.some((n,k)=>Math.abs(n-before[i][k])>0.5))diffs.push([kind,c.dataset.game,before[i],now])
        })
      }
      return diffs
    })
    console.log(width,diffs.length,diffs[0]||'stable')
    if(diffs.length)errors.push(width)
    await host.reload()
    await host.waitForSelector('#home:visible .enter:enabled')
  }
  assert.deepEqual(errors,[])
}
run().catch(e=>{console.error(e);process.exitCode=1})
 .finally(async()=>{await browser?.close();server.kill()})
