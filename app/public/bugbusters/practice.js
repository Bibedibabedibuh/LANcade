import {W,SIZE,BUG,COLOR,LINK,partner,delta,move,land,place} from './rules.js'
import {lines,erase,settle} from './resolution.js'
import {palette} from './art.js'
import {cast} from './viruses.js'

// Neither setup takes a match, seed or upcoming pair.
export function example(bridge){
 const grid=new Uint8Array(SIZE)
 grid[3]=grid[3+W]=BUG|1
 if(bridge){
  grid[3+2*W]=BUG|1
  grid[5]=grid[6]=grid[7]=BUG|2
 }
 return {grid,pair:{i:4+6*W,d:0,a:bridge?2:1,b:1}}
}

export function preview(grid,pair){
 const g=grid.slice()
 place(g,pair)
 const frames=[{grid:g.slice(),stage:'land'}]
 let wave=0
 for(let hit=lines(g);hit.count;hit=lines(g)){
  frames.push({grid:g.slice(),cells:hit.cells,stage:'match',wave:++wave})
  erase(g,hit.cells)
  const released=g.slice()
  if(settle(g,true)){
   frames.push({grid:released,stage:'release'})
   do{frames.push({grid:g.slice(),stage:'fall'})}while(settle(g,true))
  }
 }
 frames.push({grid:g,stage:g.some(Boolean)?'retry':'done',wave})
 return frames
}

function painter(canvas){
 const art=palette(canvas),actors=cast(art)
 const {g,box,line,piece,colors,accent,grad}=art
 const x=i=>i%W*100,y=i=>(7-Math.floor(i/W))*100
 return ({grid,pair,cells,stage},bridge,shell)=>{
  box(0,0,900,800,grad(0,0,0,800,'#0c3d56','#03162e'))
  for(let i=0;i<8*W;i++){
   box(x(i),y(i),100,100,null,0,'#83deff26')
   const c=grid[i]&COLOR
   if(!c)continue
   if(grid[i]&BUG)actors.enemy(x(i),y(i),c,100)
   else if(grid[i]&LINK){
    const j=i+partner(grid[i])
    if(j>i)drawPair(i,j,c,grid[j]&COLOR)
   }
   else piece(x(i),y(i),100,c,0,shell)
  }
  function drawPair(i,j,a,b){
   const vertical=x(i)===x(j),swap=vertical?i<j:i>j
   piece(Math.min(x(i),x(j)),Math.min(y(i),y(j)),100,swap?b:a,swap?a:b,shell,vertical)
  }
  if(pair){
   g.setLineDash([12,8])
   land(grid,pair).forEach((i,k)=>box(x(i)+8,y(i)+8,84,84,'#142d43',15,colors[k?pair.b:pair.a],5))
   g.setLineDash([])
   drawPair(pair.i,pair.i+delta(pair.d,W),pair.a,pair.b)
  }else if(stage==='match'){
   for(const i of cells)box(x(i)+4,y(i)+4,92,92,'#ffffff36',16,'white',5)
  }else if(stage==='done'){
   for(const i of bridge?[4,5,6,7]:[3,3+W,3+2*W,3+3*W])
    box(x(i)+6,y(i)+6,88,88,'#60ffdb20',15,accent,3)
   line([378,347,433,402,536,291],accent,22)
  }
  if(bridge&&(pair||stage==='release'||stage==='match'&&cells.includes(3))){
   const loose=grid.findIndex(v=>(v&COLOR)===2&&!(v&BUG))
   const u=pair?450:x(loose)+50
   line([u,520,u,746],colors[2],6)
   line([u-25,718,u,746,u+25,718],colors[2],7)
  }
 }
}

export function practice({$,t,keys,fx,shell,resetInput}){
 const dialog=$('practice'),canvas=$('practiceGrid'),next=$('practiceNext')
 const title=t('Die erste Reparatur','Your first repair')
 $('practiceStart').textContent=title+t(' · Üben',' · Practice')
 $('practiceTitle').textContent=title
 $('practicePair').textContent=t('1 · Vier in Rot','1 · Four reds')
 $('practiceBridge').textContent=t('2 · Brücke','2 · Bridge')
 $('practiceClose').ariaLabel=t('Übung schließen','Close practice')
 let bridge=false,frames,index,timer,draw,pad=false
 const still=()=>globalThis.LANcadeMotion.matches
 function labels(){
  const key=a=>keys[pad?'padLabel':'label']('bugbusters',a).split(' / ')[0]||'–'
  const controls=[[t('Bewegen','Move'),key('left')+'  '+key('right')],[t('Drehen','Rotate'),key('ccw')+'  '+key('cw')],
   [index?t('Weiter','Continue'):t('Ablegen','Drop'),key('drop')],[t('Übung wechseln','Switch exercise'),key('watch')],[t('Schließen','Close'),pad?key('ranks'):'Esc']]
  $('practiceKeys').replaceChildren(...controls.map(([action,binding])=>{
   const row=document.createElement('div'),kbd=document.createElement('kbd')
   kbd.textContent=binding;row.append(action,kbd);return row
  }))
 }
 function describe({stage,wave}){
  if(stage==='land')return bridge?t('Solange ein Ende aufliegt, hält es den ganzen Chip.','One supported end holds the whole pair up.'):t('Der Chip liegt auf. Jetzt zählen die Farben.','The pair has landed. Look for four in a row.')
  if(stage==='match')return wave===2?t('Blau bildet die zweite Viererreihe. Das ist eine Zweierkette!','Blue makes another four. That’s a two-step chain!'):t('Vier gleiche Farben verschwinden zusammen.','Four matching colours clear together.')
  if(stage==='release')return t('Die Verbindung ist weg. Die freie Hälfte kann jetzt fallen.','The link has gone. The loose half can now fall.')
  if(stage==='fall')return t('Die freie Hälfte fällt senkrecht nach unten.','The loose half falls straight down.')
  if(stage==='retry')return bridge?t('Versuch es mit Rot links auf dem Stapel und Blau rechts über dem Pfeil.','Try red on the stack on the left and blue over the arrow on the right.'):t('Drehe den Chip hochkant. Beide roten Hälften müssen über den Viren stehen.','Turn the pair upright. Both red halves must be above the viruses.')
  if(stage==='done')return bridge?t('Zweierkette! Erst verschwand Rot, dann fiel Blau in die Lücke und löschte die zweite Reihe.','Chain of two! Red cleared, then blue fell into the gap and cleared the second row.'):t('Geschafft! Die zwei roten Hälften und die zwei Viren ergaben eine Viererreihe.','Four in a row! The two red halves cleared both viruses.')
  return bridge?t('Baue eine Brücke. Rot gehört auf den Stapel, Blau über die Lücke. Was fällt zuerst?','Build a bridge. Put red on the stack and blue over the gap. What falls first?'):t('Stelle den roten Chip hochkant auf die beiden Viren. Die gestrichelten Felder zeigen die Landung.','Stand the red pair upright on the two viruses. The dashed cells show where it will land.')
 }
 function show(){
  clearTimeout(timer)
  const frame=frames[index],last=index===frames.length-1
  draw(frame,bridge,shell())
  canvas.ariaLabel=describe(frame)
  labels()
  $('practiceGoal').textContent=describe(frame)
  next.textContent=!index?t('Ablegen','Drop'):last?frame.stage==='done'&&!bridge?t('Zur Brücke','Try the bridge'):t('Nochmal','Try again'):t('Weiter','Next')
  if(frame.stage==='land'||frame.wave===2&&frame.stage==='match')fx('land')
  if(index&&!last&&!still())timer=setTimeout(()=>{if(!still())advance()},frame.stage==='fall'?180:frame.stage==='match'?980:680)
 }
 function begin(second){
  resetInput()
  bridge=second
  $('practicePair').ariaPressed=String(!bridge)
  $('practiceBridge').ariaPressed=String(bridge)
  frames=[example(bridge)];index=0
  canvas.focus({preventScroll:true})
  show()
 }
 function advance(){
  if(!index){
   const {grid,pair}=frames[0]
   frames.push(...preview(grid,pair))
  }else if(index===frames.length-1)return begin(bridge||frames[index].stage==='done')
  index++
  show()
 }
 function close(){
  if(!dialog.open)return
  clearTimeout(timer);frames=null;resetInput();dialog.close()
 }
 $('practiceStart').onclick=()=>{
  draw??=painter(canvas)
  dialog.showModal();begin(false)
 }
 $('practiceClose').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 $('practicePair').onclick=()=>begin(false)
 $('practiceBridge').onclick=()=>begin(true)
 next.onclick=advance
 return {get open(){return dialog.open},close,labels,act(a,gamepad){
  if(pad!==gamepad){pad=gamepad;labels()}
  if(a==='watch')return begin(!bridge)
  if(a==='ranks')return close()
  if(a==='drop')return advance()
  if(index)return
  const state=frames[0],pair=move(state.grid,state.pair,a)
  if(pair===state.pair)return
  state.pair=pair
  draw(state,bridge,shell())
  if(a!=='down')fx(a)
 }}
}
