import {drivers,ranks,driverClass,packs,selectableCup,cupFor,tracks,course,profiles,availableDriver,variants,driverName} from './track.js'
import {mapView,artImage,preloadArt,drawGuest,loadGuestArt,loadCatalogArt,hasDriverArt,deluxeSheet} from './view.js'
const $=id=>document.getElementById(id)
let selectedArt,selectedTurns
// Keep the driver layer stationary while the double-width sky strip scrolls.
function makeBackdrop(){
  const tile=document.createElement('canvas')
  tile.width=88;tile.height=40
  const c=tile.getContext('2d')
  c.fillStyle='#73d7ff';c.fillRect(0,0,88,31)
  c.fillStyle='#00bc09';c.fillRect(0,31,88,9)
  for(let x=0;x<88;x++){
    for(let y=0;y<31;y++){
      const d=(x+y)%22
      if(d!==0&&d!==5&&d!==6&&d!==16)continue
      c.fillStyle=d===0?'#d8fbff':'#a2ebff'
      c.fillRect(x,y,1,1)
    }
    c.fillStyle='#4ee700'
    c.fillRect(x,31+(x*13%44)%9,1,1)
  }
  $('garage').style.setProperty('--sky','url('+tile.toDataURL()+')')
}
makeBackdrop()
export function portrait(canvas,n,skin,frame=5){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  c.clearRect(0,0,w,h)
  c.imageSmoothingEnabled=false
  const size=canvas.closest('#garage')?32:Math.floor(h*.8)
  const x=Math.floor((w-size)/2),y=h-size
  // Course previews can evict this sheet from the shared image cache.
  // Keep the loaded sheet for every portrait until the pack changes.
  const turns=n<8&&selectedTurns
  if(n<8&&!skin&&deluxeSheet.naturalWidth||hasDriverArt(n,skin))drawGuest(c,n,skin,frame,x,y,size)
  else if(turns?.naturalWidth)c.drawImage(turns,frame*32,n*32,32,32,x,y,size,size)
}
const choose=(node,selected)=>[...node.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===selected)))
export function selections(send){
  let selected=0,track=0,s,host,chosenSkin,chosen=0,guests,catalog
  const grid=$('grid'),garage=$('garage'),courses=$('courses'),stages=$('stages')
  const occupied=new Map()
  let playerLabel='P1'
  const buttons=new Map(),styles=$('skins'),picks=new Map()
  const options=i=>s?.extendedDrivers===false?[]:variants(i,catalog?.naturalWidth,guests?.naturalWidth)
  const skinFor=i=>picks.get(i)
  // Common choice cards for the base drivers. The full garage remains
  // available for extended packs, variants, handling and keyboard controls.
  const quick=document.createElement('div')
  quick.className='personal-cards driver-shortcuts'
  quick.setAttribute('role','group')
  quick.ariaLabel=document.documentElement.lang==='en'?'Driver':'Fahrer'
  $('driver').parentElement.before(quick)
  const driverKey='lancade.driver.'+(parent.PARTY?.preferenceProfile||'guest')
  let remembered,first
  try{remembered=JSON.parse(localStorage.getItem(driverKey))}catch{}
  function requestDriver(value,skin){
    if(occupied.has(value)||!buttons.has(value))return
    send({type:'driver',value,skin})
    try{localStorage.setItem(driverKey,JSON.stringify({value,skin}))}catch{}
  }
  const quickCards=drivers.slice(0,8).map((name,i)=>{
    const b=document.createElement('button'),pic=document.createElement('canvas'),title=document.createElement('span')
    b.type='button';b.className='personal-card'
    pic.width=44;pic.height=40;title.textContent=name
    b.append(pic,title)
    b.onclick=()=>requestDriver(i)
    quick.append(b)
    return b
  })
  function updateQuick(){
    quickCards.forEach((b,i)=>{
      b.disabled=$('driver').disabled||occupied.has(i)
      b.ariaPressed=String(i===chosen)
      portrait(b.firstChild,i,i===chosen?chosenSkin:undefined,5)
    })
  }
  const columns=4,aside=garage.querySelector('aside')
  let pageSize=2*columns
  const ordered=()=>Array.from(grid.children).sort((a,b)=>a.style.order-b.style.order)
  const pages=()=>Math.ceil(grid.childElementCount/pageSize)
  const page=()=>Math.round(grid.scrollTop/grid.clientHeight)||0
  function pageLabel(){
    $('driverPage').textContent=(page()+1)+' / '+pages()
  }
  function fitGarage(){
    if(!garage.open)return
    // On narrow screens the profile sits below the grid and needs its own space.
    const stacked=matchMedia('(max-width:650px)').matches
    const content=stacked?grid.offsetHeight:Math.max(grid.offsetHeight,aside.offsetHeight)
    const fixed=garage.scrollHeight+garage.offsetHeight-garage.clientHeight-content
    const available=Math.floor(parseFloat(getComputedStyle(garage).maxHeight)-fixed)-2
    const first=grid.firstElementChild,marker=getComputedStyle(first,'::before')
    const normal=Math.ceil(grid.clientWidth/3.48)
    const minimum=Math.ceil(Math.max(normal*.91,first.firstChild.offsetHeight+
      parseFloat(marker.height)+2*parseFloat(marker.borderTopWidth)+parseFloat(getComputedStyle(first).marginBottom)+10))
    const rows=Math.max(2,Math.min(4,Math.ceil(grid.childElementCount/columns),Math.floor(available/minimum)))
    const height=Math.max(minimum,Math.min(normal,Math.floor(available/rows)))
    pageSize=rows*columns
    grid.style.setProperty('--driver-row',height+'px')
    grid.style.height=height*rows+'px'
    const ids=ordered()
    ids.forEach((b,i)=>b.toggleAttribute('data-page-start',i%pageSize===0))
    // Pad the final page so it can snap to the same origin as a full page.
    const pad=pages()*rows-Math.ceil(ids.length/columns)
    grid.toggleAttribute('data-pad',pad>0)
    grid.style.setProperty('--pad',pad)
    const index=Math.max(0,ids.indexOf(buttons.get(selected)))
    grid.scrollTop=Math.floor(index/pageSize)*grid.clientHeight
    pageLabel()
  }
  window.addEventListener('resize',fitGarage)
  new ResizeObserver(fitGarage).observe(aside)
  function jump(index,offset=0){
    const i=(index+pages())%pages()
    const group=ordered().slice(i*pageSize,(i+1)*pageSize)
    grid.scrollTop=i*grid.clientHeight
    const next=group[offset]
    ;(next&&!next.disabled?next:group.find(b=>!b.disabled))?.focus({preventScroll:true})
    pageLabel()
  }
  $('prevDrivers').onclick=()=>jump(page()-1)
  $('nextDrivers').onclick=()=>jump(page()+1)
  grid.onscroll=pageLabel
  grid.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns,PageUp:-pageSize,PageDown:pageSize}[e.key]
    if(!delta)return
    e.preventDefault()
    const ids=ordered(),current=ids.indexOf(e.target)
    if(Math.abs(delta)===pageSize){
      const target=Math.floor((current+delta)/pageSize)
      if(target>=0&&target<pages())jump(target,current%pageSize)
      return
    }
    let i=current+delta
    while(ids[i]?.disabled)i+=delta
    if(ids[i]){
      grid.scrollTop=Math.floor(i/pageSize)*grid.clientHeight
      ids[i].focus({preventScroll:true})
    }
  }
  // The selection and the large portrait use the same five steps from flank to front.
  const poses=new Map(),reduced=globalThis.LANcadeMotion
  let animation
  function rotate(){
    animation=null
    if(!garage.open)return
    for(const [id,b] of buttons){
      const target=id===selected&&!b.disabled?10:5
      const old=poses.get(id)??5
      if(old===target)continue
      const frame=reduced.matches?target:old+Math.sign(target-old)
      poses.set(id,frame)
      portrait(b.firstChild,id,skinFor(id),frame)
      if(id===selected)portrait($('portrait'),id,skinFor(id),frame)
      if(frame!==target&&!animation)animation=setTimeout(rotate,48)
    }
  }
  garage.addEventListener('close',()=>{clearTimeout(animation);animation=null;poses.clear()})
  function display(i){
    selected=i
    const skin=skinFor(i),choices=options(i)
    const taken=occupied.get(i)
    $('confirmDriver').disabled=!!taken||!buttons.has(i)
    buttons.forEach((b,j)=>{
      const owner=occupied.get(j)
      b.disabled=!!owner
      b.dataset.player=owner?.label||(i===j?playerLabel:'')
      b.ariaLabel=b.title=driverName(j,skinFor(j))+(owner?' · Belegt von '+owner.name:'')
      b.setAttribute('aria-pressed',String(i===j&&!owner))
    })
    styles.hidden=!!taken||!choices.length
    if(styles.dataset.driver!==String(i)||styles.childElementCount!==choices.length){
      styles.dataset.driver=i
      styles.replaceChildren()
      for(const [key,name] of choices){
        const b=document.createElement('button')
        b.dataset.skin=key;b.textContent=name
        b.onclick=()=>{picks.set(i,key||undefined);paint()}
        styles.append(b)
      }
    }
    choose(styles,choices.findIndex(([key])=>key===(skin||'')))
    portrait($('portrait'),i,skin,poses.get(i)??5)
    if(garage.open&&!animation)animation=setTimeout(rotate,48)
    $('driverName').textContent=taken?'Belegt von '+taken.name:driverName(i,skin)
    const profile=driverClass[i]
    $('stats').replaceChildren()
    const label=document.createElement('strong')
    label.textContent=profiles[profile];$('stats').append(label)
    ranks[profile].forEach((value,k)=>{
      const el=document.createElement('div')
      el.textContent=['Tempo','Anzug','Grip'][k]
      const stars=document.createElement('b')
      stars.textContent='★'.repeat(value)
      const off=document.createElement('span')
      off.textContent='★'.repeat(5-value);stars.append(off)
      el.append(stars);$('stats').append(el)
    })
  }
  function addDriver(i){
    const b=document.createElement('button'),c=document.createElement('canvas')
    c.width=44;c.height=40
    b.style.order=i===3?7:i===7?3:i
    b.ariaLabel=b.title=drivers[i]
    b.dataset.driver=i
    b.append(c);grid.append(b);buttons.set(i,b)
    b.onclick=b.onfocus=()=>display(i)
  }
  for(let i=0;i<8;i++)addDriver(i)
  const paint=()=>{
    for(const [i,b] of buttons.entries()){
      const skin=skinFor(i)
      b.classList.toggle('variants',options(i).length>0)
      portrait(b.firstChild,i,skin,poses.get(i)??5)
    }
    display(selected)
  }
  function showDrivers(){
    portrait($('driverPic'),chosen,chosenSkin)
    for(let i=8;i<drivers.length;i++){
      const available=s?.extendedDrivers!==false&&availableDriver(i,catalog?.naturalWidth,guests?.naturalWidth)
      if(available&&!buttons.has(i))addDriver(i)
      if(!available&&buttons.has(i)){buttons.get(i).remove();buttons.delete(i)}
    }
    // Loading order on LAN clients must not change the order in the garage.
    for(let i=8;i<drivers.length;i++)if(buttons.has(i))grid.append(buttons.get(i))
    paint()
    updateQuick()
    fitGarage()
  }
  function installGuests(url,catalogUrl){
    guests=loadGuestArt(url)
    catalog=loadCatalogArt(catalogUrl)
    for(const img of [guests,catalog,deluxeSheet])if(img&&!img.complete)img.addEventListener('load',showDrivers,{once:true})
    showDrivers()
  }
  paint()
  $('driver').onclick=()=>{
    garage.showModal()
    selected=chosen;picks.clear();picks.set(chosen,chosenSkin)
    paint()
    const button=buttons.get(chosen)
    fitGarage()
    button?.focus({preventScroll:true});pageLabel()
  }
  $('confirmDriver').onclick=()=>{requestDriver(selected,skinFor(selected));garage.close()}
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
    s=settings;host=isHost
    occupied.clear()
    players.forEach((racer,index)=>{
      const label='P'+(index+1)
      if(racer===p)playerLabel=label
      else if(racer.bot==null)occupied.set(racer.driver,{label,name:racer.name})
    })
    chosen=p?.driver||0;chosenSkin=p?.skin
    if(fieldChanged){
      selected=chosen
      picks.clear();picks.set(chosen,chosenSkin)
      showDrivers()
    }
    if(selectedArt!==tracks[s.track]){
      selectedArt=tracks[s.track]
      selectedTurns=selectedArt.turns&&artImage(selectedArt.turns)
      if(selectedTurns&&!selectedTurns.complete)selectedTurns.addEventListener('load',()=>{paint();portrait($('driverPic'),chosen,chosenSkin)},{once:true})
      paint()
    }
    if(!garage.open)selected=chosen
    else display(selected)
    $('driver').textContent=(document.documentElement.lang==='en'?'All drivers':'Alle Fahrer')+' · '+driverName(chosen,chosenSkin)+' ›'
    $('driver').disabled=!p
    updateQuick()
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
