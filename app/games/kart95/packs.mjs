import {readdirSync,readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {crc32,inflateSync} from 'node:zlib'
import {packNames,setExpansions,catalogRows,catalogCell} from '../../public/kart95/track.js'

function check(valid,why){
  if(!valid)throw new Error(why)
}
function label(value){
  check(typeof value==='string'&&value.trim()&&value.length<=36&&!/[\x00-\x1f]/.test(value),'Ungültiger Name')
  return value.trim()
}
function id(value){
  check(typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,31}$/.test(value),'Ungültige Kennung')
  return value
}
function list(value,min,max){
  check(Array.isArray(value)&&value.length>=min&&value.length<=max,'Ungültige Anzahl')
  return value
}
function ranges(value=[]){
  return list(value,0,64).map(pair=>{
    const [a,b]=list(pair,2,2)
    check(Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&a<b&&b<=1,'Ungültiger Streckenabschnitt')
    return [a,b]
  })
}
function navigationData(nav){
  if(nav==null)return null
  const anchors=list(nav.anchors,1,127).map(entry=>{
    const [x,y,dir]=list(entry,3,3)
    check([x,y].every(n=>Number.isInteger(n)&&n>=0&&n<1024&&n%8===0),'Ungültiges Bergungsziel')
    check(Number.isInteger(dir)&&dir>=-32768&&dir<32768,'Ungültige Bergungsrichtung')
    return [x,y,dir]
  })
  check(typeof nav.zones==='string'&&nav.zones.length===5464,'Ungültiges Zonenraster')
  const cells=Buffer.from(nav.zones,'base64')
  check(cells.length===4096&&cells.every(n=>(n&127)===127||(n&127)<anchors.length),'Ungültige Streckenzone')
  if(nav.angles!=null)check(typeof nav.angles==='string'&&nav.angles.length===5464&&
    Buffer.from(nav.angles,'base64').length===4097,'Ungültiges Richtungsraster')
  const pace=nav.pace
  if(pace!=null)check(Array.isArray(pace)&&pace.length===anchors.length&&
    pace.every(n=>Number.isInteger(n)&&n>=0&&n<=3),'Ungültige KI-Tempostufe')
  const flyover=nav.flyover
  if(flyover!=null)check(Array.isArray(flyover)&&flyover.length<=anchors.length&&
    flyover.every(n=>Number.isInteger(n)&&n>=0&&n<anchors.length),'Ungültige Überflugzone')
  return {anchors,zones:cells.toString('base64'),angles:nav.angles,pace,flyover}
}
function fishData(t,obstacles){
  if(!t.fish)return null
  const {seed,sector,cuts,initial}=t.fish
  check(t.objectType===5&&obstacles.length>=4&&Number.isInteger(seed)&&seed>=0&&seed<=65535,'Ungültiger Fischstart')
  list(cuts,1,4).forEach((v,i)=>check(Number.isInteger(v)&&v>0&&v<128&&(!i||v>=cuts[i-1]),'Ungültige Fischzone'))
  check(Number.isInteger(sector)&&sector>=0&&sector<=cuts.length,'Ungültiger Startsektor')
  list(initial,4,4).forEach(a=>check(list(a,6,6).every((v,i)=>Number.isInteger(v)&&Math.abs(v)<[300000,300000,4096,128,128,320][i]),'Ungültiger Fischzustand'))
  return {seed,sector,cuts,initial}
}
function validateMap(terrain,resolution=1){
  check(typeof terrain==='string'&&terrain.length<44000*resolution**2,'Ungültige Bodenkarte')
  const runs=Buffer.from(terrain,'base64')
  let count=0
  for(let i=0;i<runs.length;i+=2){
    check(runs[i]>0&&runs[i+1]!==undefined,'Unvollständige Bodenkarte')
    count+=runs[i]
  }
  check(count===16384*resolution**2,'Falsche Größe der Bodenkarte')
  return terrain
}
function terrainData(t,arena,resolution,gba){
  check((t.trialTerrain==null)===(t.trialGround==null),'Zeitfahrkarte unvollständig')
  const trialTerrain=t.trialTerrain==null?null:validateMap(t.trialTerrain)
  const point=([x,y])=>{
    check([x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=128),'Ungültige Platzierung')
    return [x,y]
  }
  const drops=list(t.drops,0,320).map(p=>[...point(p),Number(p[2]===1)])
  const count=drops.filter(d=>d[2]).length
  const panelStyles=t.panelArt?list(t.panelStyles,count,count):null
  if(panelStyles){
    check(panelStyles.every(n=>Number.isInteger(n)&&n>=0&&n<=3),'Ungültige Variante des Itemfelds')
    check(drops.every(([x,y,box],i)=>box?(i<count&&[x,y].every(n=>Number.isInteger(n*resolution)&&n>0&&n<128)):
      gba||[x,y].every(n=>n%1===.5)),'Ungültiges Feldraster')
  }
  const obstacles=list(t.obstacles,0,32).map(point)
  const pipeCuts=t.pipeCuts
  if(pipeCuts!=null){
    check(t.objectType===0&&!arena&&list(pipeCuts,1,4).length*4===obstacles.length,'Ungültige Röhrengruppen')
    pipeCuts.forEach((v,i)=>check(Number.isInteger(v)&&v>0&&v<128&&(!i||v>pipeCuts[i-1]),'Ungültige Röhrenzone'))
  }
  const blockPhase=t.blockPhase??0
  check(Number.isInteger(blockPhase)&&blockPhase>=0&&blockPhase<8,'Ungültiger Blocktakt')
  const blockTypes=t.blockTypes==null?null:list(t.blockTypes,4,4)
  check(!!t.blockArt===!!blockTypes&&(!blockTypes||blockTypes.every(v=>[32,72,78,82].includes(v))),'Ungültige Bruchfolge')
  const matchClock=t.matchClock??0
  check(Number.isInteger(matchClock)&&matchClock>=0&&matchClock<=65535,'Ungültiger Starttakt')
  const matchStart=list(t.matchStart??[],0,4)
  matchStart.forEach((entry,i)=>{
    const [slot,kind,x,y,vx,vy]=list(entry,6,6)
    check(entry.every(Number.isInteger)&&slot>=0&&slot<4&&(!i||slot>matchStart[i-1][0])&&
      x>=0&&y>=0&&x<262144&&y<262144&&
      (kind===2&&!vx&&!vy||kind===3&&(!vx||!vy)&&[448,512].includes(Math.abs(vx+vy))),
      'Ungültiges Startobjekt im Zweierduell')
  })
  const start=t.start==null?null:list(t.start,3,3)
  const finish=t.finish==null?null:list(t.finish,3,3)
  if(finish)check(finish.every(v=>Number.isInteger(v)&&v>=0&&v<=1024),'Ungültige Ziellinie')
  if(start)check(start.every(v=>Number.isInteger(v)&&v>=0&&v<1024),'Ungültige Startaufstellung')
  check(Number.isInteger(t.objectType)&&t.objectType>=0&&t.objectType<=6,'Unbekanntes Hindernis')
  const edgeTile=t.edgeTile??0
  check(Number.isInteger(edgeTile)&&edgeTile>=0&&edgeTile<16384,'Ungültiges Randfeld')
  if(t.theme!=null)check(Number.isInteger(t.theme)&&t.theme>=0&&t.theme<8,'Ungültiger Streckentyp')
  const theme=t.theme??(t.music==='theme6'?6:null)
  const animationCells={3:5,128:4,130:2,132:7,134:2,135:3,138:5,141:2,142:2,143:72,146:2,151:5,156:6,160:2,161:4,162:5}
  const props=gba&&t.propArt?list(t.props,0,32).map(record=>{
    const [x,y,frame,type,variant=0]=list(record,4,5)
    check(Number.isInteger(frame)&&frame>=0&&frame+(record.length===4?1:animationCells[type]??1)<=8*(t.propRows??1)&&Number.isInteger(variant)&&variant>=0&&variant<=65535&&Number.isInteger(type)&&type>=0&&type<256,'Ungültiges GBA-Objekt')
    return [...point([x,y]),frame,type,variant,record.length===5]
  }):undefined
  const grid=gba?list(t.grid,arena?12:8,arena?12:8).map(point):undefined
  return {arena,theme,grid,props,panelStyles,resolution,terrain:validateMap(t.terrain,resolution),trialTerrain,drops,obstacles,pipeCuts,blockPhase,blockTypes,matchClock,matchStart,objectType:t.objectType,start,finish,fish:fishData(t,obstacles),edgeTile,navigation:navigationData(t.navigation)}
}
// Only accept bounded, non-interlaced, 8-bit RGB(A) PNG images, never paths or scripts.
function png(source,w,h){
  check(typeof source==='string'&&source.length<8*1024*1024,'Bild fehlt oder ist zu groß')
  const data=Buffer.from(source,'base64')
  check(data.subarray(0,8).toString('hex')==='89504e470d0a1a0a','PNG erwartet')
  const blocks=[]
  let stride,done=false
  for(let i=8;i<data.length;){
    const len=data.readUInt32BE(i),end=i+8+len,type=data.toString('ascii',i+4,i+8)
    check(!done&&end+4<=data.length&&crc32(data.subarray(i+4,end))===data.readUInt32BE(end),'Defektes PNG')
    if(i===8){
      check(type==='IHDR'&&len===13&&data.readUInt32BE(16)===w&&data.readUInt32BE(20)===h&&data[24]===8&&
        [2,6].includes(data[25])&&data[26]+data[27]+data[28]===0,'Falsches PNG-Format oder Bildmaß')
      stride=w*(data[25]===2?3:4)+1
    }else if(type==='IDAT')blocks.push(data.subarray(i+8,end))
    else if(type==='IEND'&&!len)done=true
    else check(!['IHDR','acTL'].includes(type),'Ungültiger PNG-Block')
    i=end+4
  }
  check(done&&blocks.length,'Unvollständiges Bild')
  const raw=inflateSync(Buffer.concat(blocks),{maxOutputLength:stride*h})
  check(raw.length===stride*h,'Unvollständige Bilddaten')
  for(let row=0;row<h;row++)check(raw[row*stride]<=4,'Unbekannter PNG-Filter')
  return data
}
export function parsePack(source){
  const input=JSON.parse(source),images=new Map(),seen=new Set(),cache=new Map()
  check(input.format===1&&packNames.has(input.id),'Unbekanntes Streckenpaket')
  const pack={id:id(input.id),name:packNames.get(input.id),version:id(input.version)}
  if(input.audio){
    pack.audio={}
    const entries=list(Object.entries(input.audio),1,input.id==='super-circuit'?169:input.id==='deluxe'?90:80)
    for(const [name,clip] of entries){
      id(name)
      check(typeof clip.data==='string'&&clip.data.length<5000000,'Ungültige Audiodatei')
      const data=Buffer.from(clip.data,'base64')
      check(data.toString('ascii',0,4)==='OggS'&&data.toString('ascii',29,35)==='vorbis','Ogg Vorbis erwartet')
      const hash=createHash('sha256').update(data).digest('hex')
      const url='/kart95/packs/'+hash+'.ogg'
      images.set(url,{type:'audio/ogg',data,etag:'"'+hash+'"'})
      const {loopStart,loopEnd}=clip
      if(loopEnd!=null)check(Number.isFinite(loopStart)&&Number.isFinite(loopEnd)&&loopStart>=0&&loopEnd>loopStart&&loopEnd<=180,'Ungültige Audioschleife')
      pack.audio[name]={url,loopStart,loopEnd}
    }
  }
  function image(key,w,h){
    const ref=id(key)
    const token=[ref,w,h].join(':')
    if(cache.has(token))return cache.get(token)
    const data=png(input.images[ref],w,h)
    const hash=createHash('sha256').update(data).digest('hex')
    const url='/kart95/packs/'+hash+'.png'
    images.set(url,{type:'image/png',data,etag:'"'+hash+'"'})
    cache.set(token,url)
    return url
  }
  const lakitu=input.lakitu?image(input.lakitu,64,32):null
  const drivers=input.drivers?image(input.drivers,512,512):null
  const gba=input.id==='super-circuit'
  const deluxe=input.id==='deluxe'
  pack.cups=list(input.cups,1,gba?11:deluxe?7:6).map(cup=>({
    name:label(cup.name),arena:cup.arena===true,
    tracks:list(cup.tracks,1,deluxe&&cup.arena?6:5).map(t=>{
      const key=id(t.id),resolution=gba&&t.resolution===2?2:1
      if(gba&&t.propArt)check(Number.isInteger(t.propRows??1)&&(t.propRows??1)>=1&&(t.propRows??1)<=10,'Ungültige GBA-Animation')
      check(!seen.has(key),'Doppelte Strecke')
      seen.add(key)
      const points=list(t.points,6,128).map(pair=>{
        const [x,y]=list(pair,2,2)
        check([x,y].every(n=>Number.isFinite(n)&&Math.abs(n)<=204),'Punkt außerhalb des Spielfelds')
        return [x,y]
      })
      let distance=0
      points.forEach(([x,y],i)=>{
        const [a,b]=points.at(i-1),d=Math.hypot(x-a,y-b)
        check(d>=2,'Stützpunkte zu dicht')
        distance+=d
      })
      check(distance>=150&&distance<=3000,'Ungültige Streckenlänge')
      const sky=list(t.sky,3,3)
      check(sky.every(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)),'Ungültige Farbe')
      check(t.terrain&&t.turns,'Bodenkarte oder Fahrer fehlen')
      const music=t.music?id(t.music):null
      if(music)check(Object.hasOwn(pack.audio||{},music),'Streckenmusik fehlt')
      const dx={}
      if(deluxe&&t.dxSun){
        dx.dxSun=list(t.dxSun,4,4).map((table,i)=>{
          const n=i<2?28:56
          check(list(table,n,n).every(x=>Number.isInteger(x)&&Math.abs(x)<=2304),'Deluxe-Sonnenbahn')
          return table
        })
      }
      if(deluxe&&t.dxPaths){
        check(typeof t.dxPaths==='string'&&t.dxPaths.length<=1024*1024,'Deluxe-Bewegungsdaten')
        const raw=Buffer.from(t.dxPaths,'base64')
        let k=0
        for(let i=0;i<4;i++){
          check(k+6<=raw.length,'Deluxe-Objektkopf')
          const count=raw.readUInt16LE(k),end=raw.readUInt16LE(k+2),loop=raw.readUInt16LE(k+4)
          k+=6
          check(count>0&&k+18*count<=raw.length&&loop<end&&end<=36000&&raw.readUInt16LE(k)===0,'Deluxe-Bewegungsfolge')
          for(let j=0;j<count;j++,k+=18)check(raw.readUInt16LE(k)<36000&&(!j||raw.readUInt16LE(k)>raw.readUInt16LE(k-18)),'Deluxe-Zeitindex')
        }
        check(k===raw.length,'Deluxe-Bewegungslänge')
        dx.dxPaths=t.dxPaths
      }
      if(deluxe&&t.dxActors){
        check(typeof t.dxActors==='string'&&t.dxActors.length===32768&&Buffer.from(t.dxActors,'base64').length===24576,'Deluxe-Objektbewegung')
        dx.dxActors=t.dxActors
      }
      if(deluxe&&t.dxTiles){
        check(typeof t.dxTiles==='string'&&t.dxTiles.length===21848&&Buffer.from(t.dxTiles,'base64').length===16384,'Deluxe-Bodenkarte')
        dx.dxMotion=list(t.dxMotion??[],0,32)
        check(dx.dxMotion.every(k=>Number.isInteger(k)&&k>=0&&k<192),'Deluxe-Animation')
        dx.dxTiles=t.dxTiles
        dx.dxAtlas=image(t.dxAtlas,128,128)
      }
      if(deluxe&&t.sunSky){
        dx.sunSky=image(t.sunSky,1024,120)
        dx.sunGround=image(t.sunGround,1024,1024)
        dx.sunTrial=image(t.sunTrial,1024,1024)
      }
      if(deluxe&&t.coinMaterials){
        dx.coinMaterials=list(t.coinMaterials,0,16384)
        check(dx.coinMaterials.every(k=>Number.isInteger(k)&&k>=0&&k<=255),'Deluxe-Münzbelag')
      }
      return {...dx,id:key,name:label(t.name),music,sky,points,lightArt:t.lightArt?image(t.lightArt,32,8):null,
        lakitu:t.lakitu?image(t.lakitu,64,32):lakitu,drivers:t.drivers?image(t.drivers,512,512):drivers,
        starArt:t.starArt?image(t.starArt,640,257):null,
        turns:t.turns?image(t.turns,640,256):null,sprites:t.sprites?image(t.sprites,160,16):null,
        propArt:gba&&t.propArt?image(t.propArt,512,64*(t.propRows??1)):null,
        pipeArt:t.pipeArt?image(t.pipeArt,32,32):null,
        obstacleArt:t.obstacleArt?image(t.obstacleArt,32,t.objectType===6?96:32):null,
        blockArt:t.blockArt?image(t.blockArt,32,8):null,
        crushArt:t.crushArt?image(t.crushArt,32,128):null,
        stolenArt:t.stolenArt?image(t.stolenArt,16,14):null,
        panelArt:t.panelArt?image(t.panelArt,gba?128:64,16):null,
        coinArt:t.coinArt?image(t.coinArt,48,16):null,
        finishArt:t.finishArt?image(t.finishArt,120,32):null,
        wheelArt:t.wheelArt?image(t.wheelArt,672,256):null,
        victoryArt:t.victoryArt?image(t.victoryArt,32,256):null,
        duelFont:t.duelFont?image(t.duelFont,320,8):null,
        hudArt:t.hudArt?image(t.hudArt,384,112):null,
        timeFont:t.timeFont?image(t.timeFont,288,136):null,
        warningArt:t.warningArt?image(t.warningArt,80,32):null,
        lavaArt:t.lavaArt?image(t.lavaArt,192,40):null,
        floorArt:gba&&t.floorArt?image(t.floorArt,384,256):null,
        snesFloorArt:!gba&&t.snesFloorArt?image(t.snesFloorArt,1280,832):null,
        rivalArt:t.rivalArt?image(t.rivalArt,128,80):null,
        projectileArt:t.projectileArt?image(t.projectileArt,128,80):null,
        matchArt:t.matchArt?image(t.matchArt,128,32):null,
        fishArt:t.fishArt?image(t.fishArt,144,32):null,...terrainData(t,cup.arena===true,resolution,gba),
        slip:ranges(t.slip),gaps:ranges(t.gaps),
        trialGround:t.trialGround?image(t.trialGround,1024,1024):null,
        ground:image(t.ground,1024*resolution,1024*resolution),background:image(t.background,1024,120)}
    })
  }))
  return {pack,images}
}
export let guestSheet=null,itemSheet=null,catalogSheet=null
export function installPacks(dir,assets,warn=console.warn){
  guestSheet=itemSheet=catalogSheet=null
  setExpansions([])
  // Embedded packs use the same validation and limits as external files.
  const embedded=dir instanceof Map
  const sizeOf=name=>embedded?dir.get(name).length:statSync(join(dir,name)).size
  const read=(name,encoding)=>embedded?dir.get(name).toString(encoding):readFileSync(join(dir,name),encoding)
  let files
  try{files=embedded?[...dir.keys()]:readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>f.name)}
  catch(e){if(e.code!=='ENOENT')warn('Kart95: '+e.message);return}
  const installed=[]
  function sheet(name,w,h){
    if(!files.includes(name))return null
    try{
      check(sizeOf(name)<=1024*1024,'Grafik zu groß')
      const data=png(read(name,'base64'),w,h)
      const hash=createHash('sha256').update(data).digest('hex')
      const url='/kart95/packs/'+hash+'.png'
      assets.set(url,{type:'image/png',data,etag:'"'+hash+'"'})
      return url
    }catch(e){warn('Kart95 · '+name+' · '+e.message.slice(0,100));return null}
  }
  guestSheet=sheet('guest-drivers.png',640,224)
  catalogSheet=sheet('catalog-drivers.png',20*catalogCell,catalogRows.length*catalogCell)
  itemSheet=sheet('items-smw.png',663,267)
  let total=0
  for(const name of files.filter(name=>name.endsWith('.kart95')).sort()){
    try{
      const size=sizeOf(name)
      check(installed.length<packNames.size&&size<=64*1024**2&&total+size<=160*1024**2,'Paketgrenze erreicht')
      const {pack,images}=parsePack(read(name,'utf8'))
      check(!installed.some(p=>p.id===pack.id),'Paketkennung bereits vergeben')
      for(const [url,asset] of images)assets.set(url,asset)
      installed.push(pack)
      total+=size
    }catch(e){warn('Kart95 · '+name+' · '+e.message.slice(0,100))}
  }
  setExpansions(installed)
}
