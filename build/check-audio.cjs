const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const expected=require('./audio-sha256.json')

// Only ship the reviewed recordings, even if a developer's audio folder has extra files.
module.exports=function checkAudio(app){
  const root=path.join(app,'public')
  const files=['triggerfriends/foley.wav']
  for(const [folder,count] of [['party-music',11],['galaxy/raptor-local',27],['triggerfriends/audio',175]]){
    const base=path.join(root,folder)
    const entries=fs.readdirSync(base,{recursive:true,withFileTypes:true}).filter(entry=>!entry.isDirectory())
    if(entries.length!==count)throw Error(folder+': '+count+' Audiodateien erwartet')
    for(const entry of entries){
      if(!entry.isFile())throw Error('Keine Verknüpfungen im Audiopaket: '+entry.name)
      files.push(path.relative(root,path.join(entry.parentPath,entry.name)).split(path.sep).join('/'))
    }
  }
  if(files.length!==Object.keys(expected).length)throw Error('Unvollständige Audioliste')
  for(const file of files){
    const bytes=fs.readFileSync(path.join(root,file))
    if(createHash('sha256').update(bytes).digest('hex')!==expected[file])
      throw Error('Audiodatei fehlt oder wurde verändert: '+file)
  }
  console.log('Party-Lobby, Trigger Squad und Galaxy Brawl: '+files.length+' Audiodateien geprüft')
}
