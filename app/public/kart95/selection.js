import {drivers,ranks,driverClass,packs,selectableCup,cupFor,tracks,course,profiles,availableDriver,variants,driverName} from './track.js'
import {mapView,artImage,preloadArt,drawGuest,loadGuestArt,loadCatalogArt,hasDriverArt,deluxeSheet} from './view.js'
const $=id=>document.getElementById(id)
let selectedArt,selectedTurns
export function portrait(canvas,n,skin,frame=5){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  c.clearRect(0,0,w,h)
  c.imageSmoothingEnabled=false
  const size=Math.floor(h*.8)
  const x=Math.floor((w-size)/2),y=h-size
  // Course previews can evict this sheet from the shared image cache.
  // Keep the loaded sheet for every portrait until the pack changes.
  const turns=n<8&&selectedTurns
  if(n<8&&!skin&&deluxeSheet.naturalWidth||hasDriverArt(n,skin))drawGuest(c,n,skin,frame,x,y,size)
  else if(turns?.naturalWidth)c.drawImage(turns,frame*32,n*32,32,32,x,y,size,size)
}
const choose=(node,selected)=>[...node.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===selected)))
export function selections(send){
  let track=0,s,host,chosenSkin,chosen=0,guests,catalog,canChoose=false
  const grid=$('grid'),courses=$('courses'),stages=$('stages'),styles=$('skins')
  const occupied=new Map(),buttons=new Map(),poses=new Map()
  const english=document.documentElement.lang==='en'
  grid.ariaLabel=english?'Driver':'Fahrer'
  styles.ariaLabel=english?'Variant':'Variante'
  const options=i=>s?.extendedDrivers===false?[]:variants(i,catalog?.naturalWidth,guests?.naturalWidth)
  const driverKey='lancade.driver.'+(parent.PARTY?.preferenceProfile||'guest')
  let remembered,first
  try{remembered=JSON.parse(localStorage.getItem(driverKey))}catch{}
  function requestDriver(value,skin){
    // A profile may be restored before the LAN client has decoded its sheets.
    if(!canChoose||occupied.has(value)||!availableDriver(value,catalog,guests)||
      !s.extendedDrivers&&(value>=8||skin))return
    send({type:'driver',value,skin})
    try{localStorage.setItem(driverKey,JSON.stringify({value,skin}))}catch{}
  }
  // Focus previews a turn without claiming the seat. Only activation sends a choice.
  let animation
  function rotate(){
    clearTimeout(animation)
    animation=null
    const focus=document.activeElement
    const target=grid.contains(focus)&&!focus.disabled?Number(focus.dataset.driver):chosen
    for(const [id,b] of buttons){
      const end=id===target&&!b.disabled?10:5,old=poses.get(id)??5
      if(old===end)continue
      const frame=globalThis.LANcadeMotion?.matches?end:old+Math.sign(end-old)
      poses.set(id,frame)
      portrait(b.firstChild,id,id===chosen?chosenSkin:undefined,frame)
      if(frame!==end&&!animation)animation=setTimeout(rotate,48)
    }
  }
  grid.onfocusin=rotate
  grid.onfocusout=()=>queueMicrotask(rotate)
  grid.onkeydown=e=>{
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key]
    if(!delta)return
    e.preventDefault()
    const ids=[...grid.children]
    let i=ids.indexOf(e.target)+delta
    while(ids[i]?.disabled)i+=delta
    ids[i]?.focus()
  }
  function details(){
    const choices=options(chosen)
    styles.hidden=!canChoose||!choices.length
    if(styles.dataset.driver!==String(chosen)||styles.childElementCount!==choices.length){
      styles.dataset.driver=chosen
      styles.replaceChildren(...choices.map(([key,name])=>{
        const b=document.createElement('button')
        b.type='button';b.dataset.skin=key;b.textContent=name
        b.onclick=()=>requestDriver(chosen,key||undefined)
        return b
      }))
    }
    choose(styles,choices.findIndex(([key])=>key===(chosenSkin||'')))
    const profile=driverClass[chosen]
    portrait($('driverPic'),chosen,chosenSkin,10)
    $('driverName').textContent=driverName(chosen,chosenSkin)
    $('driverClass').textContent=english?['Balanced','Light','Heavy','Agile'][profile]:profiles[profile]
    $('stats').replaceChildren(...ranks[profile].map((value,k)=>{
      const el=document.createElement('div'),stars=document.createElement('b'),off=document.createElement('span')
      el.textContent=(english?['Speed','Accel','Grip']:['Tempo','Anzug','Grip'])[k]
      stars.ariaLabel=value+' / 5'
      stars.textContent='★'.repeat(value)
      off.textContent='★'.repeat(5-value);stars.append(off)
      el.append(stars)
      return el
    }))
  }
  function paint(){
    for(const [i,b] of buttons){
      const owner=occupied.get(i),active=i===chosen&&canChoose,skin=active?chosenSkin:undefined
      b.disabled=!canChoose||!!owner
      if(owner)b.dataset.player=owner.label
      else delete b.dataset.player
      b.ariaPressed=String(active)
      b.classList.toggle('variants',options(i).length>0)
      b.lastChild.textContent=active?driverName(i,skin):drivers[i]
      b.ariaLabel=b.title=b.lastChild.textContent+(owner?(english?' · Taken by ':' · Belegt von ')+owner.name:'')
      portrait(b.firstChild,i,skin,poses.get(i)??5)
    }
    details()
    rotate()
  }
  function showDrivers(){
    // Insert late-loading sheets in driver order without moving focused cards.
    let next=null
    for(let i=drivers.length-1;i>=0;i--){
      const available=i<8||s?.extendedDrivers!==false&&availableDriver(i,catalog?.naturalWidth,guests?.naturalWidth)
      if(!available){
        buttons.get(i)?.remove();buttons.delete(i);poses.delete(i)
        continue
      }
      if(!buttons.has(i)){
        const b=document.createElement('button'),pic=document.createElement('canvas')
        b.type='button';b.className='personal-card';b.dataset.driver=i
        pic.width=44;pic.height=40
        b.append(pic,document.createElement('span'))
        b.onclick=()=>requestDriver(i,i===chosen?chosenSkin:undefined)
        grid.insertBefore(b,next);buttons.set(i,b)
      }
      next=buttons.get(i)
    }
    paint()
  }
  function installGuests(url,catalogUrl){
    guests=loadGuestArt(url)
    catalog=loadCatalogArt(catalogUrl)
    for(const img of [guests,catalog,deluxeSheet])if(img&&!img.complete)img.addEventListener('load',showDrivers,{once:true})
    showDrivers()
  }
  function route(i){
    track=i
    choose(stages,i-cupFor(i).first)
    const road=course(i,s.mirror,s.mode)
    preloadArt(road.art)
    mapView($('route').getContext('2d'),road)
    $('spec').textContent=(s.cc+1)*50+' cc · '+(s.mirror?'Mirror':'Normal')
  }
  function series(cup,first=cup.first){
    const pack=packs.find(p=>p.id===cup.pack)
    choose($('cupList'),pack.cups.filter(visible).indexOf(cup))
    stages.replaceChildren()
    for(const [j,t] of cup.tracks.entries()){
      const i=cup.first+j
      const b=document.createElement('button'),canvas=document.createElement('canvas'),name=document.createElement('span')
      canvas.width=300;canvas.height=120
      const c=canvas.getContext('2d')
      c.imageSmoothingEnabled=false
      if(t.background){
        const image=artImage(t.background)
        const paint=()=>c.drawImage(image,0,28,144,80,0,0,300,93)
        if(image.naturalWidth)paint()
        else image.addEventListener('load',paint,{once:true})
      }
      name.textContent=(j+1)+' · '+tracks[i].name
      b.append(canvas,name);stages.append(b)
      b.onclick=b.onfocus=()=>route(i)
      b.disabled=s.mode==='cup'
    }
    route(first)
  }
  const picker=$('pack')
  const visible=cup=>selectableCup(cup)&&!!cup.arena===(s.mode==='arena')
  function cupBadge(pack,index){
    const gba=pack.id==='super-circuit',size=gba?32:16,columns=gba?5:pack.id==='deluxe'?6:4
    const sheet=artImage('./cups-'+pack.id+'.png')
    const badge=document.createElement('canvas')
    badge.width=badge.height=size
    badge.setAttribute('aria-hidden','true')
    const paint=()=>badge.getContext('2d').drawImage(sheet,index%columns*size,
      Math.floor(index/columns)*size,size,size,0,0,size,size)
    if(sheet.naturalWidth)paint()
    else sheet.addEventListener('load',paint,{once:true})
    return badge
  }
  function showPack(pack,first=pack.cups.find(visible).first){
    picker.hidden=packs.length===1
    picker.replaceChildren(...packs.filter(p=>p.cups.some(visible)).map(p=>new Option(p.name,p.id)))
    picker.value=pack.id
    $('cupList').replaceChildren()
    for(const [i,cup] of pack.cups.filter(visible).entries()){
      const b=document.createElement('button')
      if(!cup.arena)b.append(cupBadge(pack,i))
      b.append(cup.name)
      b.onclick=()=>series(cup)
      $('cupList').append(b)
    }
    series(cupFor(first),first)
  }
  picker.onchange=()=>showPack(packs.find(p=>p.id===picker.value))
  const current=()=>showPack(packs.find(p=>p.id===cupFor(s.track).pack),s.track)
  function openCourses(title,confirm,canConfirm=host,ballotRound=null){
    $('abstainTrack').hidden=ballotRound==null
    $('abstainTrack').onclick=ballotRound==null?null:()=>{
      send({type:'seriesAbstain',round:ballotRound})
      courses.close()
    }
    $('pickCup').textContent=title
    $('confirmTrack').hidden=!canConfirm
    $('confirmTrack').textContent=confirm
    current()
    courses.showModal()
  }
  $('track').onclick=()=>{
    const cup=s.mode==='cup'
    $('confirmTrack').onclick=()=>{send({type:'option',key:'track',value:track});courses.close()}
    openCourses(cup?'Cup wählen':s.mode==='arena'?'Arena wählen':'Strecke wählen','Bestätigen')
  }
  function chooseNextCourse(state){
    s=state.settings
    $('confirmTrack').onclick=()=>{
      send({type:state.ballot?'seriesVote':'seriesTrack',round:state.round,track})
      courses.close()
    }
    openCourses('Rennen '+(state.ballot?.raceNumber??state.heat+2)+' / '+s.seriesCount+' · Strecke wählen',state.ballot?'Vorschlagen':'Rennen starten',true,state.ballot?state.round:null)
  }
  for(const b of document.querySelectorAll('[data-cmd=close]'))b.onclick=()=>b.closest('dialog').close()
  function updateSelections(settings,p,isHost,players){
    const fieldChanged=s?.extendedDrivers!==settings.extendedDrivers
    const changed=chosen!==p?.driver
    s=settings;host=isHost
    occupied.clear()
    players.forEach((racer,index)=>{
      const label='P'+(index+1)
      if(racer!==p&&racer.bot==null)occupied.set(racer.driver,{label,name:racer.name})
    })
    canChoose=!!p
    chosen=p?.driver||0;chosenSkin=p?.skin
    if(selectedArt!==tracks[s.track]){
      selectedArt=tracks[s.track]
      selectedTurns=selectedArt.turns&&artImage(selectedArt.turns)
      if(selectedTurns&&!selectedTurns.complete)selectedTurns.addEventListener('load',paint,{once:true})
    }
    if(fieldChanged)showDrivers()
    else paint()
    if(changed&&p){
      const b=buttons.get(chosen)
      if(b){
        const offset=b.getBoundingClientRect().top-grid.getBoundingClientRect().top
        if(offset<0||offset+b.offsetHeight>grid.clientHeight)grid.scrollTop+=offset-3
      }
    }
    if(p&&first==null){
      first={value:chosen,skin:chosenSkin}
      const preferred=remembered?.value
      if(Number.isInteger(preferred)&&(preferred!==chosen||remembered.skin!==chosenSkin))requestDriver(preferred,remembered.skin)
      document.querySelector('.personal-reset')?.addEventListener('click',()=>requestDriver(first.value,first.skin))
    }
    $('track').textContent=(s.mode==='cup'?'Cup · '+cupFor(s.track).name:(s.mode==='arena'?'Arena · ':s.mode==='series'?'Erste Strecke · ':'Strecke · ')+tracks[s.track].name)+' ›'
    if(courses.open&&!host)current()
  }
  return {updateSelections,installGuests,chooseNextCourse}
}
