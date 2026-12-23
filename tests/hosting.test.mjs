import test from 'node:test'
import assert from 'node:assert/strict'
import {hostingConfig,publicIPv4} from '../app/hosting.mjs'

test('LAN clears the external host and internet modes validate and normalize the address',()=>{
  assert.deepEqual(hostingConfig('lan','203.0.113.8'),{mode:'lan',externalHost:''})
  for(const mode of ['internet','both']){
    assert.deepEqual(hostingConfig(mode,'https://203.0.113.8:443/'),{mode,externalHost:'203.0.113.8'})
    assert.equal(hostingConfig(mode,'203.0.113.8:8443').externalHost,'203.0.113.8:8443')
    for(const value of ['','192.168.1.1','127.0.0.1','http://203.0.113.8','203.0.113.8:0'])
      assert.throws(()=>hostingConfig(mode,value))
  }
  assert.throws(()=>hostingConfig('invalid','203.0.113.8'))
})

test('IPv4 lookup uses a fixed endpoint and accepts only a bare public IPv4',async()=>{
  const lookup=ip=>publicIPv4(async(url,options)=>{
    assert.equal(url,'https://api.ipify.org?format=json')
    assert.equal(options.redirect,'error')
    assert(options.signal instanceof AbortSignal)
    return Response.json({ip})
  })
  assert.equal(await lookup('203.0.113.8'),'203.0.113.8')
  for(const ip of [null,'','127.0.0.1','10.0.0.1','::1','203.0.113.8:443','https://203.0.113.8/'])
    await assert.rejects(lookup(ip))
  await assert.rejects(publicIPv4(async()=>new Response('offline',{status:503})))
  await assert.rejects(publicIPv4(async()=>new Response('invalid')))
})
