import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {getAsset,isSea} from 'node:sea'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'

function windowsKey(input){
  let dir,exe
  try{
    if(isSea()){
      dir=mkdtempSync(join(tmpdir(),'LANcade-'))
      exe=join(dir,'DashboardKey.exe')
      writeFileSync(exe,Buffer.from(getAsset('windows/DashboardKey.exe')),{flag:'wx'})
    }else exe=fileURLToPath(new URL('../build/desktop/DashboardKey.exe',import.meta.url))
    const result=spawnSync(exe,[],{input:input.toString('base64')+'\n',windowsHide:true,timeout:5000})
    if(result.status!==0)throw Error('DPAPI')
    return Buffer.from(result.stdout.toString().trim(),'base64')
  }finally{
    if(dir)try{unlinkSync(exe);rmdirSync(dir)}catch{}
  }
}

// One atomic replacement covers credentials, grant reservations and the outbox.
export function dashboardStore(dir=join(process.env.LOCALAPPDATA||tmpdir(),'LANcade','Dashboard'),protect=windowsKey){
  const file=join(dir,'state.bin')
  let key,wrapped
  return {
    load(){
      if(!existsSync(file))return
      const [encoded,nonce,tag,body]=readFileSync(file,'utf8').split('.').map(x=>Buffer.from(x,'base64'))
      wrapped=encoded
      key=protect(wrapped)
      const cipher=createDecipheriv('aes-256-gcm',key,nonce)
      cipher.setAuthTag(tag)
      return JSON.parse(Buffer.concat([cipher.update(body),cipher.final()]).toString())
    },
    save(state){
      mkdirSync(dir,{recursive:true})
      if(!wrapped){key=randomBytes(32);wrapped=protect(key)}
      const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce)
      const body=Buffer.concat([cipher.update(JSON.stringify(state)),cipher.final()])
      const data=[wrapped,nonce,cipher.getAuthTag(),body].map(x=>x.toString('base64')).join('.')
      const temp=file+'.'+randomBytes(8).toString('hex')
      writeFileSync(temp,data,{flag:'wx',flush:true,mode:0o600})
      renameSync(temp,file)
    }
  }
}
