import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

const source=process.argv[2]||fileURLToPath(new URL('../../Privatarchiv/Quellen/IGNITION', import.meta.url))
const root=fileURLToPath(new URL('../../out/funtracks/',import.meta.url))
const cue=readFileSync(join(source,'BLEIFUSSFUN.CUE'),'ascii')
const image=readFileSync(join(source,'BLEIFUSSFUN.BIN'))
assert.equal(createHash('sha256').update(image).digest('hex'),'112820b180500989e665c9dfb60f04df6ea53d28d2d67d85ed3e98f966f0a36c')
assert.match(cue,/TRACK 01 MODE1\/2352/)
const sector=n=>image.subarray(n*2352+16,n*2352+2064)
assert.equal(sector(16).toString('ascii',1,6),'CD001')
const files=[]
function walk(entry,path=''){
  const first=entry.readUInt32LE(2),size=entry.readUInt32LE(10)
  const data=Buffer.alloc(size)
  for(let pos=0;pos<size;pos+=2048)sector(first+pos/2048).copy(data,pos)
  if(!(entry[25]&2)){files.push({path,data});return}
  for(let i=0;i<size;){
    const len=data[i]
    if(!len){i+=2048-i%2048;continue}
    const rec=data.subarray(i,i+len)
    i+=len
    if(rec[33]<2)continue
    const name=rec.toString('ascii',33,33+rec[32]).replace(/;\d+$/,'').replace(/\.$/,'')
    assert.ok(name && !name.includes('..') && !/[\\/:]/.test(name))
    walk(rec,path?path+'/'+name:name)
  }
}
walk(sector(16).subarray(156))
mkdirSync(root,{recursive:true})
writeFileSync(join(root,'disc-list.txt'),files.map(f=>f.path+' '+f.data.length).join('\n'))
const keep=files.filter(f=>/^(BALTAZAR|GENERAL|CARS|GHOSTS|FONTS|LEVELS)\//.test(f.path) ||
  /^(?!INSTALL\.)[^/]+\.(PIC|TAB|LFT|DAT|COL|TGA)$/.test(f.path))
for(const {path,data} of keep){
  const file=join(root,'data',path)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,data)
}
// The race loader shares the game's fonts and lookup tables (MenuBkg.dat), but needs no front end, ghosts or logo.
const race=keep.filter(f=>!/^(BALTAZAR\/(?!.*\.LFT$)|GHOSTS\/|VIELOGO)/.test(f.path))
writeFileSync(join(root,'data.json'),JSON.stringify(race.map(f=>f.path)))
console.log('Race files:',race.length,'bytes:',race.reduce((n,f)=>n+f.data.length,0))
// PCM from the user's BIN. Exclude INDEX 00 before each following track.
const markers=[...cue.matchAll(/INDEX (00|01) (\d+):(\d+):(\d+)/g)].map(([,id,m,s,f])=>({id,offset:((m*60+Number(s))*75+Number(f))*2352}))
const music=join(root,'music')
mkdirSync(music,{recursive:true})
let track=2
for(let i=1;i<markers.length;i++)if(markers[i].id==='01'){
  const pcm=image.subarray(markers[i].offset,markers[i+1]?.offset??image.length)
  execFileSync(process.env.FFMPEG||'C:/Program Files/File Converter/ffmpeg.exe',
    ['-v','error','-y','-f','s16le','-ar','44100','-ac','2','-i','pipe:0','-c:a','libopus','-b:a','112k',join(music,String(track++)+'.ogg')],
    {input:pcm,windowsHide:true})
}
assert.equal(track,8)
