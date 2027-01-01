// The reviewed runtime assets double as the editable master set.
// Read only the requested files so a graphics checkout needs no native binaries.
import {readdirSync,readFileSync,mkdirSync,realpathSync,writeFileSync,renameSync,rmSync} from 'node:fs'
import {join,resolve,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const root=fileURLToPath(new URL('../../resources/turbo-rally/',import.meta.url))
const hashes=JSON.parse(readFileSync(join(root,'sha256.json')))
export function master(name){
  const bytes=readFileSync(join(root,name))
  if(createHash('sha256').update(bytes).digest('hex')!==hashes[name])
    throw Error('Prüfsumme stimmt nicht für '+name)
  return bytes
}

// Keep candidate output separate from the masters, even through directory links.
export function output(folder='out/funtracks/baked',requireEmpty=false){
  const dest=resolve(folder)
  mkdirSync(dest,{recursive:true})
  const rel=relative(realpathSync(root),realpathSync(dest))
  if(!isAbsolute(rel)&&rel.split(/[\\/]/)[0]!=='..')throw Error('Ausgabe außerhalb des geprüften Pakets wählen')
  if(requireEmpty&&readdirSync(dest).length)throw Error('Zum Entpacken einen leeren Ordner wählen')
  return (name,bytes)=>{
    const file=join(dest,name)
    // Write a fresh file instead of following a pre-existing link or hard link.
    const temp=file+'.'+process.pid+'.tmp'
    writeFileSync(temp,bytes,{flag:'wx'})
    try{renameSync(temp,file)}finally{rmSync(temp,{force:true})}
  }
}
