import http from 'node:http'
import {once} from 'node:events'
import {createHash,createPrivateKey,createPublicKey,generateKeyPairSync,randomBytes,sign} from 'node:crypto'
import {createSecureContext} from 'node:tls'
import {setTimeout as delay} from 'node:timers/promises'
import {isIPv4} from 'node:net'

const origin='https://acme-v02.api.letsencrypt.org'
const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url')
export function newKey(){
  return generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'pem',type:'pkcs8'})
}

// DER for the two fixed P-256 structures below. Signing is handled by OpenSSL.
const hex=value=>Buffer.from(value,'hex')
function der(tag,...parts){
  const body=Buffer.concat(parts),n=body.length
  if(n>65535)throw Error('DER length')
  return Buffer.concat([Buffer.from(n<128?[tag,n]:n<256?[tag,129,n]:[tag,130,n>>8,n&255]),body])
}
const seq=(...values)=>der(48,...values)
const algorithm=seq(hex('06082a8648ce3d040302'))
const spki=key=>createPublicKey(key).export({format:'der',type:'spki'})
const signed=(info,key)=>seq(info,algorithm,der(3,hex('00'),sign('sha256',info,key)))
function ipExtension(ip){
  if(!isIPv4(ip))throw Error('IPv4')
  const names=seq(der(135,Buffer.from(ip.split('.').map(Number))))
  return seq(hex('0603551d11'),hex('0101ff'),der(4,names))
}
// PKCS#10 with empty subject and one critical subjectAltName (RFC 8738).
export function ipRequest(ip,key){
  const attrs=der(160,seq(hex('06092a864886f70d01090e'),der(49,seq(ipExtension(ip)))))
  return signed(seq(hex('020100'),seq(),spki(key),attrs),key)
}

// RFC 8737/8738. The temporary certificate is only for the CA's dedicated
// acme-tls/1 handshake. Normal HTTPS clients never use this context.
export async function proveTls(listener,ip,proof,validate){
  const key=newKey()
  const name=seq(der(49,seq(hex('0603550403'),der(12,Buffer.from(ip)))))
  const time=offset=>der(23,Buffer.from(new Date(Date.now()+offset).toISOString().slice(2,19).replace(/\D/g,'')+'Z'))
  const digest=createHash('sha256').update(proof).digest()
  const identifier=seq(hex('06082b0601050507011f'),hex('0101ff'),der(4,der(4,digest)))
  const extensions=der(163,seq(ipExtension(ip),identifier))
  const body=seq(hex('a003020102'),der(2,hex('01'),randomBytes(15)),algorithm,name,
    seq(time(-300000),time(3600000)),name,spki(key),extensions)
  const cert='-----BEGIN CERTIFICATE-----\n'+signed(body,key).toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----'
  listener.validation={name:ip.split('.').reverse().join('.')+'.in-addr.arpa',context:createSecureContext({key,cert})}
  try{return await validate()}finally{delete listener.validation}
}

// This listener never serves the lobby. It exists only during HTTP-01.
export async function proveAddress(ip,token,proof,validate,port=80,host='0.0.0.0'){
  const listener=http.createServer({requestTimeout:8000,headersTimeout:5000},(req,res)=>{
    if(req.method!=='GET'||![ip,ip+':80'].includes(req.headers.host)||
      req.url!=='/.well-known/acme-challenge/'+token)return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'})
    res.end(proof)
  })
  listener.maxConnections=32
  try{
    listener.listen(port,host)
    await once(listener,'listening')
    return await validate(listener.address().port)
  }finally{
    listener.close()
    listener.closeAllConnections()
  }
}

// ACME v2. Only follow resource URLs belonging to the configured CA.
export async function issueCertificate(ip,accountKey,abort,{request=fetch,challenge=proveAddress,wait=delay,tlsListener}={}){
  const signal=AbortSignal.any([abort,AbortSignal.timeout(120000)])
  const key=createPrivateKey(accountKey)
  const {crv,kty,x,y}=createPublicKey(key).export({format:'jwk'})
  const jwk={crv,kty,x,y}
  const thumbprint=createHash('sha256').update(JSON.stringify(jwk)).digest('base64url')
  let nonce,kid
  async function send(url,options){
    if(new URL(url).origin!==origin)throw Error('ACME origin')
    const response=await request(url,{...options,signal,redirect:'error'})
    nonce=response.headers.get('replay-nonce')
    return response
  }
  const directory=await (await send(origin+'/directory')).json()
  if(!directory.meta?.profiles?.shortlived)throw Error('ACME profile')
  async function post(url,body,retry=true){
    if(!nonce)await send(directory.newNonce,{method:'HEAD'})
    if(!nonce)throw Error('ACME nonce')
    const header=encode({alg:'ES256',nonce,url,...(kid?{kid}:{jwk})})
    const payload=body===undefined?'':encode(body)
    const signature=sign('sha256',Buffer.from(header+'.'+payload),{key,dsaEncoding:'ieee-p1363'}).toString('base64url')
    const response=await send(url,{method:'POST',headers:{'Content-Type':'application/jose+json'},
      body:JSON.stringify({protected:header,payload,signature})})
    if(response.ok)return response
    const problem=await response.json()
    if(retry&&problem.type?.endsWith(':badNonce'))return post(url,body,false)
    throw Object.assign(Error('ACME'),{code:response.status===429?'RATE_LIMIT':'ACME'})
  }
  async function poll(url,goal){
    while(true){
      const response=await post(url)
      const state=await response.json()
      if(state.status===goal||state.status==='valid')return state
      if(!['processing','pending','ready'].includes(state.status))throw Error('ACME validation')
      await wait(Math.max(2,Number(response.headers.get('retry-after'))||2)*1000,undefined,{signal})
    }
  }
  const account=await post(directory.newAccount,{termsOfServiceAgreed:true})
  kid=account.headers.get('location')
  if(!kid)throw Error('ACME account')
  await account.arrayBuffer()
  const orderResponse=await post(directory.newOrder,{identifiers:[{type:'ip',value:ip}],profile:'shortlived'})
  const url=orderResponse.headers.get('location')
  const order=await orderResponse.json()
  for(const authUrl of order.authorizations){
    const auth=await (await post(authUrl)).json()
    if(auth.identifier?.type!=='ip'||auth.identifier.value!==ip)throw Error('ACME identifier')
    if(auth.status==='valid')continue
    const method=auth.challenges.find(c=>c.type===(tlsListener?'tls-alpn-01':'http-01'))
    if(!/^[a-zA-Z0-9_-]{20,256}$/.test(method?.token||''))throw Error('ACME challenge')
    const proof=method.token+'.'+thumbprint
    const validate=async()=>{
      await (await post(method.url,{})).arrayBuffer()
      await poll(authUrl,'valid')
    }
    if(tlsListener)await proveTls(tlsListener,ip,proof,validate)
    else await challenge(ip,method.token,proof,validate)
  }
  await poll(url,'ready')
  const leaf=newKey()
  await (await post(order.finalize,{csr:ipRequest(ip,leaf).toString('base64url')})).arrayBuffer()
  const ready=await poll(url,'valid')
  return {key:leaf,cert:await (await post(ready.certificate)).text()}
}
