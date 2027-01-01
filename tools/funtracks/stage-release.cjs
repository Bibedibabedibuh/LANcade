// Maintenance only. Normal builds read the reviewed pack, never out/ or a CD.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {verifyPack,raceFiles,windows,android,sha,root}=require('../../build/turbo-rally.cjs')
const source=path.resolve(__dirname,'../../out/funtracks')
const stage=path.join(source,'release-candidate')
// A regular candidate uses the reviewed binaries and notices unchanged.
// Only an explicit llvm-strip path opts into replacing the native workers.
if(!process.argv[2]){
  const {files}=verifyPack()
  fs.mkdirSync(source,{recursive:true})
  fs.mkdirSync(stage)
  for(const name of [...files.map(([name])=>name),windows,android,'NOTICES.txt','sha256.json'])
    fs.copyFileSync(path.join(root,name),dest(name))
  verifyPack(stage)
  console.log('Geprüft:',stage)
  return
}
const checkout=path.resolve(process.env.FT_SOURCE||path.resolve(__dirname,'../../Privatarchiv/Quellen/FUNTRACKS-SRC'))
const deps=path.join(checkout,'build/windows-x64/_deps')
const revision=execFileSync('git',['-C',checkout,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
const data=raceFiles(root)
fs.mkdirSync(stage)
function dest(file){
  const filename=path.join(stage,file)
  fs.mkdirSync(path.dirname(filename),{recursive:true})
  return filename
}
// Keep all reviewed data when updating the native workers.
const approved=JSON.parse(fs.readFileSync(path.join(root,'sha256.json')))
for(const name of data){
  const bytes=fs.readFileSync(path.join(root,name))
  if(sha(bytes)!==approved[name])throw Error('Ungeprüfte Ressource: '+name)
  fs.writeFileSync(dest(name),bytes)
}
fs.copyFileSync(path.join(source,'build/engine/Release/fun_tracks_recomp.exe'),dest(windows))
execFileSync(process.argv[2],['--strip-debug',path.join(source,'android/engine/fun_tracks_recomp'),'-o',dest(android)])
const notices=['Turbo Rally · Ignition / Bleifuss Fun',
  'Turbo Rally score · LANcade, created with OpenAI Sound. Instrumental music, edited and mastered for the game.',
  'Turbo Rally effects · LANcade, generated with ElevenLabs Sound Effects v3, edited for gameplay.',
  'Simulation adapted for LANcade from https://github.com/Karlos-fr/fun-tracks-recomp/tree/'+revision,
  'SDL3',fs.readFileSync(path.join(deps,'sdl3-src/LICENSE.txt'),'utf8'),
  'ENet',fs.readFileSync(path.join(deps,'enet-src/LICENSE'),'utf8')]
for(const [lib,file] of [['stb_image','stb_image.h'],['stb_vorbis','stb_vorbis.c']]){
  const body=fs.readFileSync(path.join(deps,lib+'-src',file),'utf8')
  const license=body.match(/ALTERNATIVE A - MIT License[\s\S]+?(?=ALTERNATIVE B)/)
  if(!license)throw Error('Lizenz fehlt: '+lib)
  notices.push(lib,license[0].trim())
}
notices.push('wgpu-native (Windows)',fs.readFileSync(path.join(source,'wgpu-LICENSE-MIT.txt'),'utf8'))
fs.writeFileSync(dest('NOTICES.txt'),notices.join('\n\n').replaceAll('\r\n','\n'))
const hashes=Object.fromEntries([...data,windows,android,'NOTICES.txt'].map(name=>[name,sha(fs.readFileSync(dest(name)))]))
fs.writeFileSync(dest('sha256.json'),JSON.stringify(hashes,null,2)+'\n')
verifyPack(stage)
console.log('Geprüft:',stage)
