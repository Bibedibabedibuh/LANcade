// Offline conversion of the supplied General MIDI files. No synth in the game.
// node tools/castle-music.mjs INPUT_DIR DLS_PATH FFMPEG_PATH [BASENAME...]
// spessasynth_core 4.4.16 installed locally under out/castle-midi/package.
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {SpessaSynthProcessor,SpessaSynthSequencer,SoundBankLoader,BasicMIDI,SpessaLog} from '../out/castle-midi/package/dist/index.js'
const [root,dls,encoder,...names]=process.argv.slice(2)
const read=file=>Uint8Array.from(fs.readFileSync(file)).buffer
SpessaLog.warnEnabled=false
const bank=SoundBankLoader.fromArrayBuffer(read(dls))
const rate=32000,dest='app/public/castle/music'
fs.mkdirSync(dest,{recursive:true})
for(const id of names.length?names:fs.readdirSync(root).filter(x=>x.endsWith('.mid')).map(x=>x.slice(0,-4))){
 const midi=BasicMIDI.fromArrayBuffer(read(path.join(root,id+'.mid')))
 const synth=new SpessaSynthProcessor(rate)
 await synth.ready
 synth.soundBankManager.addSoundBank(bank,'GM')
 const seq=new SpessaSynthSequencer(synth)
 seq.loopCount=0
 seq.loadNewSongList([midi])
 seq.play()
 const n=Math.ceil((midi.duration+1.5)*rate/128)*128
 const left=new Float32Array(n),right=new Float32Array(n)
 for(let i=0;i<n;i+=128){
  seq.processTick()
  synth.process(left,right,i,128)
 }
 const mix=new Float32Array(n*2)
 let energy=0,peak=0
 for(let i=0;i<n;i++){
  mix[2*i]=left[i];mix[2*i+1]=right[i]
  peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
  energy+=left[i]**2+right[i]**2
 }
 const rms=Math.sqrt(energy/(n*2))
 if(!(rms>.00001))throw Error('Invalid audio for '+id)
 const gain=Math.min(.91/peak,.105/rms)
 const run=spawnSync(encoder,['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-af','volume='+gain+',afade=t=out:st='+midi.duration+':d=1.5','-c:a','libvorbis','-q:a','2',path.join(dest,id+'.ogg')],{input:Buffer.from(mix.buffer),windowsHide:true})
 if(run.status!==0)throw run.error??Error(String(run.stderr))
 console.log(id,Math.round(midi.duration),Math.round(20*Math.log10(rms*gain))+' dB')
}
