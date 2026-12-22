// Private Jump Prix audio. Pass the same US file as for jumpprix-sprites.cjs
// and optionally the path to FFmpeg with libgme and libvorbis enabled.
// Addresses and command names follow SMWDisX (USA symbols, constants.asm).
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const rom=fs.readFileSync(process.argv[2])
if(require('node:crypto').createHash('sha256').update(rom).digest('hex')!=='0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b')
  throw Error('Expected the headerless USA version of Super Mario World')
const ffmpeg=process.argv[3]||'ffmpeg'
function snapshot(port,id,drums){
  const spc=Buffer.alloc(0x10200),ram=spc.subarray(0x100,0x10100)
  spc.write('SNES-SPC700 Sound File Data v0.30\x1a\x1a\x1b\x1e','ascii')
  // Reconstruct the driver's uploads into SPC RAM, in console order.
  for(let p of [0x70000,0x78000,0x72ed6]){
    while(true){
      const size=rom.readUInt16LE(p),dest=rom.readUInt16LE(p+2)
      if(!size){spc.writeUInt16LE(dest,0x25);break}
      rom.copy(ram,dest,p+4,p+4+size)
      p+=4+size
    }
  }
  // The host normally sends this command after boot. Keep the port latched
  // through the driver's initial control-register write in this snapshot.
  const init=ram.indexOf(Buffer.from([0xe8,0xf0,0xc5,0xf1,0x00]),0x500)
  if(init<0)throw Error('Missing SPC initialization')
  ram[init+1]=0x80
  ram[0xf4+port]=id
  if(drums)ram[0xf5]=2 // $01:ED5A switches on the percussion channel
  return spc
}

const dir=path.join(__dirname,'../app/public/jumpprix/audio')
fs.mkdirSync(dir,{recursive:true})
const rate=32000
function convert(input,...args){
  return execFileSync(ffmpeg,['-hide_banner','-loglevel','error',...args],{input,maxBuffer:20*1024*1024})
}
function render(name,port,id,start=0,end=0){
  const music=port===2
  const data=convert(snapshot(port,id,name==='riding'),'-f','libgme','-sample_rate',String(rate),'-i','pipe:0',
    '-t',String(end?Math.ceil(end/500)+1:name==='pow'?12:music?11:4),'-f','s16le','pipe:1')
  let first=-1,last=0,peak=0
  for(let i=0;i<data.length;i+=2){
    const sample=Math.abs(data.readInt16LE(i))
    if(sample>24){if(first<0)first=i;last=i}
    peak=Math.max(peak,sample)
  }
  if(first<0)throw Error('Silent audio: '+name)
  let clip=data.subarray(Math.max(0,(first&~3)-512),(last&~3)+4800)
  if(end){
    // One driver tick takes 64 samples. Blend the last 40 ms with the
    // preceding loop entry, then let Web Audio skip the intro on repeat.
    clip=data.subarray(0,end*256)
    if(clip.length!==end*256)throw Error('Short track: '+name)
    const fade=20*256
    for(let i=0;i<fade;i+=2){
      const offset=clip.length-fade+i,k=i/fade
      clip.writeInt16LE(Math.round((1-k)*data.readInt16LE(offset)+k*data.readInt16LE(start*256-fade+i)),offset)
    }
  }
  const gain=music?Math.min(3.4,24576/peak):15800/peak
  convert(clip,'-f','s16le','-ar',String(rate),'-ac','2','-i','pipe:0','-af','volume='+gain,
    '-c:a','libvorbis','-q:a',music?'5':'6','-y',path.join(dir,name+'.ogg'))
  console.log(name,(clip.length/(4*rate)).toFixed(3),'s')
}
// Loop points measured at the SPC driver's BlockPtr returning to the
// repeated phrase. Start a little inside it to retain the complete attack.
const loops={}
for(const [name,id,start,end] of [
  ['athletic',1,784,18932],['overworld',2,922,20598],['riding',2,922,20598],['underwater',3,1410,24550],
  ['underground',6,3010,22125],['ghost',7,23,41415],['castle',8,34874,57560]
]){
  render(name,2,id,start+100,end+100)
  loops[name]=(start+100)/500
}
render('clear',2,12)
render('pow',2,14)
for(const [port,commands] of [
  [0,{bonk:1,kick:3,midway:5,cape:9,mushroom:10,switch:11,stomp:19,gulp:6,feather:13,flyhit:15,spit:32}],
  [1,{jump:1}],
  [3,{coin:1,block:2,spin:4,life:5,fireball:6,shatter:7,spring:8,whistle:30,beep:35,pound:9,hatch:10,reserve:11,yoshiHurt:19,flames:23,mount:31,tongue:33}]
])for(const [name,id] of Object.entries(commands))render(name,port,id)
fs.writeFileSync(path.join(dir,'loops.txt'),JSON.stringify(loops)+'\n')
