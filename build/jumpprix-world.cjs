// The cartridge is opened by the Windows host, never bundled or served.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'..'),src=path.join(__dirname,'jumpprix-phase1')
const local=path.join(root,'out/jumpprix/Phase-1/windows')
const dest=path.join(root,'out/jumpprix/world')
const dll='snes9x_libretro.dll',exe='JumpPrixWorld.exe'
function prepare(){
  const lib=[process.env.LANCADE_SNES9X,path.join(local,dll),path.join(root,'out/kart95-snes',dll)].find(p=>p&&fs.existsSync(p))
  if(process.platform!=='win32'||!lib)return null
  const sha=crypto.createHash('sha256').update(fs.readFileSync(lib)).digest('hex')
  if(sha!=='06c1f39b267764f5edb17470f792d74881e2486c14cb1ebe2b45146fd02730ab')throw Error('Jump Prix: Snes9x-Version prüfen')
  fs.mkdirSync(dest,{recursive:true})
  const files=['Cartridge.cs','World.cs'].map(p=>path.join(src,p))
  const target=path.join(dest,exe)
  if(!fs.existsSync(target)||files.some(file=>fs.statSync(file).mtimeMs>fs.statSync(target).mtimeMs))
    cp.execFileSync(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
      ['/nologo','/target:exe','/platform:x64','/optimize+','/codepage:65001','/out:'+target,...files],{windowsHide:true,stdio:'inherit'})
  const copy=path.join(dest,dll)
  if(!fs.existsSync(copy)||!fs.readFileSync(copy).equals(fs.readFileSync(lib)))fs.copyFileSync(lib,copy)
  const notice=[path.join(local,'Snes9x-LICENSE.txt'),path.join(root,'out/jumpprix/phase1/source/snes9x-license.txt'),path.join(path.dirname(lib),'LICENSE')].find(p=>fs.existsSync(p))
  if(!notice)throw Error('Jump Prix: Lizenztext für Snes9x fehlt.')
  return {['jumpprix/'+exe]:target,['jumpprix/'+dll]:copy,'jumpprix/Snes9x-LICENSE.txt':notice}
}
if(require.main===module)console.log(prepare()??'Jump Prix: kein lokaler Snes9x-Kern')
module.exports=prepare
