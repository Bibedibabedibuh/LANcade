import {drivers,ranks,driverClass,packs,cupFor,tracks,course,profiles,availableDriver,variants,driverName} from './track.js'
import {mapView,artImage,preloadArt,drawGuest,loadGuestArt,loadCatalogArt,hasDriverArt} from './view.js'
import {icon} from './icons.js'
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
  if(hasDriverArt(n,skin))drawGuest(c,n,skin,frame,x,y,size)
  else if(turns?.naturalWidth)c.drawImage(turns,frame*32,n*32,32,32,x,y,size,size)
}
const choose=(node,selected)=>[...node.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===selected)))
export function selections(send){
  let selected=0,track=0,s,host,chosenSkin,chosen=0,guests,catalog
  const grid=$('grid'),garage=$('garage'),courses=$('courses'),stages=$('stages')
  const occupied=new Map()
  let playerLabel='P1'
  const buttons=new Map(),styles=$('skins'),picks=new Map()
  const options=i=>variants(i,catalog?.naturalWidth,guests?.naturalWidth)
  const skinFor=i=>picks.get(i)
  const pages=()=>Math.ceil(grid.childElementCount/8)
  const page=()=>Math.round(grid.scrollTop/grid.clientHeight)||0
  function pageLabel(){
    $('driverPage').textContent=(page()+1)+' / '+pages()
  }
  function jump(index){
    const i=(index+pages())%pages()
    grid.scrollTop=i*grid.clientHeight
    Array.from(grid.children).slice(i*8,i*8+8).find(b=>!b.disabled)?.focus({preventScroll:true})
    pageLabel()
  }
  $('prevDrivers').onclick=()=>jump(page()-1)
  $('nextDrivers').onclick=()=>jump(page()+1)
  grid.onscroll=pageLabel
  grid.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4,PageUp:-8,PageDown:8}[e.key]
    if(!delta)return
    e.preventDefault()
    const ids=Array.from(grid.children).sort((a,b)=>a.offsetTop-b.offsetTop||a.offsetLeft-b.offsetLeft)
    let i=ids.indexOf(e.target)+delta
    while(ids[i]?.disabled)i+=Math.abs(delta)===4?delta:Math.sign(delta)
    if(ids[i]){
      grid.scrollTop=Math.floor(i/8)*grid.clientHeight
      ids[i].focus({preventScroll:true})
    }
  }
  // The selection and the large portrait use the same five steps from flank to front.
  const poses=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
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
  function installGuests(url,catalogUrl){
    guests=loadGuestArt(url)
    catalog=loadCatalogArt(catalogUrl)
    const show=()=>{
      for(let i=8;i<drivers.length;i++){
        const available=availableDriver(i,catalog?.naturalWidth,guests?.naturalWidth)
        if(available&&!buttons.has(i))addDriver(i)
        if(!available&&buttons.has(i)){buttons.get(i).remove();buttons.delete(i)}
      }
      // Loading order on LAN clients must not change the order in the garage.
      for(let i=8;i<drivers.length;i++)if(buttons.has(i))grid.append(buttons.get(i))
      pageLabel()
      paint()
    }
    for(const img of [guests,catalog])if(img&&!img.complete)img.addEventListener('load',show,{once:true})
    show()
  }
  paint()
  $('driver').onclick=()=>{
    garage.showModal()
    selected=chosen;picks.clear();picks.set(chosen,chosenSkin)
    paint()
    const button=buttons.get(chosen)
    grid.scrollTop=Math.floor(Array.from(grid.children).indexOf(button)/8)*grid.clientHeight
    button?.focus({preventScroll:true});pageLabel()
  }
  $('confirmDriver').onclick=()=>{send({type:'driver',value:selected,skin:skinFor(selected)});garage.close()}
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
  const visible=cup=>!!cup.arena===(s.mode==='arena')
  function showPack(pack,first=pack.cups.find(visible).first){
    picker.hidden=packs.length===1
    picker.replaceChildren(...packs.filter(p=>p.cups.some(visible)).map(p=>new Option(p.name,p.id)))
    picker.value=pack.id
    $('cupList').replaceChildren()
    for(const [i,cup] of pack.cups.filter(visible).entries()){
      const b=document.createElement('button')
      const img=icon([15,11,7,9,12,10][i])
      b.append(img.cloneNode(),cup.name)
      b.firstChild.getContext('2d').drawImage(img,0,0)
      b.onclick=()=>series(cup)
      $('cupList').append(b)
    }
    series(cupFor(first),first)
  }
  picker.onchange=()=>showPack(packs.find(p=>p.id===picker.value))
  const current=()=>showPack(packs.find(p=>p.id===cupFor(s.track).pack),s.track)
  $('track').onclick=()=>{
    const cup=s.mode==='cup'
    $('pickCup').textContent=cup?'Cup wählen':s.mode==='arena'?'Arena wählen':'Strecke wählen'
    $('confirmTrack').hidden=!host
    current()
    courses.showModal()
  }
  $('confirmTrack').onclick=()=>{send({type:'option',key:'track',value:track});courses.close()}
  for(const b of document.querySelectorAll('[data-cmd=close]'))b.onclick=()=>b.closest('dialog').close()
  function updateSelections(settings,p,isHost,players){
    s=settings;host=isHost
    occupied.clear()
    players.forEach((racer,index)=>{
      const label='P'+(index+1)
      if(racer===p)playerLabel=label
      else if(racer.bot==null)occupied.set(racer.driver,{label,name:racer.name})
    })
    if(selectedArt!==tracks[s.track]){
      selectedArt=tracks[s.track]
      selectedTurns=selectedArt.turns&&artImage(selectedArt.turns)
      if(selectedTurns&&!selectedTurns.complete)selectedTurns.addEventListener('load',paint,{once:true})
      paint()
    }
    chosen=p?.driver||0;chosenSkin=p?.skin
    if(!garage.open)selected=chosen
    else display(selected)
    $('driver').textContent='Fahrer · '+driverName(chosen,chosenSkin)+' ›'
    $('driver').disabled=!p
    $('track').textContent=(s.mode==='cup'?'Cup · '+cupFor(s.track).name:(s.mode==='arena'?'Arena · ':'Strecke · ')+tracks[s.track].name)+' ›'
    if(courses.open&&!host)current()
  }
  return {updateSelections,installGuests}
}
