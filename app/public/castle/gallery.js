import {reinforcements} from './reinforcements.js'
import {sprites as patch} from './art/patch.js'
import {packs} from './art/packs.js'
import {library,libraryIcon,symbolFrame} from './symbols.js'
import {art,ready} from './art.js'
import {symbolUses as uses} from './symbol-catalog.js'

export const symbolUses=uses()
const symbols=['symbols',library.length,46,38,'Symbolbibliothek','Galerieauswahl']
const sprites=[symbols,...packs,...patch]

const factions={human:'Menschen',orc:'Orks',other:'Sonstige',portrait:'Porträts'}
const titles={
 aviary:'Greifenhorst',barr:'Kaserne',castle:'Schloss',church:'Kirche',grunt:'Fußsoldat',
 grunt2:'Schildwache',invent:'Werkstatt',inv:'Werkstatt',keep:'Festung',knight:'Ritter und Paladin',
 orn:'Flugmaschine',spear:'Schütze und Waldläufer',stable:'Stall',tower:'Wachturm',towera:'Pfeilturm',
 towerc:'Kanonenturm',wtower:'Magierturm',blakrock:'Schwarzfels',blakrk:'Schwarzfels',
 sub:'Riesenschildkröte',tankero:'Öltanker',transp:'Transporter',found2:'Gießerei',eyeofkil:'Magisches Auge',
 cannon:'Kanonenkugel',ibldwall:'Mauer',port:'Symbole'
}
const orcs={knight:'Oger und Ogermagier',spear:'Axtwerfer und Berserker'}
const lands={s:'Winter',l:'Sumpf',x:'Ödland'}

export function initGallery($){
 const gallery=$('gallery'),toggle=$('galleryToggle'),choice=$('spriteChoice'),slider=$('spriteIndex')
 const ctx=$('spriteFrame').getContext('2d')
 const grid=$('symbolGrid'),caption=$('symbolCaption')
 let sheet
 function draw(){
  const [,count,w,h]=sprites[choice.selectedIndex],frame=Number(slider.value)-1
  $('spriteCount').value=(frame+1)+' / '+count
  if(!grid.hidden){
   const [id,title]=library[frame]
   caption.textContent='#'+id+' · '+title
   const use=document.createElement('small')
   use.textContent=symbolUses.get(id)??'Frei'
   caption.append(use)
   for(const [i,button] of [...grid.children].entries())button.setAttribute('aria-pressed',String(i===frame))
  }
  const {width,height}=ctx.canvas
  ctx.clearRect(0,0,width,height)
  const tile=grid.hidden?null:symbolFrame(library[frame][0])
  const source=tile?art[tile.sheet]:sheet
  if(!source?.naturalWidth)return
  const cols=source.naturalWidth/w,k=Math.floor(Math.min(width/w,height/h))
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(source,(tile?.x??frame%cols)*w,(tile?.y??Math.floor(frame/cols))*h,w,h,(width-w*k)/2,(height-h*k)/2,w*k,h*k)
 }
 function select(){
  const [id,count,,,group]=sprites[choice.selectedIndex]
  const showIcons=id==='symbols'
  grid.hidden=caption.hidden=!showIcons
  ctx.canvas.width=showIcons?138:256
  ctx.canvas.height=showIcons?114:256
  slider.max=count
  slider.value=1
  if(sheet)sheet.onload=null
  if(showIcons){
   draw()
   ready.then(draw)
   return
  }
  sheet=new Image()
  sheet.onload=draw
  const folder=group?'packs/':'patch/'
  sheet.src=new URL('./art/'+folder+id+'.png',import.meta.url)
  draw()
 }
 function open(active){
  $('largeMap').hidden=active
  gallery.hidden=!active
  toggle.textContent=active?'Karte':'Grafikgalerie'
  toggle.setAttribute('aria-expanded',String(active))
  if(active&&!sheet)select()
 }
 for(const [i,[id]] of library.entries()){
  const button=document.createElement('button')
  button.type='button'
  button.innerHTML=libraryIcon(id)+'#'+id
  button.onclick=()=>{slider.value=i+1;draw()}
  grid.append(button)
 }
 for(const [id,,,,group,label] of sprites){
  if(group){
   const model=Object.values(reinforcements).find(m=>m.id===id)
   const title=model?'Gegnertyp · '+model.name+(model.bossName?' · '+model.bossName:''):group+' · '+label
   choice.add(new Option(title,id))
   continue
  }
  const [faction,key]=id.split('-'),[theme,base]=key.split('_')
  const title=(faction==='orc'&&orcs[key])||titles[base||key]
  choice.add(new Option(factions[faction]+' · '+title+(base?' · '+lands[theme]:''),id))
 }
 choice.value='human-knight'
 choice.onchange=select
 slider.oninput=draw
 for(const [button,step] of [['spritePrev',-1],['spriteNext',1]]){
  $(button).onclick=()=>{
   const n=Number(slider.max)
   slider.value=1+(Number(slider.value)-1+step+n)%n
   draw()
  }
 }
 function refresh(){
  symbolUses.clear()
  for(const [id,use] of uses())symbolUses.set(id,use)
  for(const [i,[id,title]] of library.entries()){
   const button=grid.children[i]
   button.title=symbolUses.get(id)??'Frei'
   button.setAttribute('aria-label','#'+id+' · '+title+' · '+button.title)
  }
  if(!gallery.hidden)draw()
 }
 refresh()
 toggle.onclick=()=>open(gallery.hidden)
 $('mapPreview').addEventListener('close',()=>open(false))
 return refresh
}
