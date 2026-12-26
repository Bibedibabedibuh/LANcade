// Produce a single offline file with a static import map. Only the module
// graph reachable from the local player and the validated Classic pack ship.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,relative,dirname,sep} from 'node:path'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {terrainSounds} from '../app/public/kart95/terrain-sounds.js'
import assert from 'node:assert/strict'
const out=resolve('out/Kart95-Core')
const {pack,images}=parsePack(readFileSync('app/kart95-packs/classic.kart95','utf8'))
assert.equal(pack.id,'classic')
const imports={}
function include(filename){
  const name=relative(process.cwd(),filename).split(sep).join('/')
  assert.match(name,/^(?:app\/(?:games|public)\/kart95|build\/kart95-core)\/[\w.-]+\.m?js$/)
  const key='kart95/'+name
  if(Object.hasOwn(imports,key))return key
  imports[key]=''
  const code=readFileSync(filename,'utf8').replace(/^(?:import|export)\s+[^\n]*?\sfrom\s+(['"])(\.[^'"]+)\1/gm,
    (line,quote,path)=>line.replace(quote+path+quote,quote+include(resolve(dirname(filename),path))+quote))
  imports[key]='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
  return key
}
const entry=include(resolve('build/kart95-core/player.js'))
for(const key of Object.keys(imports))assert.doesNotMatch(key,/\/(?:index|client|packs|race|lan-rules|extra-items|driving-extras|track)\.m?js$/)
const files=Object.fromEntries([...images].map(([key,{type,data}])=>[key,[type,data.toString('base64')]]))
files['cup-icons']=['image/png',readFileSync('app/public/kart95/cups-classic.png').toString('base64')]
for(const {file} of Object.values(terrainSounds))
  files[file]=['audio/ogg',readFileSync('app/public/kart95/'+file+'.ogg').toString('base64')]
const json=o=>JSON.stringify(o).replaceAll('<','\\u003c')
const template=readFileSync('build/kart95-core/player.html','utf8')
const doc=template.replace('<!--game-->',()=>[
  '<script type="application/json" id="assets">'+json({pack,files})+'</script>',
  '<script type="importmap">'+json({imports})+'</script>',
  '<script type="module">import '+json(entry)+'</script>'
].join('\n'))
mkdirSync(out,{recursive:true})
writeFileSync(out+'/Super-Kart-95.html',doc)
console.log(out+'/Super-Kart-95.html',Object.keys(imports).length,'modules',images.size,'Classic assets')
