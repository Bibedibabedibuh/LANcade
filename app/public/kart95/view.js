import {castShadow,airPass,mirrorSprite} from './atmospherics.js'
import {tyreAtlas,conditions,lightDepth,ultraPixel} from './ultra-ground.js'
import {actionPass,coinGlint,snowCap,starOutline,wheelEffects,hazardLight,projectileTrail} from './ultra-items.js'
import {lens} from './ultra-air.js'
import {landscape,lightFrame,bakeMaterials,materialPixel,reflectionAt} from './materials.js'
import {pixelText} from './pixel-type.js'
import {placeKartLabels,paintKartNumber,kartNames} from './action-feedback.js'
import {poleFlight} from './pole-flight.js'
import {circuitFloorEffects} from './gba-floor-effects.js'
import {snesFloorEffects} from './snes-floor-effects.js'
import {shadow,spray,shellPose,prizeCoins,explosionFrame,panorama} from './race-art.js'
import {tyreSurface,tyreSlip,crushPose,lightningSize,scatteredCoins,lostCoinPose,rescuePose,behind,classicOrder,booHidden,stolenIcon,explosion,courseFish,pickups,wrap,orbit} from './track-core.js'
import {layeredSky,scenery} from './scenery.js'
import {raceEffects,paintParticle,flyingCoinScale,coinSparkles,sparkleCoin,smoke,kartFloor,hornSprites,kartAura,driftProgress,protectionAlpha,suspension,pointLights} from './race-effects.js'
import {flatPixel} from './flat-sprites.js'
import {matchLiquidEdge,terrainMask,surfacePixel,nightPixel,markPanel,headlightAt} from './scene3d.js'
import {colors,turboColors,teamColors} from './item-catalog.js'
import {guestStart,guestRow,kirby,catalogStart,catalogRow,catalogCell,deluxeRow} from './drivers.js'
import {startSignal,finishFlag,finishTiles,duelTiles,victoryPose} from './guide.js'
import {cameraPose} from './camera.js'
import {boostAnimation,boostLight,paintBoost} from './boost-effects.js'
import {terrainRenderer,screenPoint,gridSignal,wallTop,softwareBorders} from './scene3d.js'
import {icon,itemBadge,autopilotSprite,greenShellFrame} from './icons.js'
import {atmosphere,ambientLight} from './weather.js'
import {recoveryAnimation,rescueSprites} from './rescue.js'
import {stoneImpact,launchBurst,weatherFootprints,waterContact} from './track-effects.js'
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
const box=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
const images=new Map()
export function artImage(url){
  if(!images.has(url)){
    const img=new Image()
    img.src=url
    images.set(url,img)
    if(images.size>24)images.delete(images.keys().next().value)
  }
  return images.get(url)
}
let guests,outline,catalog
const deluxeVictory=typeof Image==='undefined'?{}:artImage('./deluxe-victory.png')
export const deluxeSheet=typeof Image==='undefined'?{}:artImage('./deluxe-drivers.png')
export function loadCatalogArt(url){
  catalog=url?artImage(url):null
  return catalog
}
export function hasDriverArt(id,skin){
  return (id>=8||!!skin)&&deluxeSheet.naturalWidth&&deluxeRow(id,skin)!==undefined||
    (id>=8||!!skin)&&catalog?.naturalWidth&&catalogRow(id,skin)!==undefined||
    id>=guestStart&&id<catalogStart&&guests?.naturalWidth
}
export function loadGuestArt(url){
  guests=url?artImage(url):null
  outline=null
  return guests
}
// Draw a one-pixel silhouette behind Kirby, leaving the kart and its wheels unchanged.
function kirbyOutline(){
  if(outline)return outline
  const c=canvas(640,32)
  for(let x=0;x<640;x+=32){
    c.save()
    c.beginPath();c.rect(x,0,32,32);c.clip()
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])
      c.drawImage(guests,x,(kirby-guestStart)*32,32,20,x+dx,dy,32,20)
    c.restore()
  }
  c.globalCompositeOperation='source-in'
  box(c,0,0,640,32,'#000')
  return outline=c.canvas
}
export function drawGuest(c,id,skin,frame,x,y,size){
  const dx=deluxeRow(id,skin)
  if(dx!==undefined&&deluxeSheet.naturalWidth){
    c.drawImage(deluxeSheet,frame*32,dx*32,32,32,x,y,size,size)
    return
  }
  const row=catalogRow(id,skin)
  if(row!==undefined&&catalog?.naturalWidth){
    // Keep wheels and kart scale aligned with the 32-pixel ROM slots.
    const side=Math.round(size*catalogCell/32)
    c.drawImage(catalog,frame*catalogCell,row*catalogCell,catalogCell,catalogCell,
      Math.round(x+(size-side)/2),Math.round(y+size-side),side,side)
    return
  }
  if(!guests?.naturalWidth||id<guestStart||id>=catalogStart)return
  if(id===kirby)c.drawImage(kirbyOutline(),frame*32,0,32,32,x,y,size,size)
  c.drawImage(guests,frame*32,guestRow(id,skin)*32,32,32,x,y,size,size)
}
export function preloadArt(track){
  if(track.floorArt)artImage(track.floorArt)
  if(track.snesFloorArt)artImage(track.snesFloorArt)
  if(track.ground)for(const url of [track.ground,track.background,track.propArt,track.hudArt,track.crushArt,track.stolenArt,track.drivers,track.turns,track.sprites,track.pipeArt,track.obstacleArt,track.lakitu,track.lightArt,track.matchArt,track.rivalArt,track.projectileArt,track.blockArt,track.fishArt,track.lavaArt,track.warningArt,track.finishArt,track.victoryArt,track.wheelArt,track.timeFont,track.duelFont,track.panelArt])if(url)artImage(url)
}
// The ROM inventory tiles include a black backdrop and a bottom rule.
// Cache transparent copies for use on the road, retaining a one-pixel outline.
const worldSheets=new WeakMap()
function worldItems(sheet){
  if(worldSheets.has(sheet))return worldSheets.get(sheet)
  const c=canvas(144,16)
  c.drawImage(sheet,0,0)
  const image=c.getImageData(0,0,144,16)
  const rgba=image.data
  const colored=(x,y)=>{
    if(y<0||y>=14)return false
    const i=4*(144*y+x)
    return rgba[i]||rgba[i+1]||rgba[i+2]
  }
  for(let y=0;y<16;y++)for(let x=0;x<144;x++){
    let show=false
    for(let i=Math.max(x&~15,x-1);i<=Math.min(x|15,x+1);i++)
      if(colored(i,y)||colored(i,y-1)||colored(i,y+1))show=true
    if(!show||y>=14)rgba[4*(144*y+x)+3]=0
  }
  c.putImageData(image,0,0)
  worldSheets.set(sheet,c.canvas)
  return c.canvas
}
export function itemSprite(c,road,id,x,y,size){
  if(id===3||id===5){
    // Reserve the rim on both sides, also for the individual orbiting shells.
    const pad=size/16
    c.drawImage(icon(3),1,1,18,18,x-pad,y-pad,size+pad*2,size+pad*2)
    return
  }
  if(itemBadge(id)&&classicOrder.includes(id)){
    c.drawImage(itemBadge(id),2,2,16,16,x,y,size,size)
    return
  }
  if(id===stolenIcon){
    const stolen=road.art?.stolenArt&&artImage(road.art.stolenArt)
    if(stolen?.naturalWidth){
      c.imageSmoothingEnabled=false
      c.drawImage(stolen,x,y,size,Math.round(size*14/16))
      return
    }
    id=22 // Earlier packs have only the normal Boo icon.
  }
  const index=classicOrder.indexOf(({4:2,5:3,6:17,7:1})[id]??id)
  const sheet=road.art?.sprites&&artImage(road.art.sprites)
  if(sheet?.naturalWidth&&index>=0){
    c.imageSmoothingEnabled=false
    c.drawImage(worldItems(sheet),index*16,0,16,16,x,y,size,size)
  }else c.drawImage(icon(id,false),x,y,size,size)
}
// OBJ page 2, tiles $00, $02, $04 captured during a road drift on
// Mario Circuit 1. Only palette entries 0, 5, 6 and 7 occur in the tiles.
const smokeSheets=[]
function slipSprites(dirt){
  const key=Number(dirt)
  if(!smokeSheets[key]){
    const ctx=canvas(48,16)
    const colors=dirt?['','#d6bd8c','#8c7931','#ad9c52']:['','#fff','#7b797b','#cecfce']
    const tiles=['AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAADcAAAAMAAAAHANAABcNQAAXDUAAHw/AAD8PwAA8A8AAAAAAA==',
      'AAAAAAAAAAAAAAAAAAAAAAgAAAAuAAAACAAAAAC+AgCA/wsA4P8rAOD/LwCg/y8AoOovAKCqKgCAqgoAAKoAAA==',
      'oAAAAPgCAAD4AgoAoKCvAAD6/wKA//8LgP//C+D//y/gq/8v4KrqL6CqqiqAqqoKgKqqCgCqqgIAoCoAAAAAAA==']
    for(const [i,tile] of tiles.entries()){
      const data=atob(tile)
      for(let j=0;j<256;j++){
        const color=colors[(data.charCodeAt(j>>2)>>(j%4*2))&3]
        if(color)box(ctx,i*16+j%16,j>>4,1,1,color)
      }
    }
    smokeSheets[key]=ctx.canvas
  }
  return smokeSheets[key]
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
}
function deluxePainter(road,levels,atlas){
  if(!atlas)return
  let last=0,previous=false
  const strips=levels.map((tex,level)=>{
    const size=16>>level,stride=2048>>level
    const c=canvas(size*16,size*16)
    c.imageSmoothingEnabled=level>1
    c.drawImage(atlas,0,0,size*16,size*16)
    const pixels=new Uint32Array(c.getImageData(0,0,size*16,size*16).data.buffer)
    return road.dxChanges.map(({i,n})=>{
      const x=i%128,y=road.mirror?127-(i>>7):i>>7
      const rows=[]
      for(let j=0;j<size;j++){
        const to=(y*size+j)*stride+x*size
        const src=((n>>4)*size+(road.mirror?size-j-1:j))*size*16+(n%16)*size
        rows.push([to,tex.slice(to,to+size),pixels.subarray(src,src+size)])
      }
      return rows
    })
  })
  return (dirty,tick,sunny)=>{
    const current=road.dxStage,animate=!sunny&&!!(tick&16)
    if(last===current&&previous===animate)return
    for(const [k,{stage,i,motion}] of road.dxChanges.entries()){
      if(motion?previous===animate:(last>=stage)===(current>=stage))continue
      const active=motion?animate:current>=stage
      if(!motion){
        const index=road.mirror?(127-(i>>7))*128+i%128:i
        terrainMask(road)[index]=active?(stage&&[27,40].includes(road.dx)?2:0):(road.dxChanges[k].base<80?4:0)
      }
      for(const [l,tex] of levels.entries())for(const [to,base,alt] of strips[l][k])tex.set(active?alt:base,to)
      dirty.push([16*(i%128),16*(road.mirror?127-(i>>7):i>>7),16])
    }
    if(dirty.length>96)dirty.splice(0,dirty.length,[0,0,2048])
    last=current;previous=animate
  }
}
function deluxeActor(c,img,o,tick,cam){
  const row=o.dxRow,y=row===14?0:row*32
  const size=row===1?2.3:row===7?5.5:3.9
  const top=-size-(o.lift||0)
  if(cam)castShadow(c,cam,size*.43,o.lift)
  if([0,1,9,10].includes(row)){
    if(row===9)for(let k=0;k<2;k++)c.drawImage(img,16,y,16,16,-size/2,top-k*2.9,size,size)
    c.drawImage(img,row!==9&&(tick&16)?16:0,y,16,16,-size/2,top-(row===9?5.8:0),size,size)
  }else{
    for(const side of [1,-1]){
      c.save()
      c.scale(side,1)
      c.drawImage(img,0,y,16,16,-size/2,top,size/2,size/2)
      c.drawImage(img,16,y,16,16,-size/2,top+size/2,size/2,size/2)
      c.restore()
    }
  }
}

function floor(road,edgeX,edgeY,software){
  const c=canvas(2048,2048)
  c.imageSmoothingEnabled=false
  if(road.mirror){c.translate(0,2048);c.scale(1,-1)}
  c.drawImage(artImage(road.art.ground),0,0,2048,2048)
  const image=c.getImageData(0,0,2048,2048)
  const levels=[new Uint32Array(image.data.buffer)]
  levels.edgeColor=levels[0][edgeY*2048+edgeX]
  const changed=matchLiquidEdge(levels[0],terrainMask(road),edgeX,edgeY)
  // WebGL generates its own mipmaps. Only the software sampler reads these levels.
  if(!software)return levels
  if(changed)c.putImageData(image,0,0)
  let src=c.canvas
  for(const size of [1024,512,256]){
    const target=canvas(size,size)
    target.drawImage(src,0,0,size,size)
    levels.push(new Uint32Array(target.getImageData(0,0,size,size).data.buffer))
    src=target.canvas
  }
  return levels
}

// The original active panels are already present on the course texture.
// Update the same 2x2 tiles in every mip level when a server snapshot
// changes their state. The atlas holds original and used variants.
function panelPainter(road,levels,enabled){
  const art=road.art
  if(!art.panelArt||!art.drops.length)return
  const cells=art.drops.filter(d=>d[2])
  const source=artImage(art.panelArt)
  const atlas=canvas(256,32)
  atlas.imageSmoothingEnabled=false
  if(road.mirror){atlas.translate(0,32);atlas.scale(1,-1)}
  atlas.drawImage(source,0,0,art.grid?256:128,32)
  // Use matching road tiles for the active half, including each pack's palette.
  const floor=artImage(art.ground)
  const seen=new Set()
  for(const [i,[x,y]] of cells.entries()){
    const style=art.panelStyles[i]
    if(art.grid)break
    if(seen.has(style))continue
    atlas.drawImage(floor,(x-1)*8,(y-1)*8,16,16,128+32*style,0,32,32)
    seen.add(style)
  }
  const span=32/(art.resolution??1)
  let image=atlas.canvas
  const strips=levels.map((_,level)=>{
    if(level||span!==32){
      const scaled=canvas((span*8)>>level,span>>level)
      if(!level)scaled.imageSmoothingEnabled=false
      scaled.drawImage(image,0,0,scaled.canvas.width,scaled.canvas.height)
      image=scaled.canvas
    }
    return new Uint32Array(image.getContext('2d').getImageData(0,0,image.width,image.height).data.buffer)
  })
  // GBA floors are bare, including when items are disabled.
  let last=art.grid?'':'1'.repeat(cells.length)
  const mask=terrainMask(road)
  for(const [x,y] of cells)markPanel(mask,x*16-span/2,(road.mirror?128-y:y)*16-span/2,span,!art.grid)
  return (available,dirty)=>{
    const current=enabled?available.slice(0,cells.length):''
    if(last===current)return
    for(let i=0;i<cells.length;i++){
      if(current[i]===last[i])continue
      const [x,y]=cells[i],style=art.panelStyles[i]+(current[i]==='1'?4:0)
      const left=x*16-span/2,top=(road.mirror?128-y:y)*16-span/2
      markPanel(mask,left,top,span,current[i]==='1')
      dirty.push([left,top,span])
      for(let level=0;level<levels.length;level++){
        const size=span>>level,stride=2048>>level,src=strips[level]
        const to=(top>>level)*stride+(left>>level)
        for(let j=0;j<size;j++){
          const from=(j*8+style)*size
          levels[level].set(src.subarray(from,from+size),to+j*stride)
        }
      }
    }
    last=current
  }
}

function skyline(road){
  const c=canvas(1024,120)
  if(road.mirror){c.translate(1024,0);c.scale(-1,1)}
  c.drawImage(artImage(road.art.background),0,0)
  return c.canvas
}
function sign(c,type,tick){
  const r=(...args)=>box(c,...args)
  if(type==='gate'){
    for(const x of [-12,10]){
      r(x,-9,2,9,'#14132b');r(x+.2,-8,1.6,7,'#525572')
      for(let j=0;j<5;j++)r(x+.4,-7+j,1.2,.3,'#171a34')
      r(x+.4,-1.7,.3,.3,'#78ffc3')
    }
    r(-12,-10,24,3.6,'#161838');r(-12,-10,24,.25,'#ffdc54');r(-12,-6.6,24,.2,'#5affd6')
    for(let i=0;i<6;i++)for(let j=0;j<4;j++)for(const x of [-11,7])if((i+j)%2)r(x+i*.65,-9.6+j*.65,.65,.65,'#fffce2')
    c.save();c.scale(.1,.1);c.fillStyle='#ffe34c';c.font='italic 900 18px Arial';c.textAlign='center';c.fillText('SUPER KART',0,-75);c.restore()
    for(let i=0;i<3;i++)r(-2.2+i*1.7,-6.4,1.1,.85,tick>=0?'#62ffac':tick>=-180+i*60?'#ff4331':'#302641')
  }
}

const borderedLayouts=new WeakMap()
function borderedLayout(src){
  if(!borderedLayouts.has(src)){
    const c=canvas(132,132)
    for(const [x,y] of [[1,2],[2,1],[2,3],[3,2]])c.drawImage(src,x,y)
    c.globalCompositeOperation='source-in';c.fillStyle='#06132b';c.fillRect(0,0,132,132)
    c.globalCompositeOperation='source-over';c.drawImage(src,2,2)
    borderedLayouts.set(src,c.canvas)
  }
  return borderedLayouts.get(src)
}
const layouts=new WeakMap()
function schematic(road){
  if(layouts.has(road))return layouts.get(road)
  const c=canvas(128,128)
  c.fillStyle='#fff'
  if(road.arena){
    for(let i=0;i<128;i++)for(let j=0;j<128;j++){
      const t=road.arenaLayout[(road.mirror?127-i:i)*128+j]
      if(t<32||t>=64&&t<128)c.fillRect(j,i,1,1)
    }
  }else{
    for(let i=0;i<road.nodes.length;i++){
      const a=road.nodes[i],b=road.nodes[(i+1)%road.nodes.length]
      const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/1.6))
      for(let j=0;j<n;j++){
        const x=64+Math.floor((a.x+(b.x-a.x)*j/n)/road.mapUnit)
        const y=64+Math.floor((a.y+(b.y-a.y)*j/n)/road.mapUnit)
        c.fillRect(x-1,y-1,3,3)
      }
    }
  }
  layouts.set(road,c.canvas)
  return c.canvas
}

// 16-pixel balloon reconstructed from the two unobstructed sides of the
// Battle sprites. The two ports have different palettes in each pack.
const balloonTiles=new Map()
function balloonTile(horizons,port){
  const index=(horizons?2:0)+port
  if(balloonTiles.has(index))return balloonTiles.get(index)
  const tile=document.createElement('canvas')
  tile.width=tile.height=16
  const c=tile.getContext('2d')
  const [light,dark]=[['#0084ff','#0000e7'],['#ff0000','#a50000'],['#a500ff','#5200ce'],['#d68c29','#b56329']][index]
  const inset=[6,4,3,2,1,1,0,0,0,0,1,1,2,3,4,6]
  const start=[6,4,3,2,1,1,0,0,1,1,2,3,5]
  const end=[8,10,11,12,12,13,13,13,12,12,11,10,8]
  for(const [y,x] of inset.entries()){
    c.fillStyle=dark
    c.fillRect(x,y,16-2*x,1)
    if(y<start.length){
      c.fillStyle=light
      c.fillRect(start[y],y,end[y]-start[y],1)
    }
  }
  c.fillStyle=horizons?'#d6ffff':'#fff'
  c.fillRect(4,2,2,2);c.fillRect(3,3,2,2)
  balloonTiles.set(index,tile)
  return tile
}

let splat
function inkStamp(){
  if(splat)return splat
  const c=canvas(32,32)
  function blob(x,y,r){
    for(let i=-r;i<=r;i++){
      const a=Math.round(Math.sqrt(r*r-i*i))
      box(c,x-a,y+i,2*a+1,1,'#0b0920')
    }
  }
  blob(16,16,10)
  for(const [x,y,r] of [[9,11,5],[20,10,5],[22,20,5],[10,20,5],[15,24,3],[15,28,1],
    [4,5,2],[8,3,1],[29,7,2],[27,11,1],[3,18,2],[5,26,1],[26,27,2],[19,2,1],[29,17,1]])blob(x,y,r)
  for(const [x,y,l] of [[7,9,3],[9,8,4],[12,7,2],[5,13,2],[19,7,3],[8,11,1],[3,4,2],[28,6,2]])
    box(c,x,y,l,1,'#39305a')
  return splat=c.canvas
}

export function mapView(c,road,players=[],focus,teams=false){
  c.canvas.pendingRoad=road
  c.clearRect(0,0,c.canvas.width,c.canvas.height)
  c.save();c.imageSmoothingEnabled=false
  c.translate(c.canvas.width/2,c.canvas.height/2)
  const scale=Math.min(c.canvas.width,c.canvas.height)/135
  c.scale(scale,scale)
  const outlined=focus&&!road.arena
  const layout=schematic(road)
  if(outlined)c.drawImage(borderedLayout(layout),-66,-66)
  else c.drawImage(layout,-64,-64)
  for(const p of [...players.filter(p=>p!==focus),focus]){
    if(!p||p.eliminated||p.dnf||p.balloons===0||p!==focus&&booHidden(p))continue
    const x=Math.round(p.x/road.mapUnit),y=Math.round(p.y/road.mapUnit)
    const face=road.art.hudArt&&artImage(road.art.hudArt)
    const me=p===focus
    c.save();c.translate(x,y);c.scale(me?.75:.5,me?.75:.5)
    if(me){
      const dx=Math.cos(p.dir),dy=Math.sin(p.dir)
      if(outlined)for(let i=8;i<17;i++)box(c,Math.round(dx*i)-2,Math.round(dy*i)-2,5,5,'#06132b')
      for(let i=8;i<(outlined?17:14);i++)box(c,Math.round(dx*i)-1,Math.round(dy*i)-1,3,3,'#ffec35')
    }
    const ring=teams&&p.team?teamColors[p.team]:me?'#ffec35':'#10142a'
    if(teams&&p.team)for(let i=-11;i<=11;i++){
      const n=Math.floor(Math.sqrt(130-i*i))
      box(c,-n,i,n*2+1,1,me&&Math.abs(i)>9?'#ffec35':ring)
    }
    for(let i=-9;i<=9;i++){
      const n=Math.floor(Math.sqrt(90-i*i))
      box(c,-n,i,n*2+1,1,ring)
      if(Math.abs(i)<8)box(c,1-n,i,n*2-1,1,'#12233b')
    }
    if(hasDriverArt(p.driver,p.skin))drawGuest(c,p.driver,p.skin,10,-8,-8,16)
    else if(face?.naturalWidth&&p.driver<8)c.drawImage(face,256+16*p.driver,0,16,16,-8,-8,16,16)
    else pixelText(c,String(p.n),-3,-3,colors[p.n-1]||'#fff')
    c.restore()
  }
  c.restore()
}

// The block stages are 8x8 Mode 7 tiles in the pack's own palette.
// Update every mip level, even when a client joins after the last stage.
function blockPainter(road,levels,edgeX,edgeY){
  const art=road.art.blockArt&&artImage(road.art.blockArt)
  const width=128*(road.art.resolution??1),tileSize=2048/width
  const painted=[]
  const strips=levels.map((_,level)=>{
    if(!art)return
    const size=16>>level,atlas=canvas(size*4,size)
    atlas.imageSmoothingEnabled=level>1
    if(road.mirror){atlas.translate(0,size);atlas.scale(1,-1)}
    atlas.drawImage(art,0,0,size*4,size)
    return new Uint32Array(atlas.getImageData(0,0,size*4,size).data.buffer)
  })
  return dirty=>{
    for(const [i,index] of road.broken.entries()){
      const stage=road.blockStages[i]
      if(painted[i]===stage)continue
      painted[i]=stage
      const x=index%width,row=Math.floor(index/width),y=road.mirror?width-1-row:row
      dirty.push([x*tileSize,y*tileSize,tileSize])
      for(const [level,tex] of levels.entries()){
        const size=tileSize>>level,stride=2048>>level,src=strips[level]
        for(let j=0;j<size;j++){
          const to=(y*size+j)*stride+x*size,from=(j*4+stage-1)*size
          if(src)tex.set(src.subarray(from,from+size),to)
          else tex.fill(tex[(edgeY>>level)*stride+(edgeX>>level)],to,to+size)
        }
      }
    }
  }
}

// One 640 x 32 driver strip per palette. Only recolour the drivers in use.
// Reconstruct from the index plane, since several source colours can be equal.
function starStrips(image){
  const cache=new Map()
  return (driver,palette)=>{
    if(!image?.naturalWidth||palette==null)return null
    if(!cache.has(driver)){
      const ctx=canvas(640,8*32)
      ctx.drawImage(image,0,driver*32,640,32,0,0,640,32)
      ctx.drawImage(image,0,256,128,1,0,32,128,1)
      const input=ctx.getImageData(0,0,640,33).data
      const pixels=ctx.createImageData(640,256)
      const stride=640*32*4
      for(let i=0;i<stride;i+=4)if(input[i+3]){
        for(let j=0;j<8;j++){
          const src=stride+(j*16+(input[i+2]&15))*4,dst=j*stride+i
          pixels.data[dst]=input[src]
          pixels.data[dst+1]=input[src+1]
          pixels.data[dst+2]=input[src+2]
          pixels.data[dst+3]=255
        }
      }
      ctx.putImageData(pixels,0,0)
      cache.set(driver,ctx.canvas)
    }
    return cache.get(driver)
  }
}

const fade=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const scenerySize=o=>(o.type===12?8:o.type===129?5.2:o.type===143?9:8.4)*(o.zoom??1)

// Super Circuit cells are bottom aligned. Flip about the visible
// sprite, otherwise a small crab jumps up by the transparent padding.
const pivotCache=new WeakMap()
function sceneryPivot(sheet,frame){
  if(!pivotCache.has(sheet))pivotCache.set(sheet,new Map())
  const cache=pivotCache.get(sheet)
  if(!cache.has(frame)){
    const ctx=canvas(64,64)
    ctx.drawImage(sheet,(frame%8)*64,(frame>>3)*64,64,64,0,0,64,64)
    const pixels=ctx.getImageData(0,0,64,64).data
    let top=64,bottom=0
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
      top=Math.min(top,i>>8)
      bottom=(i>>8)+1
    }
    cache.set(frame,1-(top+bottom)/128)
  }
  return cache.get(frame)
}

export function view(el,road,enabled){
  const c=el.getContext('2d',{alpha:false})
  const edge=road.art.edgeTile||0
  const edgeSize=16/(road.art.resolution??1)
  const edgeX=(edge%128)*16,edgeY=road.mirror?2048-edgeSize-(edge>>7)*16:(edge>>7)*16
  const pending=road.art?[road.art.ground,road.art.background].map(artImage):[]
  const props=road.art.propArt&&artImage(road.art.propArt)
  if(props)pending.push(props)
  const drivers=road.art?.drivers?artImage(road.art.drivers):null
  const turns=road.art?.turns?artImage(road.art.turns):null
  const starStrip=starStrips(road.art?.starArt&&artImage(road.art.starArt))
  if(road.art.panelArt&&road.art.drops.length)pending.push(artImage(road.art.panelArt))
  if(road.art.blockArt)pending.push(artImage(road.art.blockArt))
  let ground,sky,paintPanels,paintBlocks,gpuFloor
  const lights=road.art.lightArt&&artImage(road.art.lightArt)
  const lakitu=road.art.lakitu&&artImage(road.art.lakitu)
  const objects=road.arena||road.art.start||road.art.grid?[]:[{...road.at(0),type:'gate'}],drops=pickups(road,enabled)
  const sheet=road.art?.sprites?artImage(road.art.sprites):null
  const coinArt=road.art?.coinArt?artImage(road.art.coinArt):null
  let sunlight=false
  const sunFloor=road.art.sunSky&&(road.art.drops.length?road.art.sunGround:road.art.sunTrial)
  if(sunFloor)pending.push(artImage(sunFloor),artImage(road.art.sunSky))
  const alternate=road.art.dxAtlas&&artImage(road.art.dxAtlas)
  const dxObjects=road.dx&&!road.arena&&artImage(road.dx===47?'./deluxe-dorrie.png':'./deluxe-objects.png')
  if(alternate)pending.push(alternate)
  if(dxObjects)pending.push(dxObjects)
  let paintDeluxe
  const nearObject=road.art.obstacleArt||road.art.pipeArt
  const obstacle=nearObject&&artImage(nearObject)
  if(obstacle)pending.push(obstacle)
  if(sheet)pending.push(sheet)
  if(coinArt)pending.push(coinArt)
  const finishArt=road.art.finishArt&&artImage(road.art.finishArt)
  const wheelArt=road.art.wheelArt&&artImage(road.art.wheelArt)
  const crushArt=road.art.crushArt&&artImage(road.art.crushArt)
  const victoryArt=road.art.victoryArt&&artImage(road.art.victoryArt)
  const duelFont=road.art.duelFont&&artImage(road.art.duelFont)
  const timeFont=road.art.timeFont&&artImage(road.art.timeFont)
  const warningArt=road.art?.warningArt?artImage(road.art.warningArt):null
  const lavaArt=road.art?.lavaArt?artImage(road.art.lavaArt):null
  const snesFloor=road.art.snesFloorArt
  const floorArt=(snesFloor||road.art.floorArt)&&artImage(snesFloor||road.art.floorArt)
  const floorFx=floorArt&&(snesFloor?snesFloorEffects(floorArt):circuitFloorEffects(floorArt,road.art.id))
  if(floorArt)pending.push(floorArt)
  const rivalArt=road.art?.rivalArt?artImage(road.art.rivalArt):null
  const projectileArt=road.art?.projectileArt?artImage(road.art.projectileArt):null
  const matchArt=road.art?.matchArt?artImage(road.art.matchArt):null
  const fishArt=road.art?.fishArt?artImage(road.art.fishArt):null
  if(fishArt)pending.push(fishArt)
  let atlas
  const effects=raceEffects()
  const boost=boostAnimation()
  const thrusts=new Map(),exhaust=new Float32Array(12*4)
  const officials=new Map()
  let imprint,rim
  const style=landscape(road)
  let plane,pixels,software,borderCells,skyLayers,details
  return function draw(state,focus,zoom,time,ghost){
    const h=270,w=Math.min(720,Math.max(164,Math.round(h*el.clientWidth/Math.max(1,el.clientHeight))))
    // HDMA starts on line 24 of the upper 112-line viewport.
    const ref=h/112,near=Math.max(0,1-2*zoom),far=Math.max(0,2*zoom-1)
    const shot=state.shot
    const ultra=state.graphics==='ultra'
    const deluxe=state.graphics==='deluxe'||ultra
    const enhanced=state.graphics==='enhanced'||deluxe
    const clock=state.renderTick??state.tick
    // Finish the flyover before the first red lamp. Blend into the selected zoom.
    const fly=deluxe&&!state.reduced&&!shot&&!road.arena&&state.settings?.mode!=='trial'&&road.art.lightArt?
      fade((-clock-176)/157):0
    const horizon=shot?.horizon??Math.round(24*ref+near*(86-24*ref)+far*(6*ref-2))
    const vanish=shot?.vanish??((22.6*ref)*(1-near)+86*near-10*far)
    const density=Math.min(4,Math.max(2,Math.ceil(el.clientHeight*(devicePixelRatio||1)/h)))
    const reset=()=>c.setTransform(density,0,0,density,0,0)
    if(el.width!==w*density||el.height!==h*density){
      el.width=w*density;el.height=h*density
    }
    c.imageSmoothingEnabled=false
    reset()
    const sunny=!!sunFloor&&state.settings?.sky==='progressive'&&state.skyProgress>=.55
    if(!ground&&pending.some(img=>!img.naturalWidth)){
      box(c,0,0,w,h,'#10142d');c.fillStyle='#fff';c.textAlign='center';c.font='bold 14px Arial'
      c.fillText(pending.some(i=>i.complete&&!i.naturalWidth)?'Paket konnte nicht geladen werden':'Lade Strecke …',w/2,h/2)
      return
    }
    const drawTerrain=terrainRenderer(el)
    const gpu=!!drawTerrain
    if(!ground||sunlight!==sunny||gpuFloor!==gpu){
      sunlight=sunny
      gpuFloor=gpu
      const layer=sunny?{...road,art:{...road.art,ground:sunFloor,background:road.art.sunSky}}:road
      details=null
      ground=floor(layer,edgeX,edgeY,!gpu);sky=skyline(layer);skyLayers=null
      paintDeluxe=!sunny?deluxePainter(road,ground,alternate):null
      paintPanels=panelPainter(road,ground,enabled)
      paintBlocks=blockPainter(road,ground,edgeX,edgeY)
    }
    const dirty=[]
    road.updateDeluxe?.(state.tick-1,state.dxStage,state.sun)
    paintDeluxe?.(dirty,state.reduced?0:state.tick,sunny)
    paintPanels?.(state.available,dirty)
    if(road.art.objectType!==1)paintBlocks(dirty)
    const oldF=Math.min(330,Math.max(185,w*.63))
    const f=shot?.f??(272*ref*(1-near)+oldF*near)
    // Fit the 256-pixel field at 16:9. Extra width reveals more road.
    const fx=shot?.fx??(272*(480/256)*(1-near)+oldF*near)
    const pose=cameraPose(focus,road.mirror)
    let targetX=pose.x,targetY=pose.y,spread=0
    if(fly){
      const field=state.players.filter(p=>!p.dnf)
      if(field.length){
        const cx=field.reduce((n,p)=>n+p.x,0)/field.length,cy=field.reduce((n,p)=>n+p.y,0)/field.length
        targetX+=(cx-targetX)*fly;targetY+=(cy-targetY)*fly
        spread=Math.max(...field.map(p=>Math.hypot(p.x-cx,p.y-cy)))
      }
    }
    const driveBack=62*.4*(1-near)+8.7*near+far*13
    const driveFoot=100*ref*(1-near)+h*.795*near-far*18
    const back=driveBack*(1-fly)+(54+spread*1.85)*fly
    const foot=driveFoot*(1-fly)+143*fly
    const height=shot?.height??((foot-vanish)*back/f)
    // Camera.asm Winner_camera advances $0200 per field to $8000.
    // Centre the orbit on the rolling kart, independent of the locked time.
    const orbitAge=focus.winAge==null?0:Math.min(64,Math.max(0,(state.renderTick??state.tick)-focus.finishTick-2))
    const yaw=shot?.yaw??(focus.winAge==null?pose.yaw+fly*(road.mirror?-.32:.32):focus.dir+(road.mirror?-1:1)*orbitAge*Math.PI/64)
    const cos=Math.cos(yaw),sin=Math.sin(yaw),x=shot?.x??(targetX-back*cos),y=shot?.y??(targetY-back*sin)
    const native=1-near-far
    const weather=atmosphere(state.settings?.sky,road.art,state.skyProgress||0)
    const ambient=ambientLight(weather,clock)
    const night=weather.night,rain=weather.kind==='rain'?weather.intensity:0
    // Sample once before rendering the road, even for off-camera karts.
    // The light and the exhaust sprites then share the same envelope.
    thrusts.clear()
    if(ambient.beams)exhaust.fill(0)
    const lamps=[]
    for(const p of state.players){
      const thrust=boost(state,p)
      if(thrust)thrusts.set(p,thrust)
      if(!ambient.beams||p.eliminated||p.dnf||p.rescue||p.water||p.rocket||p!==focus&&booHidden(p)||lamps.length>=48)continue
      const px=p===focus&&!shot?pose.x:p.viewX??p.x,py=p===focus&&!shot?pose.y:p.viewY??p.y
      boostLight(exhaust,lamps.length,p,thrust)
      lamps.push(px,py,Math.cos(p.dir),Math.sin(p.dir))
    }
    const cam={cos,sin,x,y,w,h,fx,f,vanish,height,night,ambient,lamps,exhaust,tick:clock}
    Object.assign(cam,{deluxe,ultra,edgeX,edgeY,edgeSize})
    if(enhanced)effects.update(state,focus,road,cam)
    floorFx?.update(state,road,yaw)
    if(enhanced&&state.players.some(p=>p.horn))cam.flats=hornSprites(state.players,focus,!shot&&!fly?pose:null)
    if(deluxe||ambient.graded||cam.flats)cam.mask=terrainMask(road)
    if(deluxe){
      skyLayers??=layeredSky(sky,road)
      cam.light=lightFrame(style,weather,clock,ultra,state.reduced)
      if(ultra){
        cam.sky=sky
        cam.skyCenter=131+(yaw+Math.PI/2)*(road.art.grid?2560:1024)/(2*Math.PI)
        cam.gba=!!road.art.grid
      }
      cam.details=details??=bakeMaterials(road,ground[0],style)
      cam.clock=state.reduced?0:Math.floor(clock/3)*.22
      cam.glows=pointLights(state,focus,cam)
      if(ultra){
        Object.assign(cam,conditions(cam.light,weather,clock))
        cam.canopy=['meadow','garden','forest','asphalt','mountain'].includes(style.type)
        cam.atlas=atlas??=tyreAtlas(road)
        atlas.update(state,cam,focus)
        cam.props=road.propsAt?.(state.tick,state.actorEvents,state.players)
        cam.occlusion=lightDepth(road,cam,cam.props??(road.art.objectType===1?[]:road.obstacles??[]))
      }
    }
    const edgeColor=ground.edgeColor
    box(c,0,0,w,h,'rgb('+(edgeColor&255)+','+(edgeColor>>8&255)+','+(edgeColor>>16&255)+')')
    panorama(c,deluxe&&!state.reduced?skyLayers(cam,yaw):sky,cam,yaw,horizon,!!road.art.grid)
    if(deluxe)scenery(c,road,cam,yaw,horizon)
    // Keep an explicitly selected night or progressive sky in charge.
    if(road.art.id==='gba-6'&&!night&&!weather.dusk&&state.settings?.sky!=='progressive'){
      const laps=state.settings?.laps||3
      const lap=Math.max(0,...state.players.map(p=>p.lap||0))
      const phase=Math.min(1,lap/Math.max(1,laps-1))
      if(phase)box(c,0,0,w,horizon,'rgba(49,17,85,'+phase*.55+')')
    }
    if(night)box(c,0,0,w,h,'rgba(5,14,57,'+night*.74+')')
    if(ambient.skyTint)box(c,0,0,w,h,ambient.skyTint)
    drawTerrain?.(c,road,cam,ground[0],sheet,dirty)
    if(el.dataset.camera!==(shot?.name||(fly?'grid':'drive')))el.dataset.camera=shot?.name||(fly?'grid':'drive')
    el.dataset.renderer=gpu?'webgl2':'software'
    if(!gpu){
      if(ultra)cam.skyPixels=sky.pixels??=new Uint32Array(sky.getContext('2d').getImageData(0,0,1024,120).data.buffer)
      // Perspective plane fallback for machines without a WebGL context.
      if(road.art.objectType===1&&!borderCells){
        borderCells=new Set()
        for(let i=0;i<16384;i++)if(road.surface((i%128-63.5)*3.2,((i>>7)-63.5)*3.2)===130)borderCells.add(i)
        for(const i of road.broken)borderCells.add(road.mirror?i^0x3f80:i)
      }
      if(!plane||plane.width!==w||plane.height!==h-horizon){
        software=canvas(w,h-horizon)
        plane=software.createImageData(w,h-horizon)
        pixels=new Uint32Array(plane.data.buffer)
      }
      const density=5/(road.art.resolution??1)
      const maskWidth=cam.flats?Math.sqrt(cam.mask.length):0
      for(let i=0,k=0;i<plane.height;i++){
        const depth=f*height/(i+1+horizon-vanish)
        const dx=-sin*depth/fx*density,dy=cos*depth/fx*density
        let tx=1024+(x+depth*cos)*density-dx*w*.5,ty=1024+(y+depth*sin)*density-dy*w*.5
        const level=depth>130?3:depth>72?2:depth>40?1:0
        for(let j=0;j<w;j++,tx+=dx,ty+=dy){
          const outside=tx<0||tx>=2048||ty<0||ty>=2048
          const gap=road.art.objectType===1&&(outside||borderCells?.has((ty>>4)*128+(tx>>4)))
          // Texture and material use the repeated edge tile. Waves, lighting
          // and clouds stay in world space so they continue across the seam.
          const sx=outside?edgeX+(Math.floor(tx)&(edgeSize-1)):tx
          const sy=outside?edgeY+(Math.floor(ty)&(edgeSize-1)):ty
          const rgb=gap?edgeColor:ground[level][((sy>>level)<<(11-level))+(sx>>level)]
          const shaded=ambient.graded?nightPixel(rgb,(tx-1024)/density,(ty-1024)/density,cam,!gap&&!outside):rgb
          const surface=deluxe&&!gap?surfacePixel(materialPixel(shaded,tx,ty,cam,depth,sx,sy),tx,ty,cam,sx,sy):shaded
          let tone=ultra&&!gap?ultraPixel(surface,rgb,tx,ty,cam,depth,sx,sy):surface
          if(cam.flats&&!gap&&!outside&&cam.mask[Math.floor(ty*maskWidth/2048)*maskWidth+Math.floor(tx*maskWidth/2048)]!==5)
            tone=flatPixel(tone,cam.flats,(tx-1024)/density,(ty-1024)/density)
          if(outside&&!gap){
            const fog=fade(Math.max(-tx,-ty,tx-2048,ty-2048)/(12*edgeSize))*fade((depth-65)/350)
            tone=0xff000000|((tone&255)*(1-fog)+(edgeColor&255)*fog)|
              ((tone>>8&255)*(1-fog)+(edgeColor>>8&255)*fog)<<8|
              ((tone>>16&255)*(1-fog)+(edgeColor>>16&255)*fog)<<16
          }
          pixels[k++]=tone
        }
      }
      software.putImageData(plane,0,0)
      c.drawImage(software.canvas,0,horizon)
      if(borderCells)softwareBorders(c,cam,road,borderCells,ground[0])
    }
    if(deluxe)airPass(c,cam,road,horizon)
    if(!state.reduced)weatherFootprints(c,road,cam,weather)
    if(enhanced)effects.groundPass(c,cam,state,focus)
    if(focus.gpOut&&focus.gpAge>=2){
      box(c,0,0,w,h,'rgba(0,0,0,'+Math.min(.78,(focus.gpAge-2)/80)+')')
    }
    const list=[]
    function project(o,kind,thrust){
      const centre=o===focus
      const stopped=centre&&o.finishAge>=185
      const fixed=centre&&o.gpFixed&&!o.gpOut
      const duel=!centre&&kind==='kart'&&o.duelAge!=null&&o.camera&&focus.camera
      const px=duel?o.camera[0]:o.viewX??o.x,py=duel?o.camera[1]:o.viewY??o.y
      // Upright world-space sprite planes, sorted by camera depth. In the
      // chase view the local kart is anchored to the buffered camera target.
      const pinned=!shot&&!fly&&centre&&!stopped&&!fixed
      const pt=screenPoint(cam,pinned?pose.x:stopped?o.finishX:px,pinned?pose.y:stopped?o.finishY:py)
      if(!pt)return
      const {z,u,v,scale}=pt
      if((kind==='obstacle'||kind==='scenery')&&z>=445)return
      // A pursuing kart can still be in frame several lengths behind the target.
      // Let the projected sprite bounds below clip the chase view.
      if(!duel&&(kind==='kart'||kind==='ghost')&&(fly||shot)&&z<(fly?3:12))return
      if(shot&&!centre&&z<8)return
      // Keep raised and oversized GBA sprites until their last visible
      // pixel leaves the frame, even when the base is already below it.
      const size=kind==='scenery'?scenerySize(o):o.type==='gate'?24:6
      const pad=(size/2+(o.shake?.12:0))*scale
      if(u<-pad||u>w+pad||v>h+(size+(o.lift||0))*scale)return
      list.push({o,kind,z,u,v,scale,thrust})
    }
    if(props?.naturalWidth)for(const obj of cam.props??road.propsAt(state.tick,state.actorEvents,state.players))if(!obj.hidden)project(obj,'scenery')
    if(enhanced)effects.particles(project,cam)
    for(const o of objects)project(o,'sign')
    // Project every fixed anchor, retaining the four shared animation clocks.
    const obstacles=courseFish(state,focus)||road.obstacles||[]
    if(sheet?.naturalWidth&&road.art.objectType!==1)for(const [i,o] of obstacles.entries()){
      if(o.hidden||state.actorEvents?.[o.poleIndex??i]?.kind==='launch')continue
      const mole=state.moles?.[i&3]
      if(mole&&mole.state<2)continue
      const moving=mole||state.castle?.[i&3]
      const impactAge=!mole&&moving?.phase===3?14-moving.timer:undefined
      project(moving?{...o,lift:moving.z*.4/256,impactAge}:o,'obstacle')
    }
    for(let i=0;i<state.available.length;i++)if(state.available[i]==='1'&&(!drops[i].box||!paintPanels))project(drops[i],'drop')
    for(const coin of state.looseCoins||[]){
      const tick=state.renderTick??state.tick
      if(tick>coin.land+540&&Math.floor(tick/5)%2)continue
      const t=Math.max(0,Math.min(1,(tick-coin.born)/(coin.land-coin.born)))
      const bounce=Math.max(0,Math.min(1,(tick-coin.land)/10))
      project({...coin,x:coin.fromX+(coin.x-coin.fromX)*t,y:coin.fromY+(coin.y-coin.fromY)*t,
        lift:16*t*(1-t)+3*bounce*(1-bounce)},'drop')
    }
    if(state.line)for(const [i,coin] of state.line.coins.entries()){
      if(focus.lineLap!==focus.lap||!(focus.lineMask&(1<<i)))project(coin,'line')
    }
    // Only the ground tile uses the road plane. Other drops are sorted
    // with the karts, and use the same host clock as scattered coins.
    let tiles
    for(const o of state.looseItems||[]){
      const tick=state.renderTick??state.tick
      if(tick>o.end-(o.kind===10?45:120)&&!state.reduced&&Math.floor(tick/5)%2)continue
      if(o.kind===24&&tick>=o.land){(tiles??=[]).push(o);continue}
      const t=Math.max(0,Math.min(1,(tick-o.born)/(o.land-o.born)))
      const float=o.trap?0:.56+(state.reduced?0:.12*Math.sin((tick-o.land)/8))
      project({...o,x:o.fromX+(o.x-o.fromX)*t,y:o.fromY+(o.y-o.fromY)*t,
        lift:14*t*(1-t)+float*t},'looseItem')
    }
    for(const o of tiles?state.objects.concat(tiles):state.objects){
      if(o.kind!==24){project(o,'hazard');continue}
      // Map the false tile onto the road in perspective, one texel row at a time.
      const pt=screenPoint(cam,o.x,o.y)
      if(!pt||pt.z>155||pt.v>h+3*pt.scale)continue
      c.save()
      const sprite=icon(24)
      const point=(x,y)=>screenPoint(cam,o.x+x*cam.sin-y*cam.cos,o.y-x*cam.cos-y*cam.sin)
      for(let j=0;j<20;j++){
        const y=(j-10)*.22
        const a=point(2.2,y),b=point(-2.2,y),d=point(2.2,y+.22)
        if(!a||!b||!d)continue
        reset();c.transform((b.u-a.u)/20,0,d.u-a.u,d.v-a.v,a.u,a.v)
        c.drawImage(sprite,0,j,20,1,0,0,20,1.1)
      }
      c.restore()
    }
    // In Match Race both karts are still on the track while the camera
    // turns. A recorded time ends scoring, not the other kart's motion.
    for(const p of state.players)if(!p.eliminated&&!p.dnf){
      if(p!==focus&&booHidden(p)||p.grabTicks>0&&p.grabTicks<=59)continue
      project(p,'kart',thrusts.get(p))
      if(p.duelAge!=null||p.gpAge!=null||p.rollAge!=null)continue
      if(p.trailing)project({...behind(p),kind:p.item},'hazard')
      if(p.item>=4&&p.item<=7)for(let i=0;i<p.ammo;i++)project({...orbit(p,p.orbitTick??state.tick,i),kind:p.item,orbit:true},'hazard')
    }
    if(ghost)project(ghost,'ghost')
    if(focus.duelAge!=null&&!(focus.duelLead??(focus.rank===1))){
      c.save()
      c.globalAlpha=Math.min(15,Math.floor(focus.duelAge/4))/20
      c.fillStyle='#000'
      c.fillRect(0,0,w,h)
      c.restore()
    }
    // Apply the weather to solid objects only. Coins, sparks and flames
    // retain their palette, including when a kart occludes its own exhaust.
    function shadeSprite(o){
      if(!ambient.graded)return
      const shade=1-headlightAt(cam,o.viewX??o.x,o.viewY??o.y)*ambient.beams
      if(shade>.01)c.filter='saturate('+(1-shade*Math.min(.55,1-ambient.saturation)).toFixed(2)+') brightness('+
        (1-shade*Math.min(.40,1-ambient.brightness+.14*night)).toFixed(2)+')'
    }
    // Sprite_poo is relative to the hitting driver's screen position.
    // For another kart use its projected scale, including spectator shots.
    if(!road.propsAt&&state.actorEvents)for(const e of Object.values(state.actorEvents)){
      const arc=poleFlight(e,clock)
      if(!arc)continue
      const kart=list.find(a=>a.kind==='kart'&&a.o.n===e.driver)
      if(!kart)continue
      const {u,v,z,scale}=kart
      const unit=kart.o===focus&&!shot?ref:scale*.22
      list.push({kind:'pole',o:{...e,flip:arc.flip},z:z-.01,scale:unit,
        u:Math.round(u+arc.x*unit),v:Math.round(v+(arc.y-20)*unit)})
    }
    list.sort((a,b)=>b.z-a.z)
    const coinTick=state.renderTick??state.tick
    const sparks=coinSparkles(list,coinTick,state.compact,state.reduced)
    if(state.labels!==false)placeKartLabels(list,focus,w,h,state.names??kartNames(state.players),state.boardBounds)
    if(ultra)actionPass(c,cam,list)
    for(const {o,kind,z,u,v,scale,thrust,plate} of list){
      c.save()
      if(gpu&&kind!=='sign'&&z>2&&!(o===focus&&(shot||focus.winAge!=null))){
        // Keep airborne items and the top of a driver visible above
        // a wall. Only clip where a wall intersects the billboard.
        const radius=scale*(kind==='kart'||kind==='ghost'?3:2)
        const left=Math.max(0,u-radius),right=Math.min(w,u+radius)
        const step=Math.max(1/density,(right-left)/32)
        let path
        for(let x=left;x<right;x+=step){
          const y=wallTop(road,cam,x+step/2,z)
          if(y>=h)continue
          if(!path){path=new Path2D();path.rect(0,0,w,h)}
          path.rect(x,y,step,h-y)
        }
        if(path)c.clip(path,'evenodd')
      }
      c.translate(u,v);c.scale(scale,scale)
      if(kind==='scenery'||kind==='obstacle'||kind==='sign')shadeSprite(o)
      c.globalAlpha=kind==='obstacle'||kind==='scenery'?1-fade((z-220)/225):1
      if(!shot&&!fly&&o!==focus&&kind==='kart'&&z<back){
        // Preserve the driver's silhouette when a pursuing kart crosses the camera.
        const overlap=1-fade(Math.abs(u-w/2)/(scale*2.6))
        c.globalAlpha*=1-.56*overlap*fade((back-z)/2)
      }
      if(shot&&o!==focus&&kind==='kart'&&z<28&&Math.abs(u-w/2)<scale*2)c.globalAlpha=.52
      if(kind==='ultraTrail')projectileTrail(c,o)
      else if(kind==='pole'){
        shadeSprite(o)
        if(o.flip)c.scale(1,-1)
        const row=road.art.objectType===6&&!state.reduced?[0,1,2,1][Math.floor(clock)&3]:0
        if(dxObjects?.naturalWidth&&o.dxRow>=0){
          c.scale(4,4);c.translate(0,2)
          deluxeActor(c,dxObjects,o,state.tick)
        }else if(fishArt?.naturalWidth)c.drawImage(fishArt,0,Math.floor(clock)&16?16:0,16,16,-8,-8,16,16)
        else if(obstacle?.naturalWidth)c.drawImage(obstacle,0,row*32,32,32,-8,-8,16,16)
        else if(sheet?.naturalWidth)c.drawImage(sheet,144,0,16,16,-8,-8,16,16)
      }else if(kind==='blueTrail'||kind==='shards')paintParticle(c,kind,o)
      else if(kind==='sign')sign(c,o.type,state.tick)
      else if(kind==='scenery'){
        const size=scenerySize(o)
        if(o.solid||o.shadow)castShadow(c,cam,o.type===129?2.1:1.15,o.lift)
        if(ultra)mirrorSprite(c,cam,road,o,z,()=>{
          if(o.flip)c.scale(-1,1)
          c.drawImage(props,(o.frame%8)*64,(o.frame>>3)*64,64,64,-size/2,-size-o.lift,size,size)
        })
        if(z<15)c.globalAlpha*=.35+.65*fade((z-7)/8)
        if(o.flip)c.scale(-1,1)
        if(o.rotation||o.flipY){
          const cy=-size*sceneryPivot(props,o.frame)-o.lift
          c.translate(0,cy)
          if(o.rotation)c.rotate(o.rotation)
          if(o.flipY)c.scale(1,-1)
          c.translate(0,-cy)
        }
        const jitter=o.shake&&!state.reduced?((state.tick&2) ? .12 : -.12):0
        c.drawImage(props,(o.frame%8)*64,(o.frame>>3)*64,64,64,jitter-size/2,-size-o.lift,size,size)
        if(cam.snow&&o.solid&&!o.rotation&&!o.lift)snowCap(c,props,o.frame,cam.snow,size,0,true)
      }else if(kind==='obstacle'&&dxObjects?.naturalWidth&&o.dxRow>=0){
        if(ultra)mirrorSprite(c,cam,road,o,z,()=>deluxeActor(c,dxObjects,o,state.tick))
        deluxeActor(c,dxObjects,o,state.tick,cam)
      }else if(kind==='obstacle'&&fishArt?.naturalWidth){
        const size=road.art.objectType===4?3.7:1.6
        if(size>2)castShadow(c,cam,1.8,o.lift)
        c.drawImage(fishArt,0,Math.floor(clock)&16?16:0,16,16,-size/2,-size-(o.lift||0),size,size)
      }else if(kind==='obstacle'){
        const type=road.art.objectType
        const lift=o.lift??0
        castShadow(c,cam,1.8,lift)
        if(obstacle?.naturalWidth){
          const row=type===6&&!state.reduced?[0,1,2,1][Math.floor(clock)&3]:0
          if(ultra)mirrorSprite(c,cam,road,o,z,()=>c.drawImage(obstacle,0,row*32,32,32,-1.85,-3.7-lift,3.7,3.7))
          c.drawImage(obstacle,0,row*32,32,32,-1.85,-3.7-lift,3.7,3.7)
          if(cam.snow)snowCap(c,obstacle,row,cam.snow,3.7,lift)
        }
        else c.drawImage(sheet,144,0,16,16,-1.85,-3.7-lift,3.7,3.7)
      }
      else if(kind==='drop'||kind==='line'){
        if(kind==='line'){
          box(c,-1.1,-.28,2.2,.26,'#062844')
          box(c,-1,-.25,2,.14,'#41fcff')
          for(let i=0;i<4;i++)box(c,-.16*(4-i),-2.65+i*.15,.32*(4-i),.15,'#41fcff')
        }
        const hover=1.14+(o.lift||0)-.15*Math.sin(time/180+o.x)
        const coinScale=flyingCoinScale(scale,h,o.land-coinTick)
        castShadow(c,cam,.68,hover,true)
        if(ultra&&!o.box)mirrorSprite(c,cam,road,o,z,()=>{
          c.translate(0,-hover)
          c.scale(coinScale,coinScale)
          if(coinArt?.naturalWidth){
            const tile=wrap(Math.floor((state.renderTick??state.tick)/4+o.x),3)
            c.drawImage(coinArt,tile*16,0,16,16,-.8,-.8,1.6,1.6)
          }else if(sheet?.naturalWidth)c.drawImage(worldItems(sheet),112,0,16,16,-.8,-.8,1.6,1.6)
        })
        c.translate(0,-hover)
        if(coinScale<1){
          c.scale(coinScale,coinScale)
          c.globalAlpha*=fade(coinScale*1.6)
        }
        const count=o.land>coinTick||state.reduced?sparks:3
        if(ultra&&!o.box&&count===3)coinGlint(c,cam.light.time*60,o.x)
        if(enhanced&&o.land!=null)sparkleCoin(c,clock,o.x,count)
        if(o.box){
          c.rotate(Math.sin(time/320)*.2)
          box(c,-.81,-.81,1.62,1.62,'#fff');box(c,-.73,-.73,1.46,1.46,'#24ede5')
          box(c,-.6,-.6,1.2,1.2,'#5331c4')
          c.scale(.05,.05);c.font='bold 26px monospace';c.textAlign='center';c.fillStyle='#fff';c.fillText('?',0,9)
        }else if(coinArt?.naturalWidth){
          const tile=Math.floor((state.renderTick??state.tick)/4+o.x)%3
          c.drawImage(coinArt,wrap(tile,3)*16,0,16,16,-.8,-.8,1.6,1.6)
        }else if(sheet?.naturalWidth){
          c.drawImage(worldItems(sheet),112,0,16,16,-.8,-.8,1.6,1.6)
        }else{
          c.scale(.35+.65*Math.abs(Math.sin(time/260)),1)
          oval(c,0,0,.51,.7,'#ae490e');oval(c,0,-.06,.47,.65,'#ffda27');oval(c,0,-.06,.32,.49,'#ff9723')
          box(c,-.12,-.4,.22,.69,'#fff79a')
        }
      }else if(kind==='looseItem'){
        castShadow(c,cam,.85,o.lift)
        c.translate(0,-o.lift)
        itemSprite(c,road,o.kind,-1,-1.92,2)
        if(!o.trap){
          const x=!state.reduced&&(Math.floor(clock/14)&1)?-.94:.94
          box(c,x-.24,-1.72,.6,.12,'#ffec6e')
          box(c,x,-1.96,.12,.6,'#fffed2')
        }
      }else if(kind==='hazard'){
        if(ultra&&!state.reduced)hazardLight(c,o,clock)
        const shell=!o.placed&&!o.orbit&&[3,5,6,17].includes(o.kind)&&o.age!=null
        const art=shell?projectileArt:o.rival?rivalArt:o.projectile?projectileArt:o.placed?matchArt:null
        if(art?.naturalWidth){
          const size=1.6
          const lift=o.viewLift||0,flying=o.flight!=null&&lift>0
          const pose=shellPose(o.kind,o.back&&o.kind===3?6:o.age||0)
          const row=shell?pose.row:o.rival?({2:0,3:1,16:2,9:3,4:4})[o.kind]:o.kind===2?0:1
          const reflect=shell?pose.flip:o.kind===3&&!!((state.tick-1)&16)
          const green=o.kind===3||o.kind===5?greenShellFrame(art,row):null
          const drawFrame=y=>{
            if(green){
              const pad=size/16
              c.drawImage(green,1,1,18,18,-size/2-pad,y-pad,size+pad*2,size+pad*2)
            }else c.drawImage(art,0,row*16,16,16,-size/2,y,size,size)
          }
          if(ultra)mirrorSprite(c,cam,road,o,z,()=>drawFrame(-size-lift*.4/256))
          c.translate(0,-lift*.4/256)
          c.scale(reflect?-1:1,flying?-1:1)
          drawFrame(flying?0:-size)
        }else if(o.kind===explosion){
          if(enhanced)smoke(c,o,cam)
          const size=Math.max(3,o.radius*1.65)
          c.drawImage(explosionFrame(o.life),-size/2,-size*.64,size,size)
        }else{
          const up=o.lift!=null?o.lift:o.projectile||o.rival?(o.viewLift||0)*.4/256:o.flight!=null?o.flight*.4/256:(o.kind===2||o.kind===4||o.kind===30)&&!o.back&&o.age<31?Math.sin(o.age/31*Math.PI)*4:o.kind===12?3.4:[9,31].includes(o.kind)?Math.abs(Math.sin(o.age/6)):o.kind===10&&o.age<35?Math.sin(o.age/35*Math.PI)*3:0
          if(ultra)mirrorSprite(c,cam,road,o,z,()=>itemSprite(c,road,o.kind,-1,-1.75-up,2))
          c.translate(0,-up-.75)
          if(o.kind===27){
            if(o.impact>0)c.drawImage(explosionFrame(o.impact*2),-2,-2.5,4,4)
            if(o.age&4)c.scale(-1,1)
          }
          if(o.kind===14)c.rotate(time/65)
          itemSprite(c,road,o.kind,-1,-1,2)
        }
      }else{
        const p=o
        if(kind==='ghost'||!p.online)c.globalAlpha=.4
        else if(p.ghost)c.globalAlpha*=.5
        // Keep nearby finishers visible even as both coasting paths converge.
        if(p!==focus&&p.rollAge!=null){
          const gap=Math.hypot(p.x-focus.x,p.y-focus.y)
          c.globalAlpha*=Math.min(1,.55+gap*.09)
        }
        const rescue=p.fall&&(p.fall.duration?recoveryAnimation(p.fall,p.rescue):rescuePose(p.rescue))
        const hoist=p.fall?.duration
        const surfaceTile=road.surface(p.x,p.y)
        const trail=kind==='kart'&&floorFx?.karts.get(p.n)
        if(trail?.ripple){
          c.save();reset()
          floorFx.draw(c,trail,u,v,scale,density,null,true)
          c.restore()
        }
        if(trail)c.save()
        let axle
        // Draw outside the sinking sprite's clip, including on hidden frames.
        const paintTrail=()=>{
          if(!trail)return
          c.restore()
          reset()
          if(snesFloor)shadeSprite(p)
          floorFx.draw(c,trail,u,v,scale,density,axle)
        }
        if(kind==='kart'){
          if(snesFloor?(!trail&&p.fall?.water):(!trail||p.puddle||p.water<0||p.waterExit||p.water>27||p.fall?.water))
            waterContact(c,p,clock,surfaceTile)
          if(p.startLevel>=2&&!state.reduced&&!p.spin&&!p.rescue&&!p.water&&
             !(enhanced&&state.settings?.speedFx))launchBurst(c,p.startLevel,clock)
        }
        if(hoist||p.crush?.hoist||p.lakituExit||p.water>0){
          // The PPU shows the buffered OBJ list one frame after simulation.
          const {top,splash,partial,shift,drop,hidden}=rescueSprites(p,1)
          const px=scale*.0912
          c.save()
          reset()
          if(lakitu?.naturalWidth&&top!=null&&top> -32){
            // The console stores integer OBJ positions. Ease the cloud and
            // the rod together; leave the kart and the rescue timer untouched.
            const prev=officials.get(p.id),dt=clock-prev?.clock
            const blend=dt>=0&&dt<=6&&!state.reduced?1-Math.exp(-dt/1.7):1
            const smoothTop=blend===1?top:prev.top+(top-prev.top)*blend
            officials.set(p.id,{top:smoothTop,clock})
            const left=Math.round(u-31*px),y=Math.round(v+(smoothTop-100)*px),size=Math.round(px*32)
            // The rod tile already contains the upper part of the line.
            // Extend that same pixel column through row 31 of the OBJ.
            c.drawImage(lakitu,0,0,32,32,left,y,size,size)
            // Coin.asm main_lift tracks the departing official, 13 px apart.
            if(p.lakituExit&&coinArt?.naturalWidth)for(let i=0;i<p.liftCoins;i++){
              const cy=smoothTop+30+13*i
              if(cy<80)c.drawImage(coinArt,(Math.floor(clock/4)%3)*16,0,16,16,
                left+Math.round(7*px),Math.round(v+(cy-100)*px),Math.round(16*px),Math.round(16*px))
            }
            const tip=left+Math.round(30*size/32)
            const start=y+Math.round(4*size/32)
            const width=Math.max(1,left+Math.round(31*size/32)-tip)
            c.drawImage(lakitu,30,4,1,1,tip,start,width,y+size-start)
          }
          if(!trail&&splash>=0&&lavaArt?.naturalWidth){
            c.drawImage(lavaArt,32*splash,0,32,40,Math.round(u-16*px),Math.round(v-31*px),Math.round(px*32),Math.round(px*40))
          }
          c.restore()
          if(hidden){paintTrail();c.restore();continue}
          if(hoist||p.exitLift!=null){
            if(partial||drop){
              // Hide the sinking half of the kart behind the surface.
              c.beginPath();c.rect(-3,-8,6,8);c.clip()
              c.translate(0,(partial?16:-shift)*.0912)
            }else{
              if(shift<100)shadow(c,1.51)
              c.translate(0,-shift*.0912)
            }
          }
        }
        if(!hoist&&rescue){
          const {arrive,depart,lift}=rescue
          const raise=p.fall.duration?(p.rescueZ||0)*.4:lift*1.16
          const sink=p.fall.water&&!p.fall.duration?1-lift*(1-rescue.carry)-rescue.carry:rescue.sink
          if(lakitu?.naturalWidth&&arrive>0){
            // The line extends down from the rod while the kart is below the boards.
            const dx=-1.15-(1-arrive)*4-depart*3
            const dy=-2.7-raise-(1-arrive)*6-depart*6
            c.save()
            const tip=dx+1.15,hook=dy-1.42
            const bottom=hook+arrive*(1-depart)*(1.52+sink*6)
            c.beginPath();c.moveTo(tip,hook);c.lineTo(tip,bottom)
            c.strokeStyle='#eee';c.lineWidth=1/scale;c.stroke()
            c.strokeStyle='#ffc637';c.lineWidth=2/scale
            c.beginPath();c.arc(tip-.10,bottom,.10,0,Math.PI);c.stroke()
            const size=Math.round(2.55*scale)
            reset()
            c.drawImage(lakitu,Math.floor(p.rescue/12)%2*32,0,32,32,Math.round(u+dx*scale-size/2),Math.round(v+dy*scale)-size,size,size)
            c.restore()
          }
          if(sink>=1){paintTrail();c.restore();continue}
          if(rescue.carry>.85)shadow(c,1.35)
          c.translate(0,sink*5.6-raise)
          c.scale(1-sink*.7,1-sink*.7)
        }else if(p.water){
          const depth=Math.min(1,Math.max(0,p.water/22))
          const pulse=Math.floor(state.tick/4)%4
          oval(c,0,0,1.12,.22,'#142d6388')
          if(!snesFloor&&(!trail||p.water>27||p.water<0))for(const side of [-1,1]){
            for(let i=0;i<4;i++){
              const phase=(pulse+i)%4
              box(c,side*(.8+phase*.21)-.2,.12*i-.4-(1-depth)*phase*.37,.4,.12,phase&1?'#affbff':'#fff')
            }
          }
          c.beginPath();c.rect(-5,-10,10,10);c.clip()
          c.translate(0,depth*2.7)
        }else if(!hoist&&p.exitLift==null){
          const small=p.mini||p.lightning&&lightningSize(p.lightningView||0)<.75
          const altitude=((p.viewHop??p.hopZ??0)+(p.viewRamp??p.rampZ??0))*.4/256
          castShadow(c,cam,p.mega?2.36:small?.755:1.51,altitude,!!small)
        }
        const wet=surfaceTile===92||surfaceTile===34||p.puddle
        if(snesFloor&&trail?.sink)c.translate(0,2*.0912)
        if(enhanced&&kind==='kart'&&!p.rescue&&!p.water)kartFloor(c,p,clock,deluxe&&!wet?rain:0,false)
        if(ultra&&kind==='kart')wheelEffects(c,p,cam,thrust,trail)
        if(p.horn&&!enhanced){
          const r=(25-p.horn)*.46
          c.strokeStyle='#ffeb69';c.lineWidth=.25;c.beginPath();c.ellipse(0,0,r,r*.36,0,0,Math.PI*2);c.stroke()
        }
        if(p.balloonFlight)c.drawImage(icon(28),-1.6,-10,3.2,3.2)
        if(p.tail){
          const angle=(p.tailSwing||0)*Math.PI/12
          c.drawImage(icon(29),-1.25+3*Math.sin(angle),-2+Math.cos(angle),2.5,2.5)
        }
        if(p.cloud)c.drawImage(icon(26),-1.6,-7.2+.22*Math.sin(clock/6),3.2,3.2)
        if(p.mega)c.scale(1.55,1.55)
        const flat=crushPose(p)
        if(!flat&&(p.lightning||p.lightningView)){
          const size=lightningSize(p.lightningView||0)
          c.scale(size,size)
        }else if(!flat&&p.mini)c.scale(.58,.58)
        const guest=hasDriverArt(p.driver,p.skin)
        const star=!guest&&p.driver<8?starStrip(p.driver,p.starView):null
        if(enhanced&&kind==='kart')kartAura(c,p,clock)
        if(p.star&&(guest||!road.art.starArt)){
          const color=['#ffdc22','#ff6890','#74ffdd','#faffff'][Math.floor(time/75)%4]
          for(let i=0;i<6;i++)box(c,1.6*Math.cos(time/160+i),-((time/280+i*.53)%3),.2,.2,color)
        }
        const feather=!shot&&p===focus&&p.featherView
        const lift=feather?Math.min(feather[0]*.0912,Math.max(0,v/scale-2.85)):
          p.crush&&p.rescueZ?p.rescueZ*.4:p.barrel?p.rampZ*.4/256:p.viewRamp!=null||p.lowRamp||p.rampZ?(p.viewRamp??p.rampZ??0)*.4/256:p.water||p.waterExit?p.waterZ*.4/256:p.viewHop!=null||p.hopping||p.feather||p.skipV!=null?(p.viewHop??p.hopZ??0)*.4/256:
          (p.launch?1.9:.86)*Math.sin(Math.PI*(p.air||0)/(p.launch?35:19))
        const history=effects.karts.get(p.n)
        const spring=deluxe&&!state.reduced?suspension(p,history,clock,surfaceTile):0
        c.translate(0,spring-lift-(p.rescue&&!rescue?2*Math.sin(p.rescue/65*Math.PI):0))
        c.scale(.066,.066)
        const surface=!floorFx&&tyreSurface(p)
        if(surface&&!(deluxe&&wet))spray(c,surface,Math.floor(state.renderTick??state.tick))
        if(enhanced&&!p.air)driftProgress(c,p,clock)
        if(!floorFx&&tyreSlip(p)){
          // Car.asm AN_5. Two mirrored groups of three 16x16 objects,
          // progressing from the rear wheels towards the camera.
          const smoke=slipSprites(p.material>=84)
          const phase=Math.floor(state.renderTick??state.tick)&3
          const sway=[0,1,-1,0][phase]
          for(const side of [-1,1]){
            c.save();c.scale(side*1.375,1.375)
            for(let i=0;i<3;i++){
              const x=8+i*2+sway-8,y=-15+i*5+(phase&1)
              c.drawImage(smoke,16*i,0,16,16,x,y,16,16)
            }
            c.restore()
          }
        }
        if((p.turbo||p.drift&&!p.air)&&!thrust){
          const level=p.spark||p.turboLevel||0,color=turboColors[level],frame=Math.floor(time/28)
          for(const side of [-1,1]){
            c.save();c.scale(side,1);c.translate(15,-2)
            if(level){
              const tail=(p.turbo?8+level*2:3)+(frame+side*2)%3
              oval(c,0,1,7,3,color+'66')
              for(let j=0;j<tail;j++){
                const x=Math.round(j*(p.turbo?.26:1.2)),r=Math.ceil(3*(1-j/tail))
                box(c,x-r,j,2*r,1,color)
                if(r>1)box(c,x-r+1,j,2*r-2,1,'#fff')
              }
            }
            for(let i=0;i<5+level*2;i++){
              const age=(i*7+frame+side*3+13)%13
              const x=Math.round(age*(p.turbo?.55:1.4)+(i%3)*1.5)
              const y=Math.round(age*(p.turbo?1.3:.45)-(i%4)*Math.sin(age*.24)*2)
              box(c,x,y,age<8?2:1,1,i%3?color:'#fff')
              if(level&&age<7&&i%2){
                box(c,x+1,y-1,1,3,color)
                box(c,x+1,y,1,1,'#fff')
              }
            }
            c.restore()
          }
        }
        if(enhanced)c.globalAlpha*=protectionAlpha(p,clock,state.reduced)
        else if((p.itemGuard||p.shield&&p.shield!==p.rescueShield)&&Math.floor(time/80)%2)c.globalAlpha*=p.itemGuard?.48:.68
        if(p.rocket){
          // Rotate the supplied left-facing sprite in exact quarter turns.
          // Keep the entire propulsion plume above the bottom of the viewport.
          const t=c.getTransform(),badge=autopilotSprite()
          const size=Math.max(2,Math.round(t.a*21)*2)/density
          axle=Math.round(t.f)/density
          reset()
          c.save()
          c.translate(Math.round(t.e)/density,axle-size*.5)
          const turn=Math.round((p.dir-yaw)/(Math.PI/2))
          c.rotate((turn+(badge?1:-.5))*Math.PI/2)
          if(ultra&&badge&&!state.reduced){
            // Animate the exhaust from the rear nozzle in sprite space.
            const length=3+(Math.floor(clock/3)&1)
            c.scale(size/20,size/20)
            box(c,7,-2,length,4,'#ff731a');box(c,7,-1,length-1,2,'#fff478')
            c.drawImage(badge,-10,-10,20,20)
          }else c.drawImage(badge||icon(13),-size/2,-size/2,size,size)
          c.restore()
        }
        else{
          // Quantise only the final sprite rectangle. A fractional rotation or
          // moving the origin by half a pixel resamples the whole sprite.
          const t=c.getTransform(),size=Math.max(2,Math.round(t.a*22)*2)/density
          const left=Math.round(t.e)/density-size/2,top=Math.round(t.f+t.a)/density-size
          axle=top+size
          reset()
          const facing=!shot&&p===focus&&p.lightningTurn!=null?p.lightningTurn*Math.PI/32768:
            feather?feather[1]*2*Math.PI/65536:
            !shot&&p===focus&&p.shellView!=null?p.shellTurn:p.dir-yaw+(p.spin&&!p.banana&&!p.fishSpin&&!p.shellSpin&&!p.skidSpin?p.spin*.33:(p.bananaPose??p.faceOffset??0)*2*Math.PI/65536)
          const pose=wrap(Math.round(facing*10/Math.PI),20)
          // The local kart switches from a symmetric rear to a mirrored
          // turning pose even when the chase camera follows the steering.
          const steering=!shot&&p===focus&&p.v>2&&Math.abs(p.rack)>=256&&!flat&&!p.spin&&!p.rescue&&(!p.air||p.lowRamp)&&!p.water&&p.shellView==null&&p.lightningTurn==null
          const frame=p.finishAge>=70||(p.gpAge??p.duelAge??p.winAge)>=66&&p.rank===1?10:!pose&&steering?(p.rack<0?19:1):pose
          // Car.asm test_drift offsets the whole OBJ in integer pixels.
          // Keep the 20 source views rigid and let the simulated face angle
          // select the turn sprite, without resampling the driver's head.
          if(!state.reduced&&!flat&&!p.spin&&!p.rescue&&!p.air&&!p.water&&p.v>2){
            const shake=(snesFloor?trail?.mode==='drift':p.drift||tyreSlip(p))?[0,1,2,1,0,-1,-2,-1][Math.floor(state.renderTick??state.tick)&7]:0
            c.translate(Math.round(shake*size*density/32)/density,0)
          }
          if(state.tick<0&&state.settings?.preset&&state.settings.preset!=='snes'){
            const phase=(state.renderTick??state.tick)*(p.gasAt!=null?.65:.27)+p.n
            c.translate(0,-Math.round((1+Math.sin(phase))*size*(p.gasAt!=null?.014:.006)*density)/density)
          }
          const wave=victoryPose(p)&&!p.lightning
          const celebrate=wave&&victoryArt?.naturalWidth&&p.driver<8
          const winnerRow=wave&&guest&&deluxeVictory.naturalWidth?deluxeRow(p.driver,p.skin):undefined
          if(wave&&guest&&winnerRow===undefined)c.translate(0,-Math.round(size*.08))
          const sheen=ultra?reflectionAt(p.x,p.y,surfaceTile,cam.light):0
          const reflect=deluxe&&(sheen>0||wet||surfaceTile===78&&road.art.theme===4||rain>.05&&surfaceTile>=64&&surfaceTile<80)
          const echo=deluxe&&!state.reduced&&p.turbo&&history?.images.length
          const frozen=trail?.frozen&&!flat&&!star&&size>8
          const outline=ultra&&p.star&&!frozen&&!wave&&!p.rescue&&!p.water
          const rimLight=deluxe&&!p.star&&!frozen&&!flat&&!p.rescue&&!p.water&&kind==='kart'
            ?Math.max(night,weather.dusk)*fade((size-12)/16):0
          if(frozen||(reflect||echo||outline||rimLight)&&!flat&&kind==='kart'&&!p.rescue&&!p.water&&size>8){
            // Reflect the actual driver frame, including alternate guest outfits.
            imprint??=canvas(32,32)
            imprint.imageSmoothingEnabled=false
            imprint.clearRect(0,0,32,32)
            if(star)imprint.drawImage(star,frame*32,p.starView*32,32,32,0,0,32,32)
            else if(winnerRow!==undefined)imprint.drawImage(deluxeVictory,0,winnerRow*32,32,32,0,0,32,32)
            else if(guest)drawGuest(imprint,p.driver,p.skin,frame,0,0,32,32)
            else if(celebrate)imprint.drawImage(victoryArt,0,p.driver*32,32,32,0,0,32,32)
            else if(deluxeSheet.naturalWidth&&p.driver<8&&!p.skin)drawGuest(imprint,p.driver,p.skin,frame,0,0,32,32)
            else if(turns?.naturalWidth&&p.driver<8)imprint.drawImage(turns,frame*32,p.driver*32,32,32,0,0,32,32)
            c.save()
            if(reflect&&!p.rescue&&!p.water&&!p.air&&!p.rampZ){
              c.save();c.translate(left,top+size);c.scale(1,ultra?-.64:-.48)
              const opacity=c.globalAlpha*Math.max(sheen,wet?.22:surfaceTile===78?.17:.14*rain)
              for(let i=0;i<8;i++){
                c.globalAlpha=opacity*(i+1)/8
                const shift=wet&&!state.reduced?Math.round(Math.sin(i+clock*.18)*size/38):0
                c.drawImage(imprint.canvas,0,i*4,32,4,shift,(i-8)*size/8,size,size/8)
              }
              c.restore()
            }
            // Subtract a shifted copy from the current pose before the boost
            // tint. Only a single pixel inside the upper silhouette catches light.
            if(rimLight){
              rim??=canvas(32,32)
              rim.clearRect(0,0,32,32)
              rim.drawImage(imprint.canvas,0,0)
              rim.globalCompositeOperation='destination-out'
              rim.drawImage(imprint.canvas,1,1)
              rim.globalCompositeOperation='source-in'
              rim.fillStyle='rgb('+Math.round(255-94*night)+',206,'+Math.round(135+120*night)+')'
              rim.fillRect(0,0,32,32)
              rim.globalCompositeOperation='source-over'
            }
            if(echo){
              imprint.globalCompositeOperation='source-atop'
              imprint.fillStyle=turboColors[p.turboLevel||1]+'b0'
              imprint.fillRect(0,0,32,32)
              imprint.globalCompositeOperation='source-over'
              for(const image of history.images){
                const past=screenPoint(cam,image.x,image.y)
                if(!past||past.z<4||past.v>h+size*.7)continue
                const d=Math.round(size*Math.min(1.25,past.scale/scale))
                c.globalAlpha=.25*fade(p.turbo/8)*Math.max(0,1-(clock-image.time)/12)
                c.drawImage(imprint.canvas,Math.round(past.u-d/2),Math.round(past.v-d),d,d)
              }
            }
            c.restore()
            if(outline)starOutline(c,imprint,left,top,size,cam.light.time)
          }
          // Side and front views hide the exhausts behind the kart body.
          const fire=thrust&&!flat&&!celebrate
          const behindKart=frame>=5&&frame<=15
          const grounded=!p.air&&!p.rampZ&&!p.hopZ
          if(fire&&behindKart)paintBoost(c,thrust,left,top,size,grounded,frame)
          if(!star)shadeSprite(p)
          // Four transparent pixels inside the rear engine otherwise
          // flash the moving road through Mario's kart over small ramps.
          if(!flat&&!guest&&!celebrate&&!star&&turns?.naturalWidth&&p.driver===0&&frame===0){
            c.fillStyle='#192e35'
            c.fillRect(left+size*.25,top+size*26/32,size*.5,size*4/32)
          }
          if(flat){
            const px=scale*24.8/272,dx=px*(1-native+native*(w/256)/ref)
            const centre=Math.round(u+flat.x*dx),base=Math.round(v+2*px)
            const half=Math.round(16*dx)
            if(!guest&&crushArt?.naturalWidth&&p.driver<8){
              for(let i=0;i<2;i++){
                const y=v+(2-(i?flat.right:flat.left))*px,top=Math.round(y-16*px)
                c.drawImage(crushArt,16*i,p.driver*16,16,16,centre+(i-1)*half,top,half,Math.round(y)-top)
              }
            }else{
              // Guests and older packs have no dedicated flattened pose.
              c.translate(centre,base-Math.round(flat.left*px))
              c.scale(1,.25)
              if(guest)drawGuest(c,p.driver,p.skin,0,-half,-2*half,2*half)
              else if(turns?.naturalWidth)c.drawImage(turns,0,p.driver*32,32,32,-half,-2*half,2*half,2*half)
              else if(drivers?.naturalWidth)c.drawImage(drivers,0,p.driver*64,64,64,-half,-2*half,2*half,2*half)
              reset()
            }
          }else if(winnerRow!==undefined)c.drawImage(deluxeVictory,0,winnerRow*32,32,32,left,top,size,size)
          else if(guest)drawGuest(c,p.driver,p.skin,frame,left,top,size)
          else if(celebrate)
            c.drawImage(victoryArt,0,p.driver*32,32,32,left,top,size,size)
          else if(star)c.drawImage(star,frame*32,p.starView*32,32,32,left,top,size,size)
          else if(deluxeSheet.naturalWidth&&p.driver<8&&!p.skin)drawGuest(c,p.driver,p.skin,frame,left,top,size)
          else if(turns?.naturalWidth&&p.driver<8)c.drawImage(turns,frame*32,p.driver*32,32,32,left,top,size,size)
          else if(drivers?.naturalWidth&&p.driver<8)c.drawImage(drivers,wrap(Math.round(facing*4/Math.PI),8)*64,p.driver*64,64,64,left,top,size,size)
          if(!flat&&!guest&&!star&&p.wheelDark&&wheelArt?.naturalWidth&&p.driver<8)
            c.drawImage(wheelArt,celebrate?640:frame*32,p.driver*32,32,32,left,top,size,size)
          if(ambient.graded)c.filter='none'
          if(rimLight){
            c.save()
            c.globalAlpha*=.33*rimLight
            c.drawImage(rim.canvas,0,0,32,24,left,top,size,size*.75)
            c.restore()
          }
          if(frozen){
            imprint.save()
            imprint.globalCompositeOperation='source-atop'
            imprint.fillStyle='#92eaff99'
            imprint.fillRect(0,0,32,32)
            if(ultra){
              imprint.fillStyle='#d5ffffcc'
              for(let i=0;i<36;i++){
                const y=(7*i)%32
                const age=state.reduced?40:clock-trail.start
                if(32-y<age*.92)imprint.fillRect((13*i)%32,y,2,2+i%4)
              }
            }
            imprint.restore()
            c.drawImage(imprint.canvas,left,top,size,size)
          }
          if(fire&&!behindKart)paintBoost(c,thrust,left,top,size,grounded,frame)
          if(p.balloons){
            const tile=balloonTile(road.art.key.startsWith('horizons/'),(p.n-1)&1)
            const d=Math.max(2,Math.round(size*.41))
            for(let i=0;i<p.balloons;i++){
              const x=left+size/2+(i-(p.balloons-1)/2)*d
              const y=top+size*(i%2?.62:.53)+Math.sin((state.signalTick??state.tick)*.1+i)*size*.04
              c.drawImage(tile,Math.round(x-d/2),Math.round(y),d,d)
            }
          }
        }

        paintTrail()
        const now=state.renderTick??state.tick
        const age=now-Math.max(p.kartHit??-Infinity,p.itemHit??-Infinity)
        if(age>=0&&age<16&&kind!=='ghost'){
          c.save();reset()
          const x=u+(p.kartHit>=now-16?p.hitSide:0)*scale*.78,y=v-scale*.86
          const n=Math.max(1,Math.round(scale*(16-age)/120))
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4+.2,d=scale*(.2+age*.092)*(j%2?.82:1)
            const px=Math.round(x+Math.cos(a)*d),py=Math.round(y+Math.sin(a)*d)
            box(c,px-n,py,3*n,n,'#ffae00')
            box(c,px,py-n,n,3*n,'#fff167')
            box(c,px,py,n,n,'#fff')
          }
          c.restore()
        }
        if(plate){
          c.restore();c.save()
          const {x,y,width,name,number}=plate
          box(c,x,y,width,11,['#002929','#9c252d','#10488f','#146839'][p.team||0])
          pixelText(c,name,x+3,y+2,'#fff',30)
          paintKartNumber(c,number,x+width-15,y)
        }
      }
      if(o.impactAge!=null&&(kind==='obstacle'||kind==='scenery'))stoneImpact(c,o.impactAge,state.reduced)
      c.restore()
    }
    const now=state.renderTick??state.tick
    if(ultra&&cam.flash>0)box(c,0,0,w,h,'rgba(215,231,255,'+cam.flash+')')
    // External cameras do not inherit effects attached to the driver's visor.
    if(shot)return
    if(ultra)lens(c,cam)
    const pickup=Math.floor(now-focus.coinPickup)
    if(coinArt?.naturalWidth&&pickup>=0&&pickup<33){
      const t=pickup+1,y=Math.round(foot+(-28+(-1536*t+48*t*(t-1))/256)*ref)
      const size=16*Math.round(ref),x=Math.round(w/2)
      c.drawImage(coinArt,(t>>2)%3*16,0,16,16,x-size/2,y,size,size)
      for(let i=0;i<5;i++){
        const a=t*.1+i*1.257,dx=Math.round(x+(13+t*.2)*ref*Math.cos(a)),dy=Math.round(y+size/2+12*ref*Math.sin(a))
        const b=(i+t)%6<3?2:1
        box(c,dx-b,dy,3*b,b,'#ffdb26');box(c,dx,dy-b,b,3*b,'#ffffbc')
      }
    }
    const flight=now-focus.blooperLaunch
    if(flight>=0&&flight<42){
      const t=flight/42,size=20*Math.max(1,Math.ceil(3*(1-t)))
      const x=Math.round(w/2+Math.sin(t*5)*22-size/2)
      const y=Math.round(foot-42-(foot+18)*(t*.62+t*t*.38)-size/2)
      c.drawImage(itemBadge(8)||icon(8),x,y,size,size)
    }
    if(coinArt?.naturalWidth&&focus.coinPrize!=null){
      for(const {y,tile} of prizeCoins((state.renderTick??state.tick)-focus.coinPrize)){
        const size=Math.round(16*ref)
        c.drawImage(coinArt,tile*16,0,16,16,Math.round((w-size)/2),Math.round(foot+(y-100)*ref),size,size)
      }
    }
    const coin=lostCoinPose(focus)
    if(coin&&coinArt?.naturalWidth){
      const [x,y,tile]=coin,size=Math.round(16*ref)
      c.drawImage(coinArt,tile*16,0,16,16,Math.round(w/2+(x-128)*ref),Math.round(y*ref),size,size)
    }
    if(!state.looseCoins&&coinArt?.naturalWidth)for(const [x,y,,,wait,tile] of scatteredCoins(focus)){
      if(wait)continue
      const size=Math.round(16*ref)
      c.drawImage(coinArt,tile*16,0,16,16,Math.round(w/2+((x>>8)-128)*ref),Math.round((y>>8)*ref),size,size)
    }
    const intro=lights&&startSignal(clock,true)
    if(intro&&lights.naturalWidth&&lakitu?.naturalWidth){
      const {top,stage}=intro
      const plane=fly&&gridSignal(cam,pose,driveBack,driveFoot,top,ref)
      const unit=plane?plane.unit:ref
      const x=Math.round(plane?plane.x:36*w/256),y=Math.round(plane?plane.y:top*ref)
      const size=Math.round(32*unit)
      c.drawImage(lakitu,stage===3?32:0,0,32,32,x,y,size,size)
      for(let i=0;i<3;i++){
        const tile=(i===2?0:2)+(stage>i?1:0)
        const y0=Math.round((16+8*i)*unit),y1=Math.round((24+8*i)*unit)
        c.drawImage(lights,tile*8,0,8,8,x+Math.round(27*unit),y+y0,Math.round(8*unit),y1-y0)
      }
    }
    if(focus.duelAge!=null&&duelFont?.naturalWidth){
      const step=Math.max(1,Math.min(ref,w/110))
      duelTiles(focus,(x,y,tile)=>{
        const left=Math.round(w/2+(x-128)*step),top=Math.round(y*ref)
        c.drawImage(duelFont,tile*8,0,8,8,left,top,Math.round(w/2+(x-120)*step)-left,Math.round((y+8)*ref)-top)
      })
    }
    if(focus.winAge!=null||focus.finishAge!=null||(focus.duelLead??(focus.rank===1))&&focus.duelAge!=null||focus.gpAge!=null){
      const flag=finishFlag((focus.finishAge??focus.duelAge??focus.gpAge??focus.winAge)-1+(clock-state.tick))
      if(flag&&finishArt?.naturalWidth){
        const x=flag.x/256-16,y=flag.y/256-32
        c.drawImage(finishArt,flag.frame*40,0,40,32,Math.round(w/2+(x-128)*ref),Math.round(y*ref),Math.round(40*ref),Math.round(32*ref))
      }
      if(timeFont?.naturalWidth)finishTiles(focus,(x,y,tile,phase)=>{
        const left=Math.round(w/2+(x-128)*ref),top=Math.round(y*ref)
        c.drawImage(timeFont,tile*8,phase*8,8,8,left,top,Math.round(w/2+(x-120)*ref)-left,Math.round((y+8)*ref)-top)
      })
    }
    const warning=focus.warning
    if(warning?.age>=2&&warningArt?.naturalWidth){
      const x=(warning.x>>8)-16,y=(warning.y>>8)-32
      const frame=Math.floor((warning.age-2)/17)&1
      c.drawImage(warningArt,frame*40,0,40,32,Math.round(w/2+(x-128)*ref),Math.round(y*ref),Math.round(40*ref),Math.round(32*ref))
    }
    if(focus.ink&&focus.finish==null&&focus.duelAge==null&&focus.gpAge==null){
      c.save();c.globalAlpha=.91*Math.min(1,focus.ink/45)
      for(const [x,y] of [[.23,80],[.74,141],[.4,194]]){
        c.drawImage(inkStamp(),Math.round(x*w)-64,y-64,128,128)
      }
      c.restore()
    }
    return yaw
  }
}
