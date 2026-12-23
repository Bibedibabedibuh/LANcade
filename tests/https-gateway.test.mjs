import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import tls from 'node:tls'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import {createPublicKey,createHash,verify} from 'node:crypto'
import {issueCertificate,proveAddress,proveTls,newKey,ipRequest} from '../app/acme.mjs'
import {certificateProvider,httpsGateway} from '../app/https-gateway.mjs'

const ip='203.0.113.8'
const openssl=process.env.LANCADE_TEST_OPENSSL
const run=(args,input)=>execFileSync(openssl,args,{input,windowsHide:true,stdio:['pipe','pipe','pipe']}).toString()

test('TLS-ALPN-01 serves the IP proof only for the validation handshake before issuance',async()=>{
  const proof='token.thumbprint'
  const connect=async(listener,name='8.113.0.203.in-addr.arpa',protocol='acme-tls/1')=>{
    const client=tls.connect({host:'127.0.0.1',port:listener.address().port,servername:name,ALPNProtocols:[protocol],rejectUnauthorized:false})
    try{
      await once(client,'secureConnect')
      assert.equal(client.alpnProtocol,protocol)
      const leaf=client.getPeerX509Certificate()
      assert.equal(leaf.checkIP(ip),ip)
      assert.equal(leaf.raw.includes(createHash('sha256').update(proof).digest()),protocol==='acme-tls/1')
    }finally{client.destroy()}
  }
  const gateway=httpsGateway(http.createServer(),{bind:'127.0.0.1',provide:async(address,signal,renew,listener)=>{
    assert(listener)
    await proveTls(listener,ip,proof,async()=>{
      await connect(listener)
      await assert.rejects(connect(listener,'wrong.invalid'))
    })
    throw Error('End of mock challenge')
  }})
  try{
    await assert.rejects(gateway.start(ip+':0'),/End of mock challenge/)
  }finally{gateway.close()}
})

test('HTTP-01 serves just the expected token and IP, then releases the socket',async()=>{
  let url
  await proveAddress(ip,'example','proof',async port=>{
    url='http://127.0.0.1:'+port+'/.well-known/acme-challenge/example'
    function get(path,host){
      return new Promise((resolve,reject)=>{
        http.get(path,{headers:{Host:host}},res=>{
          let text=''
          res.on('data',d=>text+=d)
          res.on('end',()=>resolve([res.statusCode,text]))
        }).on('error',reject)
      })
    }
    assert.deepEqual(await get(url,ip),[200,'proof'])
    assert.deepEqual(await get(url,'localhost'),[404,''])
    assert.deepEqual(await get(url+'x',ip),[404,''])
  },0,'127.0.0.1')
  await assert.rejects(fetch(url))
})

for(const method of ['http-01','tls-alpn-01'])test('ACME shortlived order, nonce retry, '+method+' and signed IP CSR',async()=>{
  const origin='https://acme-v02.api.letsencrypt.org',account=newKey()
  const tlsListener=method==='tls-alpn-01'?{}:undefined
  let n=0,validated=false,challenge=false,csr
  const decode=s=>JSON.parse(Buffer.from(s,'base64url'))
  const request=async(url,options)=>{
    const path=new URL(url).pathname
    const headers={'replay-nonce':'nonce'+(n+1)}
    if(path==='/directory')return Response.json({meta:{profiles:{shortlived:'ok'}},newAccount:origin+'/account',
      newNonce:origin+'/nonce',newOrder:origin+'/order'})
    if(path==='/nonce')return new Response(null,{headers:{'replay-nonce':'nonce0'}})
    const jws=JSON.parse(options.body),head=decode(jws.protected)
    assert.equal(head.url,url)
    assert.equal(head.nonce,'nonce'+n++)
    assert(verify('sha256',Buffer.from(jws.protected+'.'+jws.payload),
      {key:createPublicKey(account),dsaEncoding:'ieee-p1363'},Buffer.from(jws.signature,'base64url')))
    if(n===1)return Response.json({type:'urn:ietf:params:acme:error:badNonce'},{status:400,headers})
    if(path==='/account'){
      assert(head.jwk&&decode(jws.payload).termsOfServiceAgreed)
      return Response.json({},{headers:{...headers,location:origin+'/account/1'}})
    }
    assert.equal(head.kid,origin+'/account/1')
    if(path==='/order'){
      assert.deepEqual(decode(jws.payload),{identifiers:[{type:'ip',value:ip}],profile:'shortlived'})
      return Response.json({authorizations:[origin+'/auth'],finalize:origin+'/finalize'},{headers:{...headers,location:origin+'/order/1'}})
    }
    if(path==='/auth')return Response.json({identifier:{type:'ip',value:ip},status:validated?'valid':'pending',
      challenges:[{type:method,token:'1234567890123456789012',url:origin+'/validate'}]},{headers})
    if(path==='/validate'){
      if(tlsListener)assert.equal(tlsListener.validation.name,'8.113.0.203.in-addr.arpa')
      else assert(challenge)
      validated=true
      return Response.json({},{headers})
    }
    if(path==='/order/1')return Response.json({status:csr?'valid':'ready',certificate:origin+'/cert'},{headers})
    if(path==='/finalize'){
      csr=Buffer.from(decode(jws.payload).csr,'base64url')
      return Response.json({},{headers})
    }
    assert.equal(path,'/cert')
    return new Response('chain',{headers})
  }
  const result=await issueCertificate(ip,account,new AbortController().signal,{request,tlsListener,challenge:async(address,token,proof,authorize)=>{
    assert.equal(ip,address)
    assert(proof.startsWith(token+'.'))
    challenge=true
    await authorize()
  }})
  assert.equal(result.cert,'chain')
  assert.equal(tlsListener?.validation,undefined)
  assert(validated&&csr.length>100)
  if(openssl){
    const text=run(['req','-inform','DER','-verify','-text','-noout'],csr)
    assert(text.includes('IP Address:'+ip))
    assert.equal(run(['req','-inform','DER','-pubkey','-noout'],csr).trim(),createPublicKey(result.key).export({format:'pem',type:'spki'}).trim())
  }
  assert.throws(()=>ipRequest('not-an-ip',account))
})

test('cache reuse and renewal without dropping the HTTPS listener',{skip:!openssl},async()=>{
  const pem=run(['req','-new','-newkey','rsa:2048','-x509','-nodes','-keyout','-','-out','-','-days','1',
    '-subj','/CN='+ip,'-addext','subjectAltName=IP:'+ip])
  let saved,issued=0
  const provider=certificateProvider({load:()=>saved,save:d=>saved=d},async()=>{
    issued++
    return {key:pem,cert:pem.slice(pem.indexOf('-----BEGIN CERTIFICATE-----'))}
  })
  await provider(ip,new AbortController().signal)
  const gateway=httpsGateway(http.createServer(),{bind:'127.0.0.1',provide:async(address,signal,renew,listener)=>{
    if(renew)await proveTls(listener,ip,'renewal.token',async()=>{
      for(const protocol of ['acme-tls/1','http/1.1']){
        const client=tls.connect({host:'127.0.0.1',port:listener.address().port,servername:'8.113.0.203.in-addr.arpa',ALPNProtocols:[protocol],rejectUnauthorized:false})
        try{
          await once(client,'secureConnect')
          assert.equal(client.alpnProtocol,protocol)
          assert.equal(client.getPeerX509Certificate().raw.includes(createHash('sha256').update('renewal.token').digest()),protocol==='acme-tls/1')
        }finally{client.destroy()}
      }
    })
    return provider(address,signal,renew,listener)
  }})
  try{
    await gateway.start(ip+':0')
    assert.equal(issued,1)
    const {listener}=gateway.active
    gateway.active.renewAt=0
    await gateway.maintain()
    assert.equal(issued,2)
    assert.equal(gateway.active.listener,listener)
    assert(listener.listening)
    gateway.active.expires=0
    await gateway.maintain()
    assert(!listener.listening)
  }finally{gateway.close()}
})
