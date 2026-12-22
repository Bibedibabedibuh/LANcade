// Input: the WAV export from the supplied War2Dat.mpq, preserving its subdirectories.
import fs from 'node:fs'
import path from 'node:path'
import {sampleNames} from '../app/public/castle/samples.js'
import {bakeDeaths} from './castle-deaths.mjs'
const root=process.argv[2]||'out/War2BNE/Audio',dest='app/public/castle/audio'
// The optional second directory contains a localized sound set.
function indexWavs(dir){
 const files=new Map()
 for(const name of fs.readdirSync(dir,{recursive:true})){
  if(!/\.wav$/i.test(name))continue
  const key=path.basename(name).slice(0,-4).toLowerCase().replaceAll(' ','-')
  if(files.has(key)&&!name.toLowerCase().startsWith('gamesfx'))continue
  files.set(key,path.join(dir,name))
 }
 return files
}
const files=indexWavs(root)
if(process.argv[3])for(const [id,file] of indexWavs(process.argv[3]))files.set(id,file)
const originals=sampleNames.filter(key=>!key.startsWith('fall-'))
const missing=originals.filter(key=>!files.has(key))
if(missing.length)throw Error('Missing samples: '+missing.join(', '))
fs.mkdirSync(dest,{recursive:true})
bakeDeaths(files,dest)
for(const key of originals)fs.copyFileSync(files.get(key),path.join(dest,key+'.wav'))
console.log(sampleNames.length+' WAVs')
