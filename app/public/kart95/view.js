import {crushPose,lightningSize,scatteredCoins,lostCoinPose,rescuePose,behind,classicOrder,booHidden,stolenIcon,explosion,colors,pickups,wrap,orbit,turboColors,guestStart,guestRow,kirby,catalogStart,catalogRow,catalogCell} from './track.js'
import {startSignal,finishFlag,finishTiles,duelTiles,victoryPose} from './guide.js'
import {cameraPose,scanline,floorPoint} from './camera.js'
import {icon} from './icons.js'
import {recoveryAnimation,rescueSprites} from './rescue.js'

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
export function loadCatalogArt(url){
  catalog=url?artImage(url):null
  return catalog
}
export function hasDriverArt(id,skin){
  return (id>=8||!!skin)&&catalog?.naturalWidth&&catalogRow(id,skin)!==undefined||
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
  if(track.ground)for(const url of [track.ground,track.background,track.hudArt,track.crushArt,track.stolenArt,track.drivers,track.turns,track.sprites,track.lakitu,track.lightArt,track.matchArt,track.rivalArt,track.projectileArt,track.blockArt,track.fishArt,track.lavaArt,track.warningArt,track.finishArt,track.victoryArt,track.wheelArt,track.timeFont,track.duelFont,track.panelArt])if(url)artImage(url)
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
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
}
function floor(road){
  const c=canvas(2048,2048)
  c.imageSmoothingEnabled=false
  if(road.mirror){c.translate(0,2048);c.scale(1,-1)}
  c.drawImage(artImage(road.art.ground),0,0,2048,2048)
  // Pre-filter distant road pixels once. Nearest sampling of the full map
  // would skip whole rows of tiles as the camera moves near the horizon.
  const levels=[new Uint32Array(c.getImageData(0,0,2048,2048).data.buffer)]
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
  atlas.drawImage(source,0,0,128,32)
  // Use matching road tiles for the active half, including each pack's palette.
  const floor=artImage(art.ground)
  const seen=new Set()
  for(const [i,[x,y]] of cells.entries()){
    const style=art.panelStyles[i]
    if(seen.has(style))continue
    atlas.drawImage(floor,(x-1)*8,(y-1)*8,16,16,128+32*style,0,32,32)
    seen.add(style)
  }
  let image=atlas.canvas
  const strips=levels.map((_,level)=>{
    if(level){
      const scaled=canvas(256>>level,32>>level)
      scaled.drawImage(image,0,0,scaled.canvas.width,scaled.canvas.height)
      image=scaled.canvas
    }
    return new Uint32Array(image.getContext('2d').getImageData(0,0,image.width,image.height).data.buffer)
  })
  let last='1'.repeat(cells.length)
  return available=>{
    const current=enabled?available.slice(0,cells.length):''
    if(last===current)return
    for(let i=0;i<cells.length;i++){
      if(current[i]===last[i])continue
      const [x,y]=cells[i],style=art.panelStyles[i]+(current[i]==='1'?4:0)
      for(let level=0;level<levels.length;level++){
        const size=32>>level,stride=2048>>level,src=strips[level]
        const to=((road.mirror?127-y:y-1)*stride+x-1)*(16>>level)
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

// Keep the pack image immutable across races. Patch a private copy only
// after the first change, before the minimap is scaled or mirrored.
const mapFloors=new WeakMap()
function mapFloor(road,img){
  const {art,broken,blockStages,panelState}=road
  let cache=mapFloors.get(road)
  if(!cache){
    if(!broken.length&&!panelState?.includes('0'))return img
    const ctx=canvas(img.naturalWidth,img.naturalHeight)
    ctx.drawImage(img,0,0)
    cache={ctx,stages:[],panels:art.drops.filter(d=>d[2])}
    mapFloors.set(road,cache)
  }
  const {ctx,stages,panels}=cache
  if(broken.length&&art.blockArt){
    const tiles=artImage(art.blockArt)
    if(tiles.naturalWidth)for(let i=0;i<broken.length;i++){
      const index=broken[i],stage=blockStages[i]
      if(stages[i]===stage)continue
      ctx.drawImage(tiles,(stage-1)*8,0,8,8,(index&127)*8,(index>>7)*8,8,8)
      stages[i]=stage
    }
  }
  if(panelState!==cache.panelState&&art.panelArt){
    const used=artImage(art.panelArt)
    if(used.naturalWidth){
      for(const [i,[col,row]] of panels.entries()){
        if(panelState[i]===(cache.panelState?.[i]??'1'))continue
        const x=(col-1)*8,y=(row-1)*8
        if(panelState[i]==='1')ctx.drawImage(img,x,y,16,16,x,y,16,16)
        else ctx.drawImage(used,art.panelStyles[i]*16,0,16,16,x,y,16,16)
      }
      cache.panelState=panelState
    }
  }
  return ctx.canvas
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

export function mapView(c,road,players=[],focus){
  c.canvas.pendingRoad=road
  c.clearRect(0,0,c.canvas.width,c.canvas.height)
  c.save();c.scale(c.canvas.width/350,c.canvas.height/270)
  c.translate(175,135);c.scale(.62,.62)
  const img=artImage(road.art.ground)
  if(img.naturalWidth){
    c.save();c.scale(1,road.mirror?-1:1)
    c.drawImage(mapFloor(road,img),-204.8,-204.8,409.6,409.6)
    c.restore()
  }else if(!players.length){
    img.addEventListener('load',()=>{if(c.canvas.pendingRoad===road)mapView(c,road)},{once:true})
  }
  if(!road.arena){
    const start=road.nodes[0]
    c.save();c.translate(start.x,start.y);c.rotate(start.dir)
    box(c,-2,-10,5,20,'#ff5e39')
    c.restore()
  }
  for(const p of [...players.filter(p=>p!==focus),focus]){
    if(!p||p.dnf||p.balloons===0||p!==focus&&booHidden(p))continue
    const radius=p===focus?13:8
    oval(c,p.x,p.y,radius+4,radius+4,p===focus?'#fff':'#151835')
    oval(c,p.x,p.y,radius,radius,colors[p.n-1])
    if(p===focus){
      c.save();c.translate(p.x,p.y);c.rotate(p.dir)
      c.beginPath();c.moveTo(10,0);c.lineTo(-6,-7);c.lineTo(-6,7);c.fillStyle='#10142a';c.fill();c.restore()
    }
  }
  c.restore()
}

// The block stages are 8x8 Mode 7 tiles in the pack's own palette.
// Update every mip level, even when a client joins after the last stage.
function blockPainter(road,levels,edgeX,edgeY){
  const art=road.art.blockArt&&artImage(road.art.blockArt)
  const painted=[]
  const strips=levels.map((_,level)=>{
    if(!art)return
    const size=16>>level,atlas=canvas(size*4,size)
    atlas.imageSmoothingEnabled=level>1
    if(road.mirror){atlas.translate(0,size);atlas.scale(1,-1)}
    atlas.drawImage(art,0,0,size*4,size)
    return new Uint32Array(atlas.getImageData(0,0,size*4,size).data.buffer)
  })
  return ()=>{
    for(const [i,index] of road.broken.entries()){
      const stage=road.blockStages[i]
      if(painted[i]===stage)continue
      painted[i]=stage
      const x=index&127,y=road.mirror?127-(index>>7):index>>7
      for(const [level,tex] of levels.entries()){
        const size=16>>level,stride=2048>>level,src=strips[level]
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

export function view(el,road,enabled){
  const c=el.getContext('2d',{alpha:false})
  const edge=road.art.edgeTile||0
  const edgeX=(edge%128)*16,edgeY=(road.mirror?127-(edge>>7):edge>>7)*16
  const pending=road.art?[road.art.ground,road.art.background].map(artImage):[]
  const drivers=road.art?.drivers?artImage(road.art.drivers):null
  const turns=road.art?.turns?artImage(road.art.turns):null
  const starStrip=starStrips(road.art?.starArt&&artImage(road.art.starArt))
  if(road.art.panelArt&&road.art.drops.length)pending.push(artImage(road.art.panelArt))
  if(road.art.blockArt)pending.push(artImage(road.art.blockArt))
  let ground,sky,paintPanels,paintBlocks
  const lights=road.art.lightArt&&artImage(road.art.lightArt)
  const lakitu=road.art.lakitu&&artImage(road.art.lakitu)
  const objects=road.arena||road.art.start?[]:[{...road.at(0),type:'gate'}],drops=pickups(road,enabled)
  const sheet=road.art?.sprites?artImage(road.art.sprites):null
  const coinArt=road.art?.coinArt?artImage(road.art.coinArt):null
  const finishArt=road.art.finishArt&&artImage(road.art.finishArt)
  const wheelArt=road.art.wheelArt&&artImage(road.art.wheelArt)
  const crushArt=road.art.crushArt&&artImage(road.art.crushArt)
  const victoryArt=road.art.victoryArt&&artImage(road.art.victoryArt)
  const duelFont=road.art.duelFont&&artImage(road.art.duelFont)
  const timeFont=road.art.timeFont&&artImage(road.art.timeFont)
  const warningArt=road.art?.warningArt?artImage(road.art.warningArt):null
  const lavaArt=road.art?.lavaArt?artImage(road.art.lavaArt):null
  const rivalArt=road.art?.rivalArt?artImage(road.art.rivalArt):null
  const projectileArt=road.art?.projectileArt?artImage(road.art.projectileArt):null
  const matchArt=road.art?.matchArt?artImage(road.art.matchArt):null
  const fishArt=road.art?.fishArt?artImage(road.art.fishArt):null
  let plane,pixels,rows
  return function draw(state,focus,zoom,time,ghost){
    const h=270,w=Math.min(720,Math.max(164,Math.round(h*el.clientWidth/Math.max(1,el.clientHeight))))
    // HDMA starts on line 24 of the upper 112-line viewport.
    const ref=h/112,near=Math.max(0,1-2*zoom),far=Math.max(0,2*zoom-1)
    const horizon=Math.round(24*ref+near*(86-24*ref)+far*(6*ref-2))
    const vanish=(22.6*ref)*(1-near)+86*near-10*far
    if(el.width!==w||el.height!==h||!plane||plane.height!==h-horizon){
      el.width=w;el.height=h;c.imageSmoothingEnabled=false
      rows=new Float64Array(4*(h-horizon))
      plane=c.createImageData(w,h-horizon);pixels=new Uint32Array(plane.data.buffer)
    }
    if(!ground){
      if(pending.some(img=>!img.naturalWidth)){
        box(c,0,0,w,h,'#10142d');c.fillStyle='#fff';c.textAlign='center';c.font='bold 14px Arial'
        c.fillText(pending.some(i=>i.complete&&!i.naturalWidth)?'Paket konnte nicht geladen werden':'Lade Strecke …',w/2,h/2)
        return
      }
      ground=floor(road);sky=skyline(road)
      paintPanels=panelPainter(road,ground,enabled)
      paintBlocks=blockPainter(road,ground,edgeX,edgeY)
    }
    paintPanels?.(state.available)
    paintBlocks()
    const oldF=Math.min(330,Math.max(185,w*.63))
    const f=272*ref*(1-near)+oldF*near
    // Fit the 256-pixel field at 16:9. Extra width reveals more road.
    const fx=272*(480/256)*(1-near)+oldF*near
    const back=62*.4*(1-near)+8.7*near+far*13
    const foot=100*ref*(1-near)+h*.795*near-far*18
    const height=(foot-vanish)*back/f
    const pose=cameraPose(focus,road.mirror)
    const yaw=pose.yaw
    const cos=Math.cos(yaw),sin=Math.sin(yaw),x=pose.x-back*cos,y=pose.y-back*sin
    const skyWidth=1920
    const offset=-wrap((yaw+Math.PI/2)*skyWidth/(Math.PI*2)+131*skyWidth/1024-w/2,skyWidth)
    for(let j=offset;j<w;j+=skyWidth)c.drawImage(sky,0,60,1024,48,Math.floor(j),0,skyWidth,horizon)
    // Interpolate between console scanlines for the larger canvas. Blend
    // continuously to the two custom zoom limits, preserving the near cap.
    const native=1-near-far,flip=pose.flip
    const line=[],next=[]
    for(let i=0,k=0;i<plane.height;i++){
      const depth=f*height/(i+1+horizon-vanish)
      const row=Math.max(24,(i+horizon+.5)/ref-.5),j=Math.floor(row),t=row-j
      scanline(pose,j,line)
      scanline(pose,j+1,next)
      const sx=(line[0]+t*(next[0]-line[0]))*2
      const sy=(line[1]+t*(next[1]-line[1]))*2
      const dx=(line[2]+t*(next[2]-line[2]))*2*256/480*flip*native-sin*depth/fx*5*(1-native)
      const dy=(line[3]+t*(next[3]-line[3]))*2*256/480*native+cos*depth/fx*5*(1-native)
      const centerX=sx*native+(1024+(x+depth*cos)*5)*(1-native)
      const centerY=(flip<0?2048-sy:sy)*native+(1024+(y+depth*sin)*5)*(1-native)
      rows[4*i]=centerX;rows[4*i+1]=centerY;rows[4*i+2]=dx;rows[4*i+3]=dy
      let tx=centerX-dx*w*.5,ty=centerY-dy*w*.5
      const footprint=5*depth/Math.max(1,i+1+horizon-vanish)
      const level=footprint>15?3:footprint>6?2:0
      const tex=ground[level]
      // Only the panorama loops. Beyond the map use the course's outer terrain.
      for(let j=0;j<w;j++,tx+=dx,ty+=dy){
        pixels[k++]=tx>=0&&tx<2048&&ty>=0&&ty<2048?tex[((ty>>level)<<(11-level))+(tx>>level)]:
          tex[(((edgeY+(ty&15))>>level)<<(11-level))+((edgeX+(tx&15))>>level)]
      }
    }
    c.putImageData(plane,0,horizon)
    if(focus.gpOut&&focus.gpAge>=2){
      box(c,0,0,w,h,'rgba(0,0,0,'+Math.min(.78,(focus.gpAge-2)/80)+')')
    }
    const list=[]
    function project(o,kind){
      const centre=o===focus
      const stopped=centre&&o.finishAge>=185
      const fixed=centre&&o.gpFixed&&!o.gpOut
      const duel=!centre&&kind==='kart'&&o.duelAge!=null&&o.camera&&focus.camera
      const px=duel?o.camera[0]:o.viewX??o.x,py=duel?o.camera[1]:o.viewY??o.y
      const vx=px-x,vy=py-y,z=centre?back:vx*cos+vy*sin
      if(z<1.6||z>145)return
      // Karts behind the camera target must not cover the player's steering pose.
      if(!duel&&(kind==='kart'||kind==='ghost')&&z<back-2.2)return
      if(stopped||duel||fixed){
        // The OBJ list lags by one field. Use the same projected
        // quarter-pixel coordinates for both karts as the view rotates.
        const q=n=>Math.floor(n*10+.001)
        const dx=q(stopped?o.finishX:px)-q(pose.x)
        const dy=q((stopped?o.finishY:py)*flip)-q(pose.y*flip)
        const d=focus.camera[2]*Math.PI/32768
        const reach=dx*Math.sin(d)-dy*Math.cos(d)
        const k=256/(256+Math.sin(0x3400*Math.PI/32768)*reach)
        const sx=flip*(dx*Math.cos(d)+dy*Math.sin(d))*k
        const sy=-reach*Math.cos(0x3400*Math.PI/32768)*k
        if(stopped){
          if(k>0&&sy<42)list.push({o,kind,z:back,u:w/2+sx*ref,v:foot+sy*ref,scale:f/back})
          return
        }
        if(k<=0||sy>42)return
        const u=w/2+sx*480/256*native+(-vx*sin+vy*cos)*fx/z*(1-native)
        const v=foot+sy*ref*native+(vanish+height*f/z-foot)*(1-native)
        const scale=f*(Math.min(1,k)/back*native+(1-native)/z)
        list.push({o,kind,z,u,v,scale})
        return
      }
      const floor=centre?null:floorPoint(rows,px,py)
      const scale=f/z,u=centre?w/2:w/2+(floor?.[0]??(-vx*sin+vy*cos)*fx/z)
      const pad=(o.type==='gate'?12:3)*scale
      if(u<-pad||u>w+pad)return
      list.push({o,kind,z,u,v:floor?horizon+floor[1]:vanish+height*scale,scale})
    }
    for(const o of objects)project(o,'sign')
    const obstacles=state.swimmers?.[focus.sector]||road.pipes?.[focus.pipeSector]||road.groupObjects?.(focus.objectGroup)||road.obstacles||[]
    if(sheet?.naturalWidth)for(const [i,o] of obstacles.entries()){
      const mole=state.moles?.[i]
      if(mole&&mole.state<2)continue
      const moving=mole||state.castle?.[i]
      project(moving?{...o,lift:moving.z*.4/256}:o,'obstacle')
    }
    for(let i=0;i<state.available.length;i++)if(state.available[i]==='1'&&(!drops[i].box||!paintPanels))project(drops[i],'drop')
    for(const o of state.objects)project(o,'hazard')
    // In Match Race both karts are still on the track while the camera
    // turns. A recorded time ends scoring, not the other kart's motion.
    for(const p of state.players)if(!p.dnf&&(p===focus||p.finish==null||p.duelAge!=null||p.gpAge!=null&&p.gpAge<240||p.cpuStart&&focus.gpAge!=null)){
      if(p!==focus&&booHidden(p))continue
      if(p.finishAge==null||p.finishAge<197)project(p,'kart')
      if(p.duelAge!=null||p.gpAge!=null)continue
      if(p.trailing)project({...behind(p),kind:p.item},'hazard')
      if(p.item>=4&&p.item<=7)for(let i=0;i<p.ammo;i++)project({...orbit(p,p.orbitTick??state.tick,i),kind:p.item,orbit:true},'hazard')
    }
    if(ghost)project(ghost,'ghost')
    if(focus.duelAge!=null&&focus.rank===2){
      c.save()
      c.globalAlpha=Math.min(15,Math.floor(focus.duelAge/4))/20
      c.fillStyle='#000'
      c.fillRect(0,0,w,h)
      c.restore()
    }
    list.sort((a,b)=>b.z-a.z)
    for(const {o,kind,z,u,v,scale} of list){
      c.save();c.translate(Math.round(u),Math.round(v));c.scale(scale,scale)
      c.globalAlpha=Math.min(1,(145-z)/38)
      if(kind==='sign')sign(c,o.type,state.tick)
      else if(kind==='obstacle'&&fishArt?.naturalWidth){
        // Same discrete sizes as the ROM, capped for passes near the camera.
        const depth=256*back/z
        const level=depth>=224?0:depth>=160?1:depth>=128?2:depth>=112?3:depth>=96?4:
          depth>=80?5:depth>=64?6:depth>=48?7:8
        const size=Math.round(16*ref*(1+near*.3-far*.34))
        c.resetTransform()
        c.drawImage(fishArt,16*level,state.tick&16?16:0,16,16,
          Math.round(u-size/2),Math.round(v-(o.lift||0)*scale-size),size,size)
      }else if(kind==='obstacle'){
        const type=road.art.objectType
        const lift=o.lift??([2,6].includes(type)?Math.max(0,Math.sin(state.tick/31+o.y))*2.1:0)
        oval(c,0,0,1.8,.46,'#10082888')
        c.drawImage(sheet,144,0,16,16,-1.85,-3.7-lift,3.7,3.7)
      }
      else if(kind==='drop'){
        oval(c,0,0,.68,.16,'#17132a88');c.translate(0,-1.14+.15*Math.sin(time/180+o.x))
        if(o.box){
          c.rotate(Math.sin(time/320)*.2)
          box(c,-.81,-.81,1.62,1.62,'#fff');box(c,-.73,-.73,1.46,1.46,'#24ede5')
          box(c,-.6,-.6,1.2,1.2,'#5331c4')
          c.scale(.05,.05);c.font='bold 26px monospace';c.textAlign='center';c.fillStyle='#fff';c.fillText('?',0,9)
        }else if(sheet?.naturalWidth){
          c.drawImage(worldItems(sheet),112,0,16,16,-.8,-.8,1.6,1.6)
        }else{
          c.scale(.35+.65*Math.abs(Math.sin(time/260)),1)
          oval(c,0,0,.51,.7,'#ae490e');oval(c,0,-.06,.47,.65,'#ffda27');oval(c,0,-.06,.32,.49,'#ff9723')
          box(c,-.12,-.4,.22,.69,'#fff79a')
        }
      }else if(kind==='hazard'){
        const art=o.rival?rivalArt:o.projectile?projectileArt:o.placed?matchArt:null
        if(art?.naturalWidth){
          const depth=256*back/z
          const level=depth>=224?0:depth>=160?1:depth>=144?2:depth>=128?3:
            depth>=96?4:depth>=80?5:depth>=64?6:7
          const size=Math.round(16*ref*(1+near*.3-far*.34))
          const lift=o.viewLift||0,flying=o.flight!=null&&lift>0
          const spin=o.back?4:Math.max(0,o.age-2)%12
          const row=o.rival?({2:0,3:1,16:2,9:3,4:4})[o.kind]:o.kind===2?0:o.placed?1:(o.kind===17?3:1)+(spin>=4?1:0)
          const reflect=o.rival?o.kind===3&&!!(state.tick&16):o.placed?o.kind===3&&((state.tick-1)&16):o.kind!==2&&spin>=8
          c.resetTransform()
          c.translate(Math.round(u),Math.round(v-lift*.4*scale/256))
          c.scale(reflect?-1:1,flying?-1:1)
          c.drawImage(art,16*level,row*16,16,16,-Math.floor(size/2),flying?0:-size,size,size)
        }else if(o.kind===explosion){
          const r=o.radius*(1-o.life/25)
          c.globalAlpha*=o.life/25;oval(c,0,-1,r,r*.75,'#ff7227');oval(c,0,-1,r*.7,r*.55,'#ffec68')
        }else{
          const up=o.projectile||o.rival?(o.viewLift||0)*.4/256:o.flight!=null?o.flight*.4/256:(o.kind===2||o.kind===4)&&!o.back&&o.age<31?Math.sin(o.age/31*Math.PI)*4:o.kind===12?3.4:o.kind===9?Math.abs(Math.sin(o.age/6)):o.kind===10&&o.age<35?Math.sin(o.age/35*Math.PI)*3:0
          c.translate(0,-up-.75)
          if(o.kind===14)c.rotate(time/65)
          itemSprite(c,road,o.kind,-1,-1,2)
        }
      }else{
        const p=o
        if(kind==='ghost'||!p.online)c.globalAlpha=.4
        else if(p.ghost)c.globalAlpha*=.5
        if(p!==focus&&z<back&&p.duelAge==null)c.globalAlpha*=Math.max(0,1-(back-z)/2.2)
        const rescue=p.fall&&(p.fall.duration?recoveryAnimation(p.fall,p.rescue):rescuePose(p.rescue))
        const hoist=p.fall?.duration
        if(hoist||p.crush?.hoist||p.lakituExit||p.water>0){
          // The PPU shows the buffered OBJ list one frame after simulation.
          const {top,splash,partial,shift,drop,hidden}=rescueSprites(p,1)
          const px=scale*.0912
          c.save()
          c.resetTransform()
          if(lakitu?.naturalWidth&&top!=null&&top> -32){
            const left=Math.round(u-31*px),y=Math.round(v+(top-100)*px),size=Math.round(px*32)
            // The rod tile already contains the upper part of the line.
            // Extend that same pixel column through row 31 of the OBJ.
            c.drawImage(lakitu,0,0,32,32,left,y,size,size)
            const tip=left+Math.round(30*size/32)
            const start=y+Math.round(4*size/32)
            const width=Math.max(1,left+Math.round(31*size/32)-tip)
            c.drawImage(lakitu,30,4,1,1,tip,start,width,y+size-start)
          }
          if(splash>=0&&lavaArt?.naturalWidth){
            c.drawImage(lavaArt,32*splash,0,32,40,Math.round(u-16*px),Math.round(v-31*px),Math.round(px*32),Math.round(px*40))
          }
          c.restore()
          if(hidden){c.restore();continue}
          if(hoist||p.exitLift!=null){
            if(partial||drop){
              // Hide the sinking half of the kart behind the surface.
              c.beginPath();c.rect(-3,-8,6,8);c.clip()
              c.translate(0,(partial?16:-shift)*.0912)
            }else{
              if(shift<100)oval(c,0,0,1.51,.35,'#0c092a99')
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
            c.resetTransform()
            c.drawImage(lakitu,Math.floor(p.rescue/12)%2*32,0,32,32,Math.round(u+dx*scale-size/2),Math.round(v+dy*scale)-size,size,size)
            c.restore()
          }
          if(sink>=1){c.restore();continue}
          if(rescue.carry>.85)oval(c,0,0,1.35,.27,'#0c092a99')
          c.translate(0,sink*5.6-raise)
          c.scale(1-sink*.7,1-sink*.7)
        }else if(p.water){
          const depth=Math.min(1,Math.max(0,p.water/22))
          const pulse=Math.floor(state.tick/4)%4
          oval(c,0,0,1.12,.22,'#142d6388')
          for(const side of [-1,1]){
            for(let i=0;i<4;i++){
              const phase=(pulse+i)%4
              box(c,side*(.8+phase*.21)-.2,.12*i-.4-(1-depth)*phase*.37,.4,.12,phase&1?'#affbff':'#fff')
            }
          }
          c.beginPath();c.rect(-5,-10,10,10);c.clip()
          c.translate(0,depth*2.7)
        }else if(!hoist&&p.exitLift==null)oval(c,0,0,1.51,.35,'#0c092a99')
        if(p.horn){
          const r=(25-p.horn)*.46
          c.strokeStyle='#ffeb69';c.lineWidth=.25;c.beginPath();c.ellipse(0,0,r,r*.36,0,0,Math.PI*2);c.stroke()
        }
        const flat=crushPose(p)
        if(!flat&&(p.lightning||p.lightningView)){
          const size=lightningSize(p.lightningView||0)
          c.scale(size,size)
        }else if(!flat&&p.mini)c.scale(.58,.58)
        const guest=hasDriverArt(p.driver,p.skin)
        const star=!guest&&p.driver<8?starStrip(p.driver,p.starView):null
        if(p.star&&(guest||!road.art.starArt)){
          const color=['#ffdc22','#ff6890','#74ffdd','#faffff'][Math.floor(time/75)%4]
          oval(c,0,0,1.6,.38,color)
          for(let i=0;i<6;i++)box(c,1.6*Math.cos(time/160+i),-((time/280+i*.53)%3),.2,.2,color)
        }
        const feather=p===focus&&p.featherView
        const lift=feather?Math.min(feather[0]*.0912,Math.max(0,v/scale-2.85)):
          p.crush&&p.rescueZ?p.rescueZ*.4:p.rampZ?p.rampZ*.4/256:p.water||p.waterExit?p.waterZ*.4/256:p.hopping||p.feather||p.skipV!=null?p.hopZ*.4/256:
          (p.launch?1.9:.86)*Math.sin(Math.PI*(p.air||0)/(p.launch?35:19))
        c.translate(0,-lift-(p.rescue&&!rescue?2*Math.sin(p.rescue/65*Math.PI):0))
        c.scale(.066,.066)
        if(p.turbo||p.drift&&!p.air){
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
        if(p.shield&&p.shield!==p.rescueShield&&Math.floor(time/80)%2)c.globalAlpha*=.68
        if(p.rocket){c.rotate(-.78);c.drawImage(icon(13),-34,-39,65,65)}
        else{
          // Quantise only the final sprite rectangle. A fractional rotation or
          // moving the origin by half a pixel resamples the whole sprite.
          const t=c.getTransform(),size=Math.max(2,Math.round(t.a*22)*2)
          const left=Math.round(t.e)-size/2,top=Math.round(t.f+t.a)-size
          c.resetTransform()
          const facing=p===focus&&p.lightningTurn!=null?p.lightningTurn*Math.PI/32768:
            feather?feather[1]*2*Math.PI/65536:
            p===focus&&p.shellView!=null?p.shellTurn:p.dir-yaw+(p.spin&&!p.banana&&!p.fishSpin&&!p.shellSpin&&!p.skidSpin?p.spin*.33:(p.bananaPose??p.faceOffset??0)*2*Math.PI/65536)
          const frame=p.finishAge>=70||p.gpAge>=66&&p.rank===1?10:wrap(Math.round(facing*10/Math.PI),20)
          const celebrate=victoryPose(p)&&victoryArt?.naturalWidth&&p.driver<8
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
              c.resetTransform()
            }
          }else if(guest)drawGuest(c,p.driver,p.skin,frame,left,top,size)
          else if(celebrate)
            c.drawImage(victoryArt,0,p.driver*32,32,32,left,top,size,size)
          else if(star)c.drawImage(star,frame*32,p.starView*32,32,32,left,top,size,size)
          else if(turns?.naturalWidth&&p.driver<8)c.drawImage(turns,frame*32,p.driver*32,32,32,left,top,size,size)
          else if(drivers?.naturalWidth&&p.driver<8)c.drawImage(drivers,wrap(Math.round(facing*4/Math.PI),8)*64,p.driver*64,64,64,left,top,size,size)
          if(!flat&&!guest&&!star&&p.wheelDark&&wheelArt?.naturalWidth&&p.driver<8)
            c.drawImage(wheelArt,celebrate?640:frame*32,p.driver*32,32,32,left,top,size,size)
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

        if(p!==focus&&z<46&&kind!=='ghost'){
          c.restore();c.save()
          c.font='bold 9px Arial';c.textAlign='center'
          const y=Math.round(v-2.5*scale)-12,l=c.measureText(p.name).width
          box(c,u-l/2-3,y,l+6,11,'#11172ada');c.fillStyle='#fff';c.fillText(p.name,u,y+9)
        }
      }
      c.restore()
    }
    const coin=lostCoinPose(focus)
    if(coin&&coinArt?.naturalWidth){
      const [x,y,tile]=coin,size=Math.round(16*ref)
      c.drawImage(coinArt,tile*16,0,16,16,Math.round(w/2+(x-128)*ref),Math.round(y*ref),size,size)
    }
    if(coinArt?.naturalWidth)for(const [x,y,,,wait,tile] of scatteredCoins(focus)){
      if(wait)continue
      const size=Math.round(16*ref)
      c.drawImage(coinArt,tile*16,0,16,16,Math.round(w/2+((x>>8)-128)*ref),Math.round((y>>8)*ref),size,size)
    }
    const intro=lights&&startSignal(state.signalTick??state.tick)
    if(intro&&lights.naturalWidth&&lakitu?.naturalWidth){
      const {top,stage}=intro
      const x=Math.round(36*w/256),y=Math.round(top*ref),size=Math.round(32*ref)
      c.drawImage(lakitu,stage===3?32:0,0,32,32,x,y,size,size)
      for(let i=0;i<3;i++){
        const tile=(i===2?0:2)+(stage>i?1:0)
        const y0=Math.round((16+8*i)*ref),y1=Math.round((24+8*i)*ref)
        c.drawImage(lights,tile*8,0,8,8,x+Math.round(27*ref),y+y0,Math.round(8*ref),y1-y0)
      }
    }
    if(focus.duelAge!=null&&duelFont?.naturalWidth){
      const step=Math.max(1,Math.min(ref,w/110))
      duelTiles(focus,(x,y,tile)=>{
        const left=Math.round(w/2+(x-128)*step),top=Math.round(y*ref)
        c.drawImage(duelFont,tile*8,0,8,8,left,top,Math.round(w/2+(x-120)*step)-left,Math.round((y+8)*ref)-top)
      })
    }
    if(focus.finishAge!=null||focus.rank===1&&focus.duelAge!=null||focus.gpAge!=null){
      const flag=finishFlag((focus.finishAge??focus.duelAge??focus.gpAge)-1)
      if(flag&&finishArt?.naturalWidth){
        const x=(flag.x>>8)-16,y=(flag.y>>8)-32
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
        oval(c,x*w,y,41,38,'#0d0920')
        for(let i=0;i<14;i++)oval(c,x*w+Math.sin(i*17)*48,y+Math.cos(i*13)*41,7+i%8,8+i%6,'#0d0920')
      }
      c.restore()
    }
  }
}
