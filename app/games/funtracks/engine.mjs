import {raceAtlas} from './atlas.mjs'
import {validBotLevel} from '../../public/bot-levels.js'
import {alpineRace} from './alpine.mjs'
import {motionStride} from './alpine-contact.mjs'
import {draftStep} from './draft.mjs'
import {nitroField,roadBottles} from './nitro.mjs'
import {spawn} from 'node:child_process'
import {getAsset,getAssetKeys,isSea} from 'node:sea'
import {existsSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'

const handheld=!isSea()&&process.argv.includes('--handheld')
const local=fileURLToPath(new URL(handheld?'../../race-pack/':
  process.platform==='darwin'?'../../../out/funtracks/':'../../../resources/turbo-rally/',import.meta.url))
const executable='windows-x64/fun_tracks_recomp.exe'
const native=handheld&&process.env.LANCADE_NATIVE_DIR
const portable=native?join(native,'libturborally.so'):process.platform==='darwin'?join(local,'macos/engine/fun_tracks_recomp'):null
const testWorker=handheld&&process.env.LANCADE_TEST_RALLY
const packRoot=!handheld&&process.platform==='darwin'
  ?fileURLToPath(new URL('../../../resources/turbo-rally/',import.meta.url)):local
export const available=isSea()?getAssetKeys().includes('funtracks/data.json'):
  (portable||testWorker||process.platform==='win32')&&existsSync(portable||testWorker||join(local,executable))&&
  ['previews/retro-0.jpg'].every(name=>existsSync(join(local,name)))&&
  ['data.json','sfx.json','music/2.ogg','art/0.trb','motors.json'].every(name=>existsSync(join(packRoot,name)))
const load=key=>isSea()?Buffer.from(getAsset('funtracks/'+key)):
  readFileSync(join(key===executable?local:packRoot,key))
// Legacy preview slots use the same masters as the in-race mixer.
const sounds=['motor-0-0','motor-1-0','motor-4-0','motor-7-0','motor-9-0','motor-10-0','fx-48','fx-36','fx-38','fx-39']
let motors
// Four piecewise linear controls for the two engine voices. Preserve every
// pitch and gain sample, including the neutral points of the original mixer.
function motorTable(id){
  motors??=JSON.parse(load('motors.json'))
  const table=Buffer.alloc(800)
  motors[id].forEach((line,k)=>{
    for(let j=2;j<line.length;j+=2){
      const x=line[j-2],a=line[j-1],end=line[j],b=line[j+1]
      for(let i=x;i<=end;i++)table.writeInt8(Math.round(a+(b-a)*(i-x)/(end-x)),200*k+i)
    }
  })
  return table
}
let soundFiles
function effectFile(key){
  soundFiles??=new Map(Object.entries(JSON.parse(load('sfx.json'))))
  if(!soundFiles.has(key))throw Error('Missing race sound')
  return load(soundFiles.get(key))
}
function engineBank(id){
  const first=effectFile('motor-'+id+'-0'),size=Buffer.alloc(4)
  size.writeUInt32LE(first.length)
  const curve=motorTable(id)
  return Buffer.concat([size,curve,first,effectFile('motor-'+id+'-1')])
}
export const raceAsset=(kind,track)=>kind==='fx'?effectFile('fx-'+track):kind==='cover'?load('previews/retro-cover.jpg'):kind==='engine'?engineBank(track):
  kind==='car'?load('previews/car-'+track+'.png'):kind==='sound'?effectFile(sounds[track]):(kind==='retro'||kind==='preview')?load('previews/retro-'+track+'.jpg'):load('music/'+[2,3,4,5,6,6,7,5][track]+'.ogg')
// The harness provides a fixed 28 ms simulation clock only. The native adapter
// enters the race loader directly without playing intro or pressing menu keys.
const script='50000 end\n'
const seats=12, statusBytes=(2+7*seats)*4, cameraBytes=seats*32
const fixed=statusBytes+cameraBytes

export function launch({models,total,track,difficulty=1,botLevels=Array(total-models.length).fill(difficulty),obstacles,lapCount=3,slipstream=true,boostMode='classic'},frame,fail,interval=28) {
  if(!Array.isArray(botLevels)||botLevels.length!==total-models.length||!Array.from(botLevels).every(validBotLevel))
    throw new RangeError('Turbo Rally requires one skill per bot')
  const expanded=boostMode==='expanded'
  const alpine=track===7
  const atlas=raceAtlas(load('art/'+track+'.trb'))
  const folder=mkdtempSync(join(tmpdir(),'LANcade-FT-'))
  let child,closed=false,timer,watchdog,stopPass,receive
  function cleanup(){
    try{rmSync(folder,{recursive:true,force:true,maxRetries:4})}
    catch(e){console.warn('Turbo Rally cleanup:',e.code)}
  }
  function stop(){
    closed=true
    stopPass?.()
    clearTimeout(timer)
    clearTimeout(watchdog)
    child?.kill('SIGKILL')
  }
  function abort(error){
    if(closed)return
    stop()
    fail(error)
  }
  try {
    const region=['CANADA','USA','CARIB','BRAZIL','AUSTRIA','ICELAND','JAPAN','CARIB'][track]
    for(const name of JSON.parse(load('data.json'))){
      if(!name.startsWith('CARS/')&&!name.startsWith('LEVELS/'+region+'/'))continue
      if(!/^[A-Z0-9_./-]+$/.test(name)||name.includes('..')||name.startsWith('/'))throw Error('Invalid resource '+name)
      const path=join(folder,name)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,load('data/'+name))
    }
    const exe=portable||testWorker||join(folder,'FunTracks.exe')
    if(!portable&&!testWorker)writeFileSync(exe,load(executable))
    writeFileSync(join(folder,'race.txt'),script)
    writeFileSync(join(folder,'fun_tracks_recomp.ini'),'engine=software\ncheck_updates=no\nlanguage=de\n')
    const env={...process.env}
    for(const k of Object.keys(env))if(/^FT_|^LANCADE_/i.test(k))delete env[k]
    child=spawn(exe,[],{cwd:folder,windowsHide:true,stdio:['pipe','pipe',portable?'inherit':'ignore'],env:{
      ...env,FT_HARNESS_SCRIPT:'race.txt',FT_HARNESS_OUTPUT:'.',
      ...(portable?{LANCADE_RACE_DIR:folder,SDL_VIDEO_DRIVER:'dummy',SDL_AUDIO_DRIVER:'dummy',
        SDL_RENDER_DRIVER:'software',FT_RENDER_ENGINE:'software',FT_WINDOW_SIZE:'640x480'}:{}),
      ...(slipstream?{LANCADE_DRAFT:'1'}:{}),
      ...(expanded?{LANCADE_NITRO:'1'}:{}),
      ...(alpine?{LANCADE_ALPINE:'1'}:{}),
      LANCADE_LAPS:String(lapCount),
      LANCADE_BOT_LEVELS:botLevels.join(''),
      LANCADE_RACE:[models.length,total,alpine?2:track,difficulty,+obstacles].join(','),
      LANCADE_MODELS:models.map(n=>String.fromCharCode(65+n)).join('')
    }})
  }catch(e){cleanup();throw e}
  child.on('error',abort)
  child.stdin.on('error',abort)
  child.stdout.on('error',abort)
  child.on('close',code=>{abort(Error('Turbo Rally exit '+code));cleanup()})
  const wake=Buffer.alloc(seats)
  // The native integrator interleaves terrain queries (1) with completed
  // frames (2). Both are grid-wide, with one outstanding request at a time.
  const motion=alpine?Buffer.alloc((1+total*motionStride)*8):null
  let probe
  function advance(input,sample,done){
    if(closed)return
    probe=sample
    receive=done
    watchdog=setTimeout(()=>abort(Error('Alpine simulation stalled')),8000)
    child.stdin.write(Buffer.from(input.buffer))
  }
  let started=false,nitro,previousKeys=Buffer.alloc(seats)
  let header=Buffer.alloc(16),buffer,offset=0,next=0
  watchdog=setTimeout(()=>abort(Error('Engine startup timeout')),20000)
  child.stdout.on('data',data=>{
    if(closed)return
    if(stopPass){
      if(!receive||offset+data.length>motion.byteLength)return abort(Error('Invalid Alpine motion packet'))
      offset+=data.copy(motion,offset)
      if(offset<8)return
      const kind=motion.readDoubleLE(0)
      const length=kind===1?(1+4*total)*8:kind===2?motion.byteLength:0
      if(offset>length)return abort(Error('Invalid Alpine packet type or length'))
      if(offset<length)return
      offset=0
      const values=new Float64Array(motion.buffer,motion.byteOffset+8,length/8-1)
      if(kind===1){
        try{child.stdin.write(Buffer.from(probe(values).buffer))}
        catch(error){abort(error)}
        return
      }
      clearTimeout(watchdog)
      const done=receive
      receive=null
      done(values)
      return
    }
    if(!buffer){
      const n=data.copy(header,offset)
      offset+=n
      if(offset<16)return
      const size=header.readUInt32LE(0)
      if(size<fixed||size>32*1024*1024)return abort(Error('Invalid simulation packet'))
      buffer=Buffer.allocUnsafe(size)
      offset=0
      data=data.subarray(n)
    }
    if(offset+data.length>buffer.length)return abort(Error('Unexpected simulation data'))
    offset+=data.copy(buffer,offset)
    if(offset!==buffer.length)return
    const packet=buffer
    offset=0
    buffer=null
    clearTimeout(watchdog)
    const pageBytes=header.readUInt32LE(4)*4,meshBytes=header.readUInt32LE(8)*4,objects=header.readUInt32LE(12)
    const end=fixed+pageBytes+meshBytes+objects*32,extra=packet.length-end
    const stride=alpine?64:expanded?40:16
    if(extra<0||extra>1500*stride||extra%stride)return abort(Error('Invalid scene layout'))
    const words=new Int32Array(packet.buffer,packet.byteOffset,statusBytes/4)
    const cars=Array.from({length:total},(_,i)=>{
      const [laps,place,ms,speed,rank,turbo,model]=words.subarray(2+i*7)
      return {laps,place,ms,speed,rank,turbo:turbo&255,charge:(turbo>>8)&255,draft:turbo>>>16,model}
    })
    // The native clock resets one tick after the countdown turns green.
    const green=words[1]<0
    const elapsed=green&&!started?0:words[0]
    started=green
    const poses=packet.subarray(fixed+pageBytes+meshBytes,end)
    const routeEnd=end+extra/stride*16
    const meshes=packet.subarray(fixed+pageBytes,fixed+pageBytes+meshBytes)
    if(alpine){
      try{
        if(extra!==total*stride)throw Error('Missing Alpine vehicle probes')
        for(const [i,car] of cars.entries()){
          const corners=Array.from({length:8},(_,j)=>packet.readDoubleLE(end+i*stride+j*8))
          if(!corners.every(Number.isFinite)||corners[4]<=corners[0]||corners[3]<=corners[1])
            throw Error('Invalid Alpine vehicle probes')
          car.corners=corners
        }
        const grid={cars,poses,meshes,atlas,palette:atlas.palette,pages:packet.subarray(fixed,fixed+pageBytes)}
        stopPass=alpineRace(grid,{models,total,botLevels,lapCount,obstacles,slipstream,boostMode},frame,abort,interval,advance)
      }catch(error){abort(error)}
      return
    }
    if(expanded&&!nitro){
      if(!extra)return abort(Error('Missing road edges for Expanded mode'))
      nitro=nitroField(roadBottles(packet.subarray(routeEnd),meshes,poses,total))
    }
    let pages=packet.subarray(fixed,fixed+pageBytes)
    if(pageBytes){
      try{pages=atlas.pack(pages,false)}
      catch(error){return abort(error)}
    }
    const reply=frame({elapsed,route:extra?packet.subarray(end,routeEnd):null,start:words[1],cars,
      cameras:packet.subarray(statusBytes,statusBytes+total*32),
      palette:atlas.palette,pages,
      meshes,poses:nitro?nitro.tick(cars,poses,elapsed,green,previousKeys):poses})
    if(closed)return
    watchdog=setTimeout(()=>abort(Error('Engine stalled')),8000)
    const now=performance.now()
    function step(){
      if(closed)return
      const keys=reply()
      if(slipstream&&green)draftStep(wake,cars,poses,keys)
      if(nitro){
        previousKeys=keys
        child.stdin.write(Buffer.concat(slipstream?[keys,wake,nitro.awards]:[keys,nitro.awards]))
      }else child.stdin.write(slipstream?Buffer.concat([keys,wake]):keys)
    }
    if(interval===0)return step()
    next=Math.max(next+interval,now)
    timer=setTimeout(step,Math.max(0,next-now))
  })
  return stop
}
