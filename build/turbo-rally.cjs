// Runtime inputs live outside app/ so each build includes only its own worker.
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const root=path.resolve(__dirname,'../resources/turbo-rally')
const windows='windows-x64/fun_tracks_recomp.exe'
const android='android-arm64/libturborally.so'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

function raceFiles(base=root){
  const files=JSON.parse(fs.readFileSync(path.join(base,'data.json')))
  const expected=['CARS/CARS.MSH','CARS/CARS.PLC']
  for(const name of ['AUSTRIA','BRAZIL','CANADA','CARIB','ICELAND','JAPAN','USA'])
    for(const ext of ['MSH','PLC','POS','SRF','TRI'])expected.push('LEVELS/'+name+'/'+name+'.'+ext)
  if(!Array.isArray(files)||files.length!==expected.length||expected.some(name=>!files.includes(name)))
    throw Error('Turbo Rally: ungültige Spieldatenliste')
  const names=['data.json','sfx.json','motors.json','previews/retro-cover.jpg',...files.map(name=>'data/'+name)]
  for(let i=0;i<8;i++)names.push('art/'+i+'.trb','previews/retro-'+i+'.jpg')
  for(let i=0;i<11;i++)names.push('previews/car-'+i+'.png')
  for(let i=2;i<=7;i++)names.push('music/'+i+'.ogg')
  const bank=JSON.parse(fs.readFileSync(path.join(base,'sfx.json')))
  const effects=Object.values(bank)
  if(effects.length!==127||new Set(effects).size!==127||
    Object.keys(bank).filter(id=>/^fx-\d+$/.test(id)).length!==105||
    Object.keys(bank).filter(id=>/^motor-([0-9]|10)-[01]$/.test(id)).length!==22||
    effects.some(name=>typeof name!=='string'||!/^sfx\/(?:[A-Z0-9_-]+\/)+[A-Z0-9_-]+\.wav$/.test(name)))
    throw Error('Turbo Rally: ungültige Effektliste')
  return names.concat(effects)
}

function verifyPack(base=root){
  const hashes=JSON.parse(fs.readFileSync(path.join(base,'sha256.json')))
  const names=raceFiles(base)
  const all=[...names,windows,android,'NOTICES.txt']
  if(Object.keys(hashes).length!==all.length)throw Error('Turbo Rally: unvollständiges Prüfverzeichnis')
  for(const name of all){
    const file=path.join(base,name)
    const stat=fs.lstatSync(file)
    if(!stat.isFile()||!stat.size)throw Error('Turbo Rally: '+name)
    const bytes=fs.readFileSync(file)
    if(sha(bytes)!==hashes[name])throw Error('Turbo Rally: SHA-256 stimmt nicht für '+name)
    if(name===windows){
      const pe=bytes.readUInt32LE(60)
      if(bytes.toString('ascii',0,2)!=='MZ'||bytes.readUInt32LE(pe)!==0x4550||bytes.readUInt16LE(pe+4)!==0x8664)
        throw Error('Turbo Rally: Windows x64 erwartet')
    }
    if(name===android&&(bytes.readUInt32BE(0)!==0x7f454c46||bytes[4]!==2||bytes[5]!==1||
       bytes.readUInt16LE(16)!==3||bytes.readUInt16LE(18)!==183))
      throw Error('Turbo Rally: Android ARM64 erwartet')
  }
  return {files:names.map(name=>[name,path.join(base,name)]),windows:path.join(base,windows),
    android:path.join(base,android),notices:fs.readFileSync(path.join(base,'NOTICES.txt'),'utf8')}
}
module.exports={verifyPack,raceFiles,windows,android,root,sha}
if(require.main===module)console.log('Turbo Rally:',verifyPack().files.length,'Ressourcen und beide Simulationen geprüft')
