// Input: the WAV export from the supplied War2Dat.mpq, preserving its subdirectories.
import fs from 'node:fs'
import path from 'node:path'
import {sampleNames} from '../app/public/castle/samples.js'
const root=process.argv[2]||'out/War2BNE/Audio',dest='app/public/castle/audio'
const files=new Map()
for(const name of fs.readdirSync(root,{recursive:true})){
 if(!/\.wav$/i.test(name))continue
 const key=path.basename(name).slice(0,-4).toLowerCase().replaceAll(' ','-')
 if(files.has(key)&&!name.toLowerCase().startsWith('gamesfx'))continue
 files.set(key,path.join(root,name))
}
const missing=sampleNames.filter(key=>!files.has(key))
if(missing.length)throw Error('Missing samples: '+missing.join(', '))
fs.mkdirSync(dest,{recursive:true})
for(const key of sampleNames)fs.copyFileSync(files.get(key),path.join(dest,key+'.wav'))
console.log(sampleNames.length+' WAVs')
