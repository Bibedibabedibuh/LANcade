import https from 'node:https'
import {once} from 'node:events'
import {createPrivateKey,X509Certificate} from 'node:crypto'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {dashboardStore} from './dashboard-store.mjs'
import {issueCertificate,newKey} from './acme.mjs'

function inspect(pair,ip){
  const leaf=new X509Certificate(pair.cert)
  if(!leaf.checkIP(ip)||!leaf.checkPrivateKey(createPrivateKey(pair.key))||leaf.validFromDate>Date.now()||leaf.validToDate<=Date.now())
    throw Error('Invalid certificate')
  const expires=+leaf.validToDate
  return {expires,renewAt:expires-(expires-leaf.validFromDate)/2}
}

// Separate encrypted file. The same Windows per-user key protection as the dashboard.
export function certificateProvider(store=dashboardStore(join(process.env.LOCALAPPDATA||homedir(),'LANcade','HTTPS')),issue=issueCertificate){
  return async(ip,signal,renew=false,listener)=>{
    const data=store.load()||{}
    if(!renew&&data.ip===ip&&data.pair){
      try{
        inspect(data.pair,ip)
        return data.pair
      }catch{ /* expired or unusable */ }
    }
    if(!data.account){
      data.account=newKey()
      store.save(data)
    }
    const tlsListener=listener?.address()?.port===443?listener:undefined
    const pair=await issue(ip,data.account,signal,{tlsListener})
    signal.throwIfAborted()
    inspect(pair,ip)
    store.save({account:data.account,ip,pair})
    return pair
  }
}

function stop(listener){
  if(!listener)return
  listener.close()
  listener.closeAllConnections()
}

// Terminate TLS in-process and dispatch directly to the LANcade request and
// upgrade handlers. No forwarded client headers or configurable upstream.
export function httpsGateway(app,{provide=certificateProvider(),bind='0.0.0.0',notify=()=>{},expired=()=>{}}={}){
  let active,pending,renewal
  function close(){
    pending?.abort()
    renewal?.abort()
    stop(active?.listener)
    active=null
  }
  async function maintain(){
    if(!active)return
    const current=active
    if(current.expires<=Date.now()){
      close()
      expired()
      return
    }
    if(pending||renewal||current.renewAt>Date.now())return
    renewal=new AbortController()
    try{
      const pair=await provide(current.ip,renewal.signal,true,current.listener)
      if(active!==current||renewal.signal.aborted)return
      const validity=inspect(pair,current.ip)
      current.listener.setSecureContext(pair)
      Object.assign(current,validity,{warning:false})
    }catch{
      current.warning=true
      current.renewAt=Date.now()+3600000
    }finally{
      renewal=null
      notify()
    }
  }
  setInterval(maintain,60000).unref()
  async function start(host){
    if(pending||renewal)throw Object.assign(Error('Busy'),{code:'BUSY'})
    if(active?.host===host)return
    const {hostname:ip,port}=new URL('https://'+host)
    const number=Number(port||443)
    const reuse=active?.port===number
    const listener=reuse?active.listener:https.createServer({
      minVersion:'TLSv1.2',handshakeTimeout:8000,headersTimeout:10000,requestTimeout:12000,
      ALPNCallback({servername,protocols}){
        const check=listener.validation
        if(check&&typeof servername==='string'&&servername.toLowerCase().replace(/\.$/,'')===check.name&&protocols.length===1&&protocols[0]==='acme-tls/1'){
          this.setKeyCert(check.context)
          return 'acme-tls/1'
        }
        return protocols.includes('http/1.1')?'http/1.1':undefined
      }
    })
    const controller=pending=new AbortController()
    const {signal}=controller
    try{
      if(!reuse){
        listener.maxConnections=256
        listener.prependListener('secureConnection',socket=>{
          if(socket.alpnProtocol==='acme-tls/1')socket.end()
        })
        listener.on('request',(req,res)=>app.emit('request',req,res))
        listener.on('upgrade',(req,socket,head)=>app.emit('upgrade',req,socket,head))
        listener.listen(number,bind)
        await once(listener,'listening',{signal})
      }
      const pair=await provide(ip,signal,false,listener)
      signal.throwIfAborted()
      const validity=inspect(pair,ip)
      listener.setSecureContext(pair)
      if(!reuse)stop(active?.listener)
      active={host,ip,port:number,listener,...validity}
    }catch(error){
      if(!reuse)stop(listener)
      throw error
    }finally{pending=null}
  }
  return {start,close,maintain,get active(){return active}}
}
