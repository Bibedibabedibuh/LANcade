import test from 'node:test'
import assert from 'node:assert/strict'
import {partyAddress} from '../app/public/invite-address.js'

test('LAN links preserve game and port, with 8787 as the default',()=>{
  assert.equal(partyAddress('192.168.0.4').href,'http://192.168.0.4:8787/')
  assert.equal(partyAddress('http://172.31.0.2:8792/?spiel=kickring').search,'?spiel=kickring')
  assert.equal(partyAddress('10.0.0.3:8792').port,'8792')
})

test('external links require HTTPS and host settings take only an address',()=>{
  assert.equal(partyAddress('203.0.113.8:443',true).href,'https://203.0.113.8/')
  assert.equal(partyAddress('https://203.0.113.8:8443/',true).host,'203.0.113.8:8443')
  assert.equal(partyAddress('203.0.113.8/?spiel=galaxy').href,'https://203.0.113.8/?spiel=galaxy')
  for(const s of ['10.0.0.1','172.16.0.1','192.168.1.2','169.254.1.1','203.0.113.8/?spiel=galaxy'])
    assert.throws(()=>partyAddress(s,true),s)
})

test('reject invalid, insecure and ambiguous invitation addresses',()=>{
  for(const s of ['','127.0.0.1','0.0.0.0','224.0.0.1','100.64.1.1','256.0.0.1','010.0.0.1',
    '203.0.113.8:0','203.0.113.8:65536','http://203.0.113.8','https://user@203.0.113.8',
    '203.0.113.8/path','203.0.113.8/#hash','example.org','javascript:alert(1)'])
    assert.throws(()=>partyAddress(s),s)
})
