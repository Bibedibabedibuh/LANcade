const {setTimeout:sleep}=require('node:timers/promises')

// Exercise the real lobby button in each participating browser. Spectators,
// disconnected players and pages still in the lobby have no vote.
module.exports=async function readyAll(...targets){
  const pages=targets.flatMap(target=>target.contexts?target.contexts().flatMap(c=>c.pages()):target)
    .filter(page=>!page.isClosed())
  const clicked=new Set()
  const end=Date.now()+10000
  while(Date.now()<end){
    const active=[]
    for(const page of pages){
      const frame=page.frameLocator('#game iframe')
      const scope=await page.locator('#readyStrip').isVisible()?page:frame
      const toggle=scope.locator('#readyStrip:visible #readyToggle:visible')
      if(!await toggle.isVisible())continue
      active.push(scope)
      if(await toggle.getAttribute('aria-pressed')==='true'||clicked.has(page))continue
      await toggle.click()
      clicked.add(page)
      await page.locator('#game iframe').focus()
    }
    if(active.length&&(await Promise.all(active.map(page=>
      page.locator('#readyStrip[data-all="true"] #readyToggle[aria-pressed="true"]').isVisible()
    ))).every(Boolean))return
    await sleep(50)
  }
  const state=await Promise.all(pages.map(page=>page.evaluate(()=>document.querySelector('#readyStrip')?.textContent||document.querySelector('#game iframe')?.contentDocument?.querySelector('#readyStrip')?.textContent)))
  throw Error('Ready check did not complete: '+JSON.stringify(state))
}

// The full-room scenarios mix two browser players with ten socket clients.
module.exports.socketPlayers=async function socketPlayers(host,game,players){
  if(!players.length)return
  await host.waitForFunction(count=>window.PARTY.ready?.players.length===count,players.length+2)
  const key=await host.evaluate(()=>window.PARTY.ready.key)
  for(const p of players)p.party.send(JSON.stringify({type:'ready',game,key,ready:true}))
}
