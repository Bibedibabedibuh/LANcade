// Graphics settings are local to the same profile as the key bindings.
;(()=>{
'use strict'
const fields={
  aimgott:'range',bugbusters:'field',brickstorm:'field',cableclash:'grid',castle:'world',dagebaem:'gameCanvas',
  galaxy:'game',galopp:'track',hoehenrausch:'tower',jetoni:'board',jetpackjumble:'race',
  jumpprix:'scene',kart95:'screen',kickring:'pitch',kronenkrawall:'realm',vectorfall:'race',funtracks:'race',motocross:'race',panic:'field',
  rohrkrepierer:'field',rtminigolf:'course',tauziehen:'canyon',
  toyboxtnt:'board',triggerfriends:'board'
}
// Galopp renders its own pixel grid directly, without a second filter frame.
const pixelGames=new Set(['bugbusters','brickstorm','cableclash','galaxy','hoehenrausch','jetpackjumble','jumpprix','panic','rohrkrepierer','toyboxtnt','triggerfriends'])
const presets={
  original:['Original',{}],
  pixel:['Pixel Perfect',{smooth:0}],
  sharp:['Sharp Bilinear',{smooth:50}],
  crt:['CRT Classic',{lines:54,shade:26,contrast:109}],
  arcade:['Arcade Deluxe',{lines:35,glow:46,sat:126,contrast:113,shade:24}],
  tv:['Retro TV',{smooth:100,curve:33,lines:26,noise:16,fringe:36,shade:42,glow:24,sat:86}],
  green:['Game Boy',{palette:1,smooth:0}],
  amber:['Amber Monitor',{palette:2,glow:50,lines:42,shade:38}],
  dos:['DOS Classic',{palette:3,smooth:0,contrast:108}]
}
const sliders={
  lines:['Scanlines','Scanlines'],glow:['Leuchteffekt','Bloom'],curve:['Bildwölbung','Curvature'],
  smooth:['Pixelglättung','Pixel smoothing'],sat:['Sättigung','Saturation',0,200],
  contrast:['Kontrast','Contrast',50,160],light:['Helligkeit','Brightness',50,150],
  fringe:['Farbsäume','Color fringing'],shade:['Vignette','Vignette'],noise:['Bildrauschen','Noise']
}
function preset(id,menus=false){
  return {id,menus,lines:0,glow:0,curve:0,smooth:50,sat:100,contrast:100,light:100,
    fringe:0,shade:0,noise:0,palette:0,...presets[id][1]}
}
function valid(value){
  if(!value||!Object.hasOwn(presets,value.id))return null
  const p=preset(value.id,value.menus===true)
  for(const [key,[,,min=0,max=100]] of Object.entries(sliders)){
    if(Number.isFinite(value[key]))p[key]=Math.max(min,Math.min(max,value[key]))
  }
  return p
}
const $=id=>document.getElementById(id)
const dialog=$('retroDialog'),body=$('retroBody')
const en=()=>document.documentElement.lang==='en'
const t=(de,english)=>en()?english:de
let game=null,key='',prefs={games:{}},room,preview,previewFrame,draft,reset=false
// Motion is profile-wide, independent of custom per-game display presets.
const motion=window.LANcadeMotion
const effective=p=>motion.matches&&p.noise?{...p,noise:0}:p
function motionLabels(){
  $('effectsNormal').ariaPressed=String(!motion.matches)
  $('effectsReduced').ariaPressed=String(motion.matches)
  $('retro-noise').disabled=motion.matches
}
motion.addEventListener('change',()=>{
  if(dialog.open)motionLabels()
  room?.apply(dialog.open?draft:current())
})
const standard=()=>preset(game==='galaxy'?'pixel':pixelGames.has(game)?'sharp':'original')
const shared=()=>prefs.global||standard()
const current=()=>prefs.games[game]?.inherited?shared():prefs.games[game]||shared()
function profile(id){
  $('lobbyGraphics').disabled=!id
  const next=id?'lancade.retro.v1.'+id:''
  if(next===key)return
  if(dialog.open)dialog.close()
  key=next
  prefs={games:{}}
  try{
    const saved=key&&JSON.parse(localStorage.getItem(key))
    prefs.global=valid(saved?.global)
    if(typeof saved?.reduced==='boolean')prefs.reduced=saved.reduced
    for(const name of Object.keys(fields)){
      const custom=valid(saved?.games?.[name])
      if(custom)prefs.games[name]={...custom,inherited:saved.games[name].inherited===true}
    }
    // Preserve pre-existing Galaxy Brawl display choices on first use.
    if(key&&!saved){
      const old=JSON.parse(localStorage.getItem('lancade.galaxy.v1.'+id))
      if(old&&(old.crt||old.bilinear===false)){
        const legacy=preset(old.crt?'crt':'pixel')
        if(old.bilinear===false)legacy.smooth=0
        prefs.games.galaxy=legacy
        localStorage.setItem(key,JSON.stringify(prefs))
      }
    }
  }catch{}
  motion.use(prefs.reduced)
  room?.apply(current())
}
function same(p){
  const base=preset(p.id)
  return Object.keys(sliders).every(k=>p[k]===base[k])
}
function shortcut(e){
  if(e.code!=='F4'||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  e.preventDefault();e.stopImmediatePropagation()
  if(dialog.open)dialog.close()
  else open()
}
function mount(id){
  if(dialog.open)dialog.close()
  room?.dispose();room=null;game=id
}
function attach(frame){
  room?.dispose()
  const win=frame.contentWindow,doc=frame.contentDocument
  win.addEventListener('keydown',shortcut,true)
  const field=doc.getElementById(fields[game])
  let surface,source,settings,style,layout,wallpaper,raf,oldOpacity,nextCheck=0,stamp=0
  const inMenu=()=>doc.body.classList.contains('lc-pre')
  const target=()=>inMenu()?doc.querySelector('.lc-wall img'):field
  function remove(){
    if(game==='galaxy')field?.removeAttribute('data-retro-source')
    if(!source)return
    source.style.removeProperty('opacity')
    if(oldOpacity)source.style.opacity=oldOpacity
    source.removeAttribute('data-retro-source')
    source.releaseFrame?.()
    surface.canvas.remove()
    source=wallpaper=null
  }
  function position(el,menu){
    const w=el.clientWidth,h=el.clientHeight
    if(!w||!h||menu&&!el.naturalWidth)return false
    const css=win.getComputedStyle(el)
    if(css.visibility==='hidden'||css.display==='none')return false
    if(source!==el){
      remove()
      surface??=retroSurface(doc)
      source=el;oldOpacity=el.style.opacity
      const layer=surface.canvas
      el.after(layer)
      style=layer.style
      style.cssText='pointer-events:none!important;display:block!important;box-sizing:border-box!important;margin:0!important;padding:0!important;border:none!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;inset:auto;'
      el.dataset.retroSource=settings.id
      layer.dataset.profile=settings.id
      layout=''
    }
    const x=el.offsetLeft+el.clientLeft,y=el.offsetTop+el.clientTop
    const signature=[x,y,w,h,css.transform,css.zIndex,css.position,css.maskImage].join('|')
    if(signature===layout)return true
    layout=signature
    Object.assign(style,{position:css.position==='fixed'?'fixed':'absolute',left:x+'px',top:y+'px',
      width:w+'px',height:h+'px',transform:css.transform,transformOrigin:css.transformOrigin,
      borderRadius:css.borderRadius,zIndex:css.zIndex,maskImage:css.maskImage,background:css.background})
    if(menu){
      // Match the cover crop and focal point of this particular wallpaper.
      wallpaper=doc.createElement('canvas')
      wallpaper.width=w;wallpaper.height=h
      const [u,v]=css.objectPosition.split(' ').map(value=>parseFloat(value)/100)
      const scale=Math.max(w/el.naturalWidth,h/el.naturalHeight)
      const dw=el.naturalWidth*scale,dh=el.naturalHeight*scale
      wallpaper.getContext('2d').drawImage(el,(w-dw)*u,(h-dh)*v,dw,dh)
      stamp=0
    }
    return true
  }
  function tick(now){
    if(doc.hidden)return
    const menu=inMenu(),el=target()
    if(!el||menu&&!settings.menus){remove();return}
    try{
      if(source!==el||now>=nextCheck||source.clientWidth!==parseInt(style.width)||source.clientHeight!==parseInt(style.height)){
        nextCheck=now+180
        if(!position(el,menu)){remove();raf=win.requestAnimationFrame(tick);return}
      }
      if(!menu||!stamp||settings.noise&&now-stamp>=65){
        // Compose UI and playfield together only when a frame will be shown.
        if(source.composeFrame&&!surface.accelerated&&stamp&&now-stamp<45){
          raf=win.requestAnimationFrame(tick);return
        }
        source.composeFrame?.(settings)
        surface.paint(wallpaper||source,settings,source.clientWidth,source.clientHeight,now,menu||!stamp)
        source.style.opacity='0'
        stamp=now
      }
      if(!menu||settings.noise)raf=win.requestAnimationFrame(tick)
    }catch(error){
      remove()
      console.warn('LANcade Retro',error)
    }
  }
  // Map absolute pointer coordinates back to the curved picture. Composited
  // controls use the same coordinates to look up the underlying DOM target.
  function unwarp(e){
    if(!settings.curve||inMenu()||!source||doc.pointerLockElement)return
    if(e.target!==source&&!source.curvedInput)return
    const box=source.getBoundingClientRect()
    if(!box.width||!box.height)return
    const u=(e.clientX-box.left)*2/box.width-1,v=(e.clientY-box.top)*2/box.height-1
    const k=settings.curve*.00036*(u*u+v*v-.65)
    if(source.curvedInput){
      source.curvedInput(e,e.clientX+u*k*box.width,e.clientY+v*k*box.height)
      return
    }
    Object.defineProperties(e,{clientX:{value:e.clientX+u*k*box.width},clientY:{value:e.clientY+v*k*box.height}})
  }
  const pointerEvents=['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup','click','contextmenu']
  if(field?.curvedInput)pointerEvents.push('wheel')
  for(const name of pointerEvents)win.addEventListener(name,unwarp,{capture:true,passive:false})
  function refresh(){
    win.cancelAnimationFrame(raf)
    remove();stamp=nextCheck=0
    const active=settings.id!=='original'||!same(settings)
    const root=doc.body
    root.toggleAttribute('data-retro-menu',active&&settings.menus)
    if(active&&settings.menus){
      const tint=['','grayscale(1) sepia(1) hue-rotate(43deg) saturate(1.7)','grayscale(1) sepia(1) saturate(2.4)','saturate(1.15)'][settings.palette]
      root.style.setProperty('--retro-color',tint+' saturate('+settings.sat+'%) contrast('+settings.contrast+'%) brightness('+settings.light+'%)')
      root.style.setProperty('--retro-scan',settings.lines*.0025)
    }
    if(!active)return
    // Galaxy renders native pixels and a separate high-resolution HUD. Avoid
    // downsampling its unfiltered image into the retro surface's GPU budget.
    if(game==='galaxy'&&!inMenu()&&settings.id==='pixel'&&same(settings)){
      field.dataset.retroSource='pixel'
      return
    }
    if(!inMenu()||settings.menus)raf=win.requestAnimationFrame(tick)
  }
  let menuPhase=inMenu()
  const observer=new win.MutationObserver(()=>{
    if(menuPhase!==inMenu()){menuPhase=inMenu();refresh()}
  })
  observer.observe(doc.body,{attributes:true,attributeFilter:['class']})
  win.addEventListener('resize',refresh)
  doc.addEventListener('visibilitychange',refresh)
  room={target,apply(p){win.LANcadeMotion?.use(motion.matches);settings=effective(p);refresh()},dispose(){
    for(const name of pointerEvents)win.removeEventListener(name,unwarp,true)
    observer.disconnect();win.cancelAnimationFrame(raf);remove();surface?.dispose()
    win.removeEventListener('keydown',shortcut,true)
    win.removeEventListener('resize',refresh)
    doc.removeEventListener('visibilitychange',refresh)
  }}
  room.apply(current())
}
function gameOverrides(){
  const pending=new Set()
  const entries=Object.entries(prefs.games)
    .filter(([,p])=>!p.inherited)
    .map(([id,p])=>({id,p,title:PARTY.gameInfo(id).title}))
    .sort((a,b)=>a.title.localeCompare(b.title,en()?'en':'de'))
  const section=document.createElement('section')
  section.className='retro-overrides'
  section.innerHTML=`<div><h3 aria-live="polite"></h3><button class="soft" id="retroAll"></button></div>
    <ul></ul><p></p>`
  body.querySelector('.retro-actions').before(section)
  const all=$('retroAll'),list=section.querySelector('ul')
  section.querySelector('p').textContent=entries.length?
    t('„Übernehmen“ aktiviert den globalen Standard für die gewählten Spiele. Eigene Werte bleiben gespeichert.',
      'Apply switches the selected games to global settings. Your custom values stay saved.'):
    t('Alle Spiele nutzen die globalen Einstellungen.','All games use global settings.')
  const rows=entries.map(({id,p,title})=>{
    const row=document.createElement('li')
    row.innerHTML='<div><strong></strong><span></span></div><button class="soft"></button>'
    row.querySelector('strong').textContent=title
    const button=row.querySelector('button')
    button.dataset.override=id
    button.onclick=()=>{
      if(pending.has(id))pending.delete(id)
      else pending.add(id)
      update()
    }
    list.append(row)
    return ()=>{
      const selected=pending.has(id)
      row.classList.toggle('pending',selected)
      row.querySelector('span').textContent=selected?t('Wechselt zu Global','Switching to global'):
        presets[p.id][0]+(same(p)?'':t(' · Angepasst',' · Custom'))
      button.textContent=selected?t('Rückgängig','Undo'):t('Global nutzen','Use global')
      button.ariaLabel=button.textContent+' · '+title
    }
  })
  function update(){
    const count=entries.length-pending.size
    section.querySelector('h3').textContent=t('Eigene Spieleinstellungen','Custom game settings')+' · '+count
    all.hidden=!entries.length
    all.textContent=count?t('Alle auf Global setzen','Use global for all'):t('Alle zurücknehmen','Undo all')
    for(const refresh of rows)refresh()
  }
  all.onclick=()=>{
    if(pending.size===entries.length)pending.clear()
    else for(const {id} of entries)pending.add(id)
    update()
  }
  update()
  return pending
}
function open(){
  if(!key||dialog.open||document.querySelector('dialog[open]'))return
  const doc=$('game').querySelector('iframe')?.contentDocument
  if(doc?.pointerLockElement)doc.exitPointerLock()
  if(doc?.fullscreenElement)doc.exitFullscreen().catch(()=>{})
  let reduced=prefs.reduced
  let inherited=!!game&&(!prefs.games[game]||prefs.games[game].inherited)
  let custom=prefs.games[game]&&{...prefs.games[game]}
  draft={...current()}
  reset=!game&&!prefs.global
  const info=PARTY.gameInfo(game||'galaxy')
  const fallback=new Image()
  fallback.src=info.wallpaper
  const label=game?info.title:t('Alle Spiele','All games')
  dialog.querySelector('.x').ariaLabel=t('Schließen','Close')
  body.innerHTML=`
    <div class="retro-head"><div class="retro-kicker"></div><h2 id="retroTitle">${t('Grafik & Retro','Graphics & Retro')}</h2></div>
    <section class="retro-effects">
      <div><h3 id="effectsTitle">${t('Grafische Effekte','Visual effects')}</h3>
        <p id="effectsHint">${t('Für alle Spiele auf diesem Gerät. Reduziert Kamerabeben, Lichtblitze und Partikel.','For all games on this device. Reduces camera shake, flashes and particles.')}</p></div>
      <div class="retro-mode" role="group" aria-labelledby="effectsTitle" aria-describedby="effectsHint">
        <button id="effectsNormal">Normal</button><button id="effectsReduced">${t('Reduziert','Reduced')}</button>
      </div>
    </section>
    ${game?`<div class="retro-mode" role="group" aria-label="${t('Grafikeinstellungen','Graphics settings')}">
      <button id="retroGlobal">${t('Global nutzen','Use global')}</button>
      <button id="retroCustom">${t('Eigene Einstellungen','Custom settings')}</button>
    </div>`:''}
    <div class="retro-grid">
      <section>
        <button type="button" class="retro-image" id="retroZoom" aria-pressed="false"><span id="retroPreview"></span><span id="retroZoomLabel"></span></button>
        <div id="retroProfiles" role="group" aria-label="${t('Grafikprofil','Display preset')}"></div>
        <p id="retroInfo" aria-live="polite"></p>
      </section>
      <section>
        <h3>${t('Feinabstimmung','Fine tuning')}</h3>
        <div id="retroSliders"></div>
        <details id="retroExtra"><summary>${t('Erweiterte Einstellungen','Advanced settings')}</summary></details>
        <label class="retro-check"><input id="retroMenu" type="checkbox">${t('Auch auf Spielmenüs anwenden','Also apply to game menus')}</label>
        <p id="retroScope"></p>
      </section>
    </div>
    <div class="retro-actions"><button class="soft" id="retroReset">${t('Standard','Default')}</button>
      <button class="soft" id="retroCancel">${t('Abbrechen','Cancel')}</button>
      <button id="retroApply">${t('Übernehmen','Apply')}</button></div>`
  body.querySelector('.retro-kicker').textContent=label
  const pending=game?null:gameOverrides()
  function selectMode(useGlobal){
    if(inherited===useGlobal)return
    if(!inherited)custom=draft
    inherited=useGlobal
    draft=inherited?{...shared()}:custom||{...shared()}
    show()
  }
  if(game){
    $('retroGlobal').onclick=()=>selectMode(true)
    $('retroCustom').onclick=()=>selectMode(false)
  }
  function edit(){
    inherited=false
    reset=false
  }
  const desc={
    original:t('Unveränderte Darstellung des Spiels.','The game’s original rendering.'),
    pixel:t('Klare Pixelkanten ohne Glättung.','Crisp pixel edges without smoothing.'),
    sharp:t('Scharfe Pixel mit ruhigeren Bewegungen.','Crisp pixels with smoother scrolling.'),
    crt:t('Feine Scanlines und leicht abgedunkelte Ecken.','Fine scanlines and softly shaded corners.'),
    arcade:t('Leuchtende Farben mit sanftem Lichtschein.','Vivid colors with a soft glow.'),
    tv:t('Gewölbte Bildröhre mit Farbsäumen und Rauschen.','Curved glass with color fringes and noise.'),
    green:t('Vier Grüntöne wie auf einem klassischen Handheld.','Four green tones like a classic handheld.'),
    amber:t('Warme Bernsteinfarben mit nachleuchtenden Konturen.','Warm amber tones with glowing edges.'),
    dos:t('Reduzierte VGA-Farbpalette mit klaren Konturen.','Reduced VGA palette with crisp edges.')
  }
  function show(){
    motion.use(reduced)
    motionLabels()
    const auto=reset
    if(game){
      $('retroGlobal').ariaPressed=String(inherited)
      $('retroCustom').ariaPressed=String(!inherited)
      $('retroReset').disabled=inherited
    }
    for(const button of $('retroProfiles').children)button.ariaPressed=String(!auto&&draft.id===button.dataset.preset)
    for(const name in sliders){
      $('retro-'+name).value=draft[name]
      $('out-'+name).textContent=draft[name]+' %'
    }
    $('retroMenu').checked=draft.menus
    $('retroInfo').textContent=auto?t('Automatisch · Pixel Perfect für Galaxy Brawl, Sharp Bilinear für andere Pixelspiele, sonst Original.','Automatic · Pixel Perfect for Galaxy Brawl, Sharp Bilinear for other pixel games, otherwise Original.'):(same(draft)?'':t('Angepasst · ','Custom · '))+desc[draft.id]
    $('retroScope').textContent=!game?t('Globaler Standard. Eigene Spieleinstellungen bleiben erhalten.','Global default. Custom game settings are preserved.'):
      inherited?t('Folgt dem globalen Profil. Änderungen gelten nur für dieses Spiel.','Follows the global profile. Edits apply only to this game.'):
      t('Dieses Filterprofil gilt nur für dieses Spiel.','This filter preset applies only to this game.')
    room?.apply(draft)
  }
  for(const [id,[title]] of Object.entries(presets)){
    const button=document.createElement('button')
    button.dataset.preset=id;button.textContent=title
    button.onclick=()=>{edit();draft=preset(id,draft.menus);show()}
    $('retroProfiles').append(button)
  }
  for(const [i,[name,[de,english,min=0,max=100]]] of Object.entries(sliders).entries()){
    const row=document.createElement('label')
    row.className='retro-slider'
    row.innerHTML=`<span>${t(de,english)}</span><input id="retro-${name}" type="range" min="${min}" max="${max}"><output id="out-${name}" for="retro-${name}"></output>`
    row.querySelector('input').oninput=e=>{edit();draft[name]=e.target.valueAsNumber;show()}
    $(i<3?'retroSliders':'retroExtra').append(row)
  }
  $('effectsNormal').onclick=()=>{reduced=false;show()}
  $('effectsReduced').onclick=()=>{reduced=true;show()}
  $('retroMenu').onchange=e=>{edit();draft.menus=e.target.checked;show()}
  $('retroCancel').onclick=()=>dialog.close()
  $('retroReset').onclick=()=>{
    reset=!game
    if(!game)reduced=undefined
    draft=standard()
    show()
  }
  $('retroApply').onclick=()=>{
    const updated={...prefs,reduced,games:{...prefs.games}}
    if(!game){
      updated.global=reset?null:draft
      for(const id of pending)updated.games[id]={...prefs.games[id],inherited:true}
    }
    else if(!inherited)updated.games[game]={...draft,inherited:false}
    else if(custom){
      updated.games[game]={...custom,inherited:true}
    }
    try{localStorage.setItem(key,JSON.stringify(updated))}
    catch{$('retroScope').textContent=t('Speichern fehlgeschlagen. Prüfe deinen Browserspeicher.','Unable to save. Check browser storage.');return}
    prefs=updated;dialog.close()
  }
  show()
  dialog.showModal()
  dialog.scrollTop=0
  preview??=retroSurface(document)
  $('retroPreview').append(preview.canvas)
  let last=0,lastImage,lastConfig
  function zoom(expanded){
    dialog.classList.toggle('retro-large',expanded)
    $('retroZoom').ariaPressed=String(expanded)
    $('retroZoomLabel').textContent=expanded?t('↙ Verkleinern','↙ Shrink'):t('⤢ Vorschau vergrößern','⤢ Enlarge preview')
    lastConfig=null
    dialog.scrollTop=0
  }
  $('retroZoom').onclick=()=>zoom(!dialog.classList.contains('retro-large'))
  dialog.oncancel=e=>{
    if(dialog.classList.contains('retro-large')){e.preventDefault();zoom(false)}
  }
  zoom(false)
  function render(now){
    if(!dialog.open)return
    if(now-last>65){
      last=now
      let image=room?.target()
      if(!image?.clientWidth||!image.clientHeight)image=fallback
      const settings=effective(draft)
      if(!image.dataset.retroSource)image.composeFrame?.(settings)
      const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height
      const config=JSON.stringify(settings)+innerWidth+','+innerHeight
      if(w&&h&&image.complete!==false&&(image.tagName==='CANVAS'||settings.noise||image!==lastImage||lastConfig!==config)){
        lastImage=image;lastConfig=config
        const box=$('retroPreview'),scale=Math.min(box.clientWidth/w,box.clientHeight/h)
        preview.canvas.style.width=w*scale+'px';preview.canvas.style.height=h*scale+'px'
        preview.paint(image,settings,w*scale,h*scale,now,true)
      }
    }
    previewFrame=requestAnimationFrame(render)
  }
  previewFrame=requestAnimationFrame(render)
}
dialog.addEventListener('close',()=>{
  dialog.classList.remove('retro-large')
  dialog.oncancel=null
  cancelAnimationFrame(previewFrame)
  motion.use(prefs.reduced)
  room?.apply(current())
})
function labels(){
  for(const button of document.querySelectorAll('.retro-open')){
    button.translate=false
    button.title=t('Grafik & Retro (F4)','Graphics & Retro (F4)')
    button.ariaLabel=t('Grafik & Retro','Graphics & Retro')
    button.querySelector('span').textContent=t('Grafik','Graphics')
    button.onclick=open
  }
}
labels()
window.addEventListener('lancadelanguage',labels)
window.addEventListener('keydown',shortcut,true)
window.LANcadeRetro={mount,profile,attach}
})()
