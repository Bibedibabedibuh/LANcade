import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {decode,ptr,sources} from './kart95-import.mjs'
import {terrainSounds} from '../app/public/kart95/terrain-sounds.js'

export function upload(r,music){
  const ram=Buffer.alloc(65536)
  function load(b){
    let i=0
    while(b.readUInt16LE(i)){
      const n=b.readUInt16LE(i),dest=b.readUInt16LE(i+2)
      assert.equal(b.copy(ram,dest,i+4,i+4+n),n)
      i+=n+4
    }
    assert.equal(b.readUInt16LE(i+2),0x800)
  }
  load(Buffer.concat([r.subarray(0x28000,0x30000),r.subarray(0x38000,0x3d450)]))
  if(music!=null)load(decode(r,ptr(r,0x1f47e+music)))
  return ram
}
export function render(ram,command,seconds,hold=3200,events=[]){
  const exe=resolve('out/kart-audio-tools/apu.exe')
  const result=spawnSync(exe,[Math.round(seconds*32000),command,hold],{input:ram,windowsHide:true,maxBuffer:64000000})
  if(result.error)throw result.error
  if(result.status)throw Error(result.stderr.toString())
  if(command===4||command===8)for(const line of result.stderr.toString().trim().split(/\r?\n/)){
    const [frame,index]=line.split(' ').map(Number)
    if(frame>0&&frame<result.stdout.length/4)events.push({frame,index})
  }
  return result.stdout
}

const root=resolve('out/kart-audio-tools')
const ffmpeg=resolve(root,'imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')
const folder=r=>resolve(root,r.length===524288?'classic':'horizons')
export function encode(samples){
  const res=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-f','s16le','-ar','32000','-ac','2','-i','pipe:0',
    '-c:a','libvorbis','-q:a','5','-f','ogg','pipe:1'],{input:samples,windowsHide:true,maxBuffer:16000000})
  if(res.error)throw res.error
  if(res.status)throw Error(res.stderr.toString())
  return res.stdout.toString('base64')
}
export function soundtrack(r){
  const path=folder(r)
  mkdirSync(path,{recursive:true})
  const save=(name,data)=>writeFileSync(resolve(path,name+'.json'),JSON.stringify(data))
  const indexFor={title:0x1f3ec,menu:0x1f40e,arena:0x1f414,podium:0x1f406,loss:0x1f401}
  for(let i=0;i<8;i++)indexFor['theme'+i]=0x1f46d+2*i
  for(const [name,address] of Object.entries(indexFor)){
    const ram=upload(r,r[address]),events=[]
    const data=render(ram,4,125,3200,events)
    const repeat=ram.indexOf(Buffer.from([255,0]),0xd000)
    assert(repeat>=0xd000&&repeat<0xd080)
    const index=ram[repeat+2]+2
    const [start,end]=events.filter(e=>e.index===index)
    assert(start&&end,'Fehlende Schleife '+name)
    const trim=events[0].frame
    const loopStart=(start.frame-trim)/32000,loopEnd=(end.frame-trim)/32000
    console.log(path,name,loopStart,loopEnd)
    save(name,{data:encode(data.subarray(trim*4,(end.frame+3200)*4)),loopStart,loopEnd})
  }
}
// The star command switches to the sequence in the common sound bank.
export function starSong(r){
  const ram=upload(r,r[0x1f414]),events=[]
  assert.equal(ram.readUInt16LE(0x10c3),255)
  assert.equal(ram.readUInt16LE(0x10c5),0x10c1)
  const pcm=render(ram,8,11,3200,events)
  assert.equal(events.length,4,'Stern-Schleife fehlt. Bitte kart95-apu.c neu kompilieren.')
  // Drop the cold APU startup. Like course music, start at the first
  // phrase. The client schedules the in-game delay from the host tick.
  const trim=events[0].frame,start=events[1].frame,end=events[3].frame
  const clip={data:encode(pcm.subarray(trim*4,(end+3200)*4)),loopStart:(start-trim)/32000,loopEnd:(end-trim)/32000}
  mkdirSync(folder(r),{recursive:true})
  writeFileSync(resolve(folder(r),'star.json'),JSON.stringify(clip))
  console.log(folder(r),'star',events.map(e=>e.frame))
}
if(import.meta.main){
  const [rom,patch]=process.argv.slice(2)
  const roms=sources(rom,patch)
  if(process.argv.includes('--wood')||process.argv.includes('--terrain')){
    const engines=roms.map(mutedEngine)
    for(const {command,file,gain=1} of Object.values(terrainSounds)){
      if(process.argv.includes('--wood')&&file!=='wood-skid')continue
      const [pcm,horizons]=roms.map((r,i)=>{
        if(command>255)return engineLoop(engines[i],command,gain)
        const data=render(upload(r,r[0x1f46d]),command,1)
        let start=0,end=data.length
        while(start<end&&data.readUInt32LE(start)===0)start+=4
        while(end>start&&data.readUInt32LE(end-4)===0)end-=4
        assert(end>start,file)
        return data.subarray(Math.max(0,start-128),end+2048)
      })
      assert.deepEqual(pcm,horizons,file)
      writeFileSync('app/public/kart95/'+file+'.ogg',Buffer.from(encode(pcm),'base64'))
    }
  }else for(const r of roms){
    if(process.argv.includes('--star')){starSong(r);continue}
    if(!process.argv.includes('--effects'))soundtrack(r)
    effects(r)
  }
}

// Slip_sound_data[0] = $0c. The SPC ignores $2c on port 1 without
// engine revs on port 2. Mute only the motor BRR data, keeping the
// headers and the engine control signal intact in this private RAM copy.
function mutedEngine(r){
  const ram=upload(r,r[0x1f46d])
  for(const index of [2,3,23,24]){
    let pos=ram.readUInt16LE(0x3c00+4*index)
    for(;;){
      assert(pos<0xd000)
      const header=ram[pos]
      ram.fill(0,pos+1,pos+9)
      pos+=9
      if(header&1)break
    }
  }
  assert(!render(ram,0x430000,1.5).some(Boolean))
  return ram
}
function engineLoop(ram,command,gain){
  const data=render(ram,0x430000|command,1.5)
  // Loop 1.2 seconds with a 20 ms overlap.
  const pcm=data.subarray(9600*4)
  assert.equal(pcm.length,38400*4)
  let peak=0
  for(let i=0;i<pcm.length;i+=2){
    const tail=Math.max(0,1-(pcm.length-i)/(640*4))
    const value=Math.round(gain*(pcm.readInt16LE(i)*(1-tail)+(tail?data.readInt16LE(i-28800*4)*tail:0)))
    peak=Math.max(peak,Math.abs(value))
    pcm.writeInt16LE(value,i)
  }
  assert(peak>500&&peak<32767,'Unexpected level for '+command.toString(16))
  return pcm
}

// The driver stores its four engine families and the tyre loop as BRR samples.
function brr(ram,index){
  const first=ram.readUInt16LE(0x3c00+4*index),loop=ram.readUInt16LE(0x3c02+4*index)
  let a=0,b=0,pos=first,begin,end
  const samples=[]
  for(let pass=0;pass<6;pass++){
    if(pass===1)begin=samples.length
    if(pass===5)end=samples.length
    for(;;){
      assert(pos<0xd000)
      const header=ram[pos++],shift=header>>4,filter=(header>>2)&3
      for(let j=0;j<16;j++){
        const d=ram[pos+(j>>1)]>>(j%2?0:4)&15,n=d>=8?d-16:d
        let v=shift<=12?n<<shift>>1:n<0?-2048:0
        if(filter===1)v+=a+(-a>>4)
        if(filter===2)v+=a*2+(-3*a>>5)-b+(b>>4)
        if(filter===3)v+=a*2+(-13*a>>6)-b+(3*b>>4)
        b=a;a=(Math.min(32767,Math.max(-32768,v))<<17)>>17
        samples.push(a*2)
      }
      pos+=8
      if(header&1)break
    }
    pos=loop
  }
  const pcm=Buffer.alloc(samples.length*4)
  samples.forEach((v,i)=>{pcm.writeInt16LE(v,i*4);pcm.writeInt16LE(v,i*4+2)})
  return {data:encode(pcm),loopStart:begin/32000,loopEnd:end/32000}
}
export function effects(r,only=null){
  const dir=folder(r),ram=upload(r,6)
  mkdirSync(dir,{recursive:true})
  const save=(name,data)=>writeFileSync(resolve(dir,name+'.json'),JSON.stringify(data))
  // kart-apu.asm Check_100 writes level sounds on port 1, bit 5 set.
  // End_slot pulses command $55 on port 0.
  // Check_warning_sound -> Kart_reverse_sound, Sub_sound.asm
  // sound_VScrash / my_enemy / enemy / enemyspin (USA $89:D720, D8BF).
  // Slip_sound_data and Resist_area_sound at $009C15 in both ROMs.
  const sfx={wrongway:0x2d00,kartvs:0x54,kartcpu:0x42,shellhit:0x39,itemspin:0x66,
    // kart-effect.asm Start_spin_jump, Start_dart_jump and Start_board_jump.
    feather:0x24,dirtjump:0x23,dashjump:0x4e,
    castleskid:0x2200,submerge:0x2300,splash:0x4c,bridge:0x2600,wetroad:0x2800,
    gravel:0x2400,grass:0x2500,snow:0x2700,roulette:0x2b00,slotend:0x55,move:44,select:46,back:47,jump:33,land:37,boost:72,coin:32,item:65,throw:43,wall:63,
    abyss:39,lava:40,spin:41,shell:67,pass:77,grow:98,finish:104,final:5,start:2,startcup:3,checkered:9,trial:10,defeat:11,
    rank0:12,rank1:15,rank2:14,rank3:17,rank4:13,rank5:19,rank6:16,rank7:18}
  for(const [name,id] of Object.entries(sfx)){
    if(only&&!only.includes(name))continue
    const song=name.startsWith('rank')||name==='checkered'||name==='trial'||name==='defeat'
    // Commands 2 and 3 include the approach and all three notes.
    const pcm=render(ram,id,song?11:id===2||id===3?7:id===5?3:1.75)
    let start=0,end=pcm.length
    while(start<end&&Math.abs(pcm.readInt16LE(start))<45&&Math.abs(pcm.readInt16LE(start+2))<45)start+=4
    while(end>start&&Math.abs(pcm.readInt16LE(end-4))<45&&Math.abs(pcm.readInt16LE(end-2))<45)end-=4
    assert(end>start,name)
    const clip=pcm.subarray(Math.max(0,start-128),end+2048)
    if(song)for(let i=0;i<32000&&i<clip.length;i+=2){
      const offset=clip.length-2-i
      clip.writeInt16LE(Math.round(clip.readInt16LE(offset)*i/32000),offset)
    }
    // Leave room for Vorbis decoder padding on short tyre sounds and
    // wrap close to a zero crossing to avoid a click on each repetition.
    const loop={}
    if(id>255){
      let end=clip.length/4-256
      for(let j=0;j<320&&end>512&&Math.abs(clip.readInt16LE(end*4))>64;j++)end--
      loop.loopStart=0;loop.loopEnd=end/32000
    }
    save(name,{data:encode(clip),...loop})
  }
  if(only)return
  starSong(r)
  for(const [i,index] of [2,3,23,24,0].entries())save(i===4?'skid':'motor'+i,brr(ram,index))
}

