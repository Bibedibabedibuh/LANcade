const fs=require('node:fs')
const path=require('node:path')
const {loadPack}=require('../app/games/jumpprix/pack.mjs')
const {machine}=require('../app/public/jumpprix/machine.js')

// Inspect the exact files being packaged, including Android's staging copy.
module.exports=function checkJumpMania(app){
  const asset=name=>fs.readFileSync(path.join(app,'jumpprix-pack',name))
  const {code,snapshot}=loadPack(asset)
  const game=machine(new WebAssembly.Module(code),{snapshot})
  if(game.ram()[256]!==14||game.ram()[0x13d9]!==3)throw Error('Jump Mania: ungültiger Startzustand')
  if(fs.existsSync(path.join(app,'public/jumpprix/race'))||fs.existsSync(path.join(app,'games/jumpprix/race-room.mjs')))
    throw Error('Jump Mania: veraltetes Rennmodul im Paket')
  return asset('NOTICE.txt').toString('utf8')
}
