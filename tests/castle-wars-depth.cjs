const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {writeFileSync,mkdirSync}=require('node:fs')
const assert=require('node:assert/strict')
const exe=process.argv[2]&&require('node:path').resolve(process.argv[2])
const server=spawn(exe||process.execPath,exe?['--test']:['app/server.mjs','--test'],{windowsHide:true})
let browser
async function test(){
  const url=await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>fail(Error('Serverstart')),20000)
    server.stdout.on('data',d=>{
      const u=String(d).match(/http:\/\/127\.0\.0\.1:\d+/)
      if(u){clearTimeout(timer);ok(u[0])}
    })
  })
  browser=await chromium.launch({channel:process.env.CW_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  const pictures=await page.evaluate(async()=>{
    const {WarView}=await import('/thronewars/war-view.js')
    const {formation,fortStages}=await import('/thronewars/kingdoms.js')
    const {fighter}=await import('/thronewars/arsenal.js')
    const {chestSprite,drawChest}=await import('/thronewars/treasure.js')
    const {readPitch}=await import('/castle/perspective.js')
    const {forecast}=await import('/castle/weather.js')
    const canvas=document.createElement('canvas'),mini=document.createElement('canvas')
    canvas.style.cssText='width:960px;height:600px'
    document.body.appendChild(document.createElement('div')).appendChild(canvas)
    const v=new WarView(canvas,mini,()=>{})
    const check=(test,msg)=>{if(!test)throw Error(msg)}
    const shots={}
    const sheet=document.createElement('canvas'),tile=document.createElement('canvas')
    sheet.width=960;sheet.height=128*7
    tile.width=tile.height=160
    const gallery=sheet.getContext('2d'),sprite=tile.getContext('2d')
    check(chestSprite.naturalWidth===52&&chestSprite.naturalHeight===52,'Schatzkiste · Spritegröße')
    drawChest(sprite,80,100,52,false,0)
    const chestPixels=sprite.getImageData(54,57,52,52).data
    check(chestPixels[3]===0&&chestPixels[(26*52+26)*4+3]===255,'Schatzkiste · Transparenz')
    sprite.clearRect(0,0,160,160)
    drawChest(sprite,80,100,34,false,0,true)
    check(sprite.getImageData(80,90,1,1).data[3]===255,'Schatzkiste · Minikarte')
    sprite.imageSmoothingEnabled=false
    gallery.fillStyle='#21313c'
    gallery.fillRect(0,0,sheet.width,sheet.height)
    for(let i=0;i<8;i++)for(let pose=0;pose<12;pose++){
      sprite.clearRect(0,0,160,160)
      fighter(sprite,1,pose,i*Math.PI/4,80,80,68,'#44aaff',1)
      const pixels=sprite.getImageData(0,0,160,160).data
      let visible=0
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]){
        visible++
        const x=(j>>2)%160,y=Math.floor(j/640)
        check(x>0&&x<159&&y>0&&y<159,'Severin am Rand '+i+' / '+pose)
      }
      check(visible>100,'Severin fehlt '+i+' / '+pose)
      const row=[0,2,5,6,8,9,11].indexOf(pose)
      if(row>=0)gallery.drawImage(tile,20,0,120,128,i*120,row*128,120,128)
    }
    shots.severin=sheet.toDataURL().split(',')[1]
    sheet.width=8*96;sheet.height=8*96
    gallery.imageSmoothingEnabled=false
    for(const row of [40,41])for(let i=0;i<8;i++)for(let pose=0;pose<=8;pose++){
      sprite.clearRect(0,0,160,160)
      fighter(sprite,row,pose,Math.PI*i/4,48,48,49,'#ff5555')
      const pixels=sprite.getImageData(0,0,96,96).data
      let drawn=0
      for(let j=3;j<pixels.length;j+=4)if(pixels[j])drawn++
      check(drawn>400,'Leere Belagerungsgrafik '+[row,i,pose])
      if(pose>=5)gallery.drawImage(tile,0,0,96,96,i*96,((row-40)*4+pose-5)*96,96,96)
    }
    shots.siege=sheet.toDataURL().split(',')[1]
    sheet.width=960
    for(const land of [0,1,2,3,4,5]){
      const slots=formation(land===0?12:2,2,false)
      const side=land%2
      v.load({seed:438,options:{land,grouped:true},side,slots})
      const f=v.byId.get(side)
      const players=slots.map((p,id)=>({...p,id,target:1-p.team,plots:[0,1,2,3].map(kind=>({kind,level:1,ready:12}))}))
      const units=Array.from({length:6},(_,i)=>[i,side,side?6:3,f.gate.x+34*(i%3),f.gate.y+39*Math.floor(i/3),0,0,0,100,0,0,1,100])
      const state={players,forts:v.map.castles.map(f=>({hp:f.max})),units,tick:100,shots:[]}
      v.update(state)
      v.home()
      check(v.scene.depth,'WebGL2 '+land)
      if(!land){
        canvas.dispatchEvent(new WheelEvent('wheel',{shiftKey:true,deltaX:-160}))
        check(readPitch()===14,'Winkel speichern')
        for(let i=0;i<20;i++)v.scene.move(v,.06,null)
        check(v.scene.pitch===14,'Neigung')
      }else check(v.scene.pitch===14,'Winkel laden')
      v.scene.pitch=28
      v.scale(1.25)
      v.draw(3000)
      const loc=v.scene.project(f.x,f.y),pick=v.world(loc.x,loc.y)
      check(v.hit(pick)?.id===side&&Math.hypot(f.x-pick.x,f.y-pick.y)<.05,'Burgauswahl')
      for(const x of [1,480,959])for(const y of [1,300,599]){
        const a=v.world(x,y),b=v.scene.project(a.x,a.y)
        check(Math.hypot(x-b.x,y-b.y)<.05,'Projektion')
      }
      check(forecast(land,v.scene.state.wave).kind===['rain','snow','mist','embers','dust','ash'][land],'Wetter')
      const picture=()=>canvas.toDataURL().split(',')[1]
      const fortBar=(level,fraction,color)=>{
        const {x,y,k}=v.scene.project(f.x,f.y)
        const foot=Math.round(y+fortStages[level-1].width*k*87/188)
        const ctx=canvas.getContext('2d')
        const pixel=u=>Array.from(ctx.getImageData(Math.round(x+(u-.5)*125*k),foot+2,1,1).data).slice(0,3).join(',')
        check(pixel(.15)===color,'Burg-LP unter der Burg '+land+' / '+pixel(.15))
        if(fraction<1)check(pixel(.9)==='20,13,16','Dunkler Balkenhintergrund')
      }
      fortBar(1,1,'97,199,84')
      if(!land)shots.day=picture()
      if(land===1)shots.snow=picture()
      if(land<2){
        const building=players.map(p=>p.id!==side?p:{...p,plots:p.plots.map((b,i)=>({...b,ready:130+i*5,upgrading:i===1}))})
        const forts=v.map.castles.map(a=>({id:a.id,hp:a.max,max:a.max,level:1,
          ...(a.id===side?{shop:{ready:140},expansion:{ready:165}}:{})}))
        v.update({...state,players:building,forts,tick:110})
        v.draw(v.received+60)
        shots['build'+land]=picture()
        v.update({...state,players:building,forts,tick:128})
        v.draw(v.received+60)
        shots['upgrade'+land]=picture()
        v.update(state)
      }
      const damaged=hp=>v.map.castles.map(a=>({id:a.id,hp:a.id===side?hp:a.max,max:a.max,
        level:3,...(a.id===side?{shop:{ready:42},fallen:hp?undefined:104}:{})}))
      const siege={...state,forts:damaged(f.max-56),tick:101,cues:[
        ['fortDamage',side,40],['fortDamage',side,16],['health',side,units[0][3],units[0][4],-9]
      ]}
      v.update(siege)
      const attackTime=v.received
      v.draw(attackTime+160)
      const damage=v.scene.numbers.filter(b=>b.fortId===side)
      check(damage.map(b=>b.amount).join(',')==='-40,-16','Beide Burgtreffer bleiben einzeln')
      check(v.scene.numbers.length===3,'Gleich nummerierte Einheit bleibt getrennt')
      if(land<2)shots['fortDamage'+land]=picture()
      v.update(siege)
      check(v.scene.numbers.length===3,'Kein doppelter Burgschaden')
      v.draw(attackTime+2250)
      check(!v.scene.numbers.length,'Burgschaden ausgeblendet')
      v.update(state)
      v.update({...state,forts:damaged(f.max*.6),tick:101})
      v.draw(v.received+80)
      fortBar(3,.6,'255,205,69')
      if(!land)shots.fire=picture()
      v.update({...state,forts:damaged(f.max*.3),tick:102})
      v.draw(v.received+80)
      fortBar(3,.3,'237,75,49')
      if(!land)shots.blaze=picture()
      const wrecked={...state,forts:damaged(0),tick:104}
      v.update(wrecked)
      check(v.scene.fx.filter(a=>a.action==='breach').length===1,'Burgexplosion')
      check(v.scene.fx.filter(a=>a.action==='blast').length===5,'Vier Gebäude und Händler')
      const start=v.received
      v.draw(start+235)
      if(!land)shots.destruction=picture()
      v.update({...wrecked,tick:105})
      check(v.scene.fx.length===6,'Keine doppelte Zerstörung')
      v.draw(start+1500)
      check(!v.scene.fx.length,'Trümmer abgeklungen')
      if(!land)shots.ruins=picture()
      if(land===1)shots.orcRuins=picture()
      v.update(null)
      v.update(wrecked)
      v.draw(v.received+50)
      check(!v.scene.fx.length&&!v.scene.shake&&!v.scene.numbers.length,'Wiederbeitritt ohne Explosion oder Schadenszahl')
      v.update(state)
      if(!land){
        const chest={x:f.gate.x+150,y:f.gate.y,at:200,expires:1600}
        const glow=()=>v.scene.lights.find(l=>l.x===chest.x&&l.y===chest.y&&l.color==='#ffb619')
        const hero=[90,side,1,f.gate.x,f.gate.y,0,0,0,285,0,5,1,285,false,'',1]
        v.update({...state,chest,units:[...units,hero]})
        v.focus(chest)
        v.draw(3100)
        check(!glow(),'Keine Beleuchtung während der Ankündigung')
        shots.preview=picture()
        v.update({...state,chest,tick:200,units:[...units,hero]})
        v.draw(3200)
        shots.chest=picture()
        const day=glow()
        check(day?.power>0&&day.r>=60&&day.r<=68,'Halbierter Lichtradius am Fundort')
        v.draw(3720)
        check(glow().power!==day.power,'Pulsierendes Licht')
        v.update({...state,chest,tick:1200,units:[...units,hero]})
        v.draw(3800)
        check(glow().r>=71&&glow().r<=79,'Halbierter Lichtschein bei Nacht')
        shots.chestNight=picture()
        const x=chest.x+96,y=chest.y+60
        const enemy=[91,1,6,x,y,0,0,0,10,0,0,1,100]
        v.update({...state,chest,tick:1201,units:[...units,hero,enemy]})
        const kill={...state,chest,tick:1202,units:[...units,hero],cues:[['fallen',91],['bounty',side,x,y,2]]}
        v.update(kill)
        const start=v.received
        v.draw(start+320)
        shots.bounty=picture()
        v.update(kill)
        check(v.scene.numbers.length===1,'Keine doppelte Goldzahl bei wiederholtem Frame')
        const layer=document.createElement('canvas')
        layer.width=canvas.width;layer.height=canvas.height
        const ink=layer.getContext('2d')
        const sample=age=>{
          ink.clearRect(0,0,layer.width,layer.height)
          v.scene.drawNumbers(ink,start+age)
          const pixels=ink.getImageData(0,0,layer.width,layer.height).data
          let alpha=0,top=Infinity
          for(let j=3;j<pixels.length;j+=4)if(pixels[j]){
            alpha+=pixels[j];top=Math.min(top,Math.floor(j/4/layer.width))
          }
          return {alpha,top}
        }
        const early=sample(100),late=sample(1350)
        check(early.alpha>late.alpha&&late.alpha>0&&late.top<early.top-25,'Gold steigt auf und verblasst')
        check(!sample(1800).alpha&&!v.scene.numbers.length,'Goldzahl entfernt')
        const group=[...units,hero,...[0,1,2,3].map(i=>[91+i,1,6,x+42*i,y,0,0,0,76,0,0,1,100])]
        v.update({...state,chest,tick:1203,units:group})
        const combat={...state,chest,tick:1204,units:group.slice(0,-1),cues:[
          ['health',91,x,y,-10],['health',91,x,y,-8],['health',91,x,y,18],
          ['health',92,x+42,y,24],['health',93,x+84,y,-14],
          ['health',94,x+126,y,-76],['fallen',94],['bounty',side,x+126,y,2]
        ]}
        v.update(combat)
        const hitTime=v.received
        v.draw(hitTime+270)
        shots.health=picture()
        check(v.scene.numbers.map(b=>b.amount).join(',')==='-10,-8,18,24,-14,-76,2','Trefferfolge mit Schaden, Heilung und Gold')
        const colorsAt=age=>{
          ink.clearRect(0,0,layer.width,layer.height)
          v.scene.drawNumbers(ink,hitTime+age)
          const pixels=ink.getImageData(0,0,layer.width,layer.height).data
          let red=0,green=0
          for(let j=0;j<pixels.length;j+=4){
            if(pixels[j]>195&&pixels[j+1]<120)red+=pixels[j+3]
            if(pixels[j+1]>195&&pixels[j]<140)green+=pixels[j+3]
          }
          return [red,green]
        }
        const bright=colorsAt(270),faded=colorsAt(1950)
        check(bright.every((value,i)=>value>faded[i]&&faded[i]>0),'Rot und Grün blenden aus '+bright+' / '+faded)
        v.draw(hitTime+2250)
        check(!v.scene.numbers.length,'Trefferfolge ausgeblendet')
        // Record the actual glyph positions for two hits arriving in different packets.
        const trace=ms=>{
          const output=[]
          const ctx={canvas,save(){},restore(){},drawImage(tile,x,y){
            output.push({x,y,alpha:this.globalAlpha,font:tile.getContext('2d').font})
          }}
          v.scene.drawNumbers(ctx,ms)
          return output
        }
        v.update({...combat,tick:1203,cues:[]})
        v.update({...combat,tick:1204,cues:[['health',91,x,y,-15]]})
        const first=v.received
        const one=trace(first+220)
        v.scene.receive({...combat,tick:1205,cues:[['health',91,x,y,-33]]},v.state,first+260,1)
        const middle=trace(first+320),both=trace(first+510)
        check(one.length===1&&both.length===2&&both[1].y<middle[1].y&&middle[1].y<one[0].y,'Älterer Treffer rückt nach oben')
        check(both[0].font.includes('22px')&&both[1].font.includes('18px')&&both[0].alpha>both[1].alpha,'Neuster Treffer unten groß und hell')
        v.draw(first+510)
        shots.sequence=picture()
        v.update({...state,chest,tick:200,units:[...units,hero]})
        const hp=v.scene.project(hero[3],hero[4])
        v.box={origin:{x:hp.x-65,y:hp.y-88},end:{x:hp.x+50,y:hp.y+15}}
        check(v.heroInside(v.box),'Eigener Held in Auswahl')
        check(!v.heroInside({origin:{x:0,y:0},end:{x:10,y:15}}),'Leere Auswahl')
        v.draw(3250)
        shots.selection=picture()
        v.box=null
        let move
        v.heroOrder=p=>{move=p}
        const pos=v.scene.project(chest.x,chest.y)
        v.destination(pos.x,pos.y)
        check(move?.x===chest.x&&move.y===chest.y,'Kiste per Rechtsklick')
        v.home()
        const forts=v.map.castles.map(f=>({id:f.id,hp:f.max,shield:f.id===side?280:0,market:{building:false}}))
        const publicPlayers=players.map(p=>p.id===side?p:{...p,plots:undefined,buildings:[{kind:1,level:2,building:false},{kind:2,level:1,building:true}]})
        v.update({...state,players:publicPlayers,forts,tick:220})
        v.draw(3400)
        check(!glow(),'Kein Licht nach Einsammeln')
        shots.shield=picture()
        v.focus(v.byId.get(1))
        v.draw(3500)
        shots.enemy=picture()
        v.home()
        v.update(state)
      }
      state.tick=1200
      v.draw(3000)
      check(v.scene.night>.9&&v.scene.lights.length&&v.scene.state.wave===3,'Nachtlicht')
      if(!land)shots.night=picture()
      if(!land){
        const shots=['shell','axe','arrow','siegeBolt','ice','magic','lightning','death'].map((type,i)=>
          [f.x-155,f.y-120+i*38,type,f.x+170,f.y-120+i*38,4,8,22,16])
        const fight={...state,tick:1202,shots,units:units.slice(1),
          cues:[['fallen',0],['impact','shell',f.x+135,f.y+86],['impact','ice',f.x+109,f.y+55]]}
        v.update(fight)
        v.draw(v.received+80)
        check(v.scene.shots.length===shots.length&&v.scene.fallen.length===1,'Geschosse und Treffer')
        v.draw(v.received+900)
        v.draw(v.received+5400)
        v.draw(v.received+15001)
        check(!v.scene.fallen.length,'Überreste ausgeblendet')
        v.update(state)
      }
      state.tick=1580
      v.draw(3100)
      check(v.scene.state.wave===4,'Wetterwechsel')
      v.fit();v.draw(3200)
      check(!v.scene.depth&&mini.hidden,'Übersicht')
      if(land<=3){
        const zoom=v.z
        v.z=1
        sheet.height=480
        gallery.imageSmoothingEnabled=false
        for(const race of [0,1])for(const [i,stage] of fortStages.entries()){
          const f={x:120+i*240,y:120+race*240,team:race,race}
          v.paintFort(gallery,{f,hp:stage.hp,width:stage.width,level:i+1})
          const pixels=gallery.getImageData(f.x-120,f.y-120,240,240).data
          check(pixels.some((v,i)=>i%4===3&&v),'Fehlende Burg '+race+' / '+stage.name)
        }
        v.z=zoom
        shots[land?'stages'+land:'stages']=sheet.toDataURL().split(',')[1]
      }
    }
    v.home()
    v.scene.renderer.lost=()=>true
    v.draw(3300)
    check(!v.scene.depth&&v.scene.noDepth,'2D nach Kontextverlust')
    // Sample the actual landing pixels on a night map, without weather over them.
    const scene=v.scene,ctx=canvas.getContext('2d')
    v.state.tick=1200
    scene.fallen=[{x:Math.round(v.x),y:Math.round(v.y),r:1.6,start:0,type:'blood',gore:2,fallen:{row:6,angle:0}}]
    const frames=[760,880,1000,1120,1240].map((ms,i)=>{
      ctx.save()
      scene.ground(v,ctx,[],ms,1,null,[])
      ctx.restore()
      if(i===0){sheet.width=5*240;sheet.height=200}
      gallery.drawImage(canvas,360,200,240,200,i*240,0,240,200)
      return ctx.getImageData(360,200,240,200).data
    })
    const brightest=[]
    for(let i=0;i<frames[0].length;i+=4)if(frames[0][i]>195&&frames[4][i]<140)brightest.push(i)
    check(brightest.length>30,'Helle Fragmente bei der Landung')
    const light=frames.map(pixels=>brightest.reduce((n,i)=>n+pixels[i],0)/brightest.length)
    check(light.slice(1).every((n,i)=>n<light[i]-3),'Nachtlicht blendet weich über '+light)
    shots.settle=sheet.toDataURL().split(',')[1]
    v.scene.dispose()
    return shots
  })
  assert.notEqual(pictures.day,pictures.night)
  assert.notEqual(pictures.fire,pictures.blaze)
  assert.notEqual(pictures.build0,pictures.upgrade0)
  assert.notEqual(pictures.build1,pictures.upgrade1)
  assert.notEqual(pictures.destruction,pictures.ruins)
  assert.notEqual(pictures.preview,pictures.chest)
  assert.notEqual(pictures.stages,pictures.stages1)
  mkdirSync('out',{recursive:true})
  for(const [name,data] of Object.entries(pictures))writeFileSync('out/castle-wars-'+name+'.png',Buffer.from(data,'base64'))
  assert.deepEqual(errors,[])
  console.log('Castle Wars · WebGL 2, 6 Landschaften, Burgbrand, Zerstörung, Ruinen, Wetter, Nachtlicht, Winkel, Auswahl und 2D OK')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.kill();await browser?.close()})
