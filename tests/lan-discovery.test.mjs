import test from 'node:test'
import assert from 'node:assert/strict'
import {announcement,lanHost} from '../app/lan-discovery.mjs'
import {tvAddress} from '../app/public/desktop-tv.js'

test('Windows separates party and TV announcements on a connected LAN',()=>{
  const interfaces=[{address:'192.168.1.3',netmask:'255.255.255.128',family:'IPv4',internal:false}]
  for(const tv of [false,true]){
    const tag=tv?'LANcadeTV/1':'LANcade/1'
    const packet=tag+' 8816 1.31.0'
    assert.deepEqual(lanHost('192.168.1.126',packet,interfaces,tv),{host:'192.168.1.126:8816',version:'1.31.0'})
    assert.equal(lanHost('192.168.1.126',packet,interfaces,!tv),null)
    for(const ip of ['192.168.1.128','192.168.2.3','127.0.0.1','203.0.113.1','::1'])
      assert.equal(lanHost(ip,packet,interfaces,tv),null)
    for(const msg of [tag+' 22 1.31.0',tag+' 8787 foo',packet+' extra',packet+'\n'])
      assert.equal(lanHost('192.168.1.126',msg,interfaces,tv),null)
  }
})

test('TV input builds only private spectator links',()=>{
  assert.equal(tvAddress('192.168.1.34'),'http://192.168.1.34:8787/tv')
  assert.equal(tvAddress('http://10.1.2.3:8788/tv/'),'http://10.1.2.3:8788/tv')
  for(const value of ['127.0.0.1','localhost:8787','https://203.0.113.1/tv','10.1.1.1/?spiel=test',
    '192.168.1.10:68000','10.1.1.1/admin','10.1.1.1/tv#other','169.254.1.1','http://name@192.168.1.3/tv'])
    assert.throws(()=>tvAddress(value))
})

test('Named party and TV packets retain the UDP source and support Unicode profile names',()=>{
  const ip='192.168.10.3'
  const interfaces=[{address:'192.168.10.7',netmask:'255.255.255.0',family:'IPv4'}]
  for(const tv of [false,true]){
    const tag=tv?'LANcadeTV/2':'LANcade/2'
    const prefix=tag+' 8787 1.31.0 '
    const url='http://'+ip+':8787/'
    for(const name of ['Mika Müller','李 雷 🚀','A'.repeat(24),'🍕'.repeat(24)]){
      const {data}=announcement(url,'1.31.0',tv,name)
      assert.equal(data,prefix+name)
      assert.ok(Buffer.byteLength(data)<=128)
      assert.deepEqual(lanHost(ip,data,interfaces,tv),{host:ip+':8787',version:'1.31.0',name})
      assert.equal(lanHost(ip,data,interfaces,!tv),null)
      assert.equal(lanHost('192.168.11.3',data,interfaces,tv),null)
    }
    for(const name of ['', ' ', ' Mika','A'.repeat(25),'A\nB','A\u202eB','B\0C','A\ufffdB']){
      assert.equal(lanHost(ip,prefix+name,interfaces,tv),null)
      assert.deepEqual(announcement(url,'1.31.0',tv,name),announcement(url,'1.31.0',tv))
    }
  }
})

test('Legacy LANcade announcements still contain guest port and release only',()=>{
  for(const port of [8787,8788,8816]){
    for(const ip of ['192.168.10.3','10.1.2.3','172.31.0.5']){
      assert.deepEqual(announcement('http://'+ip+':'+port+'/','1.31.0'),
        {address:ip,data:'LANcade/1 '+port+' 1.31.0'})
      assert.deepEqual(announcement('http://'+ip+':'+port+'/','1.31.0',true),
        {address:ip,data:'LANcadeTV/1 '+port+' 1.31.0'})
    }
  }
})

test('No loopback, public, malformed or non-game address is advertised',()=>{
  for(const host of ['', '127.0.0.1:8787','172.32.0.2:8787','192.168.999.10:8787',
    '10.0.0.1:8786','10.0.0.1:8817','example.com:8787','10.0.0.1:8787/?token=secret']){
    assert.equal(announcement('http://'+host+'/','1.31.0'),null)
    assert.equal(announcement('http://'+host+'/','1.31.0',true),null)
  }
  assert.equal(announcement('', '1.31.0'),null)
  assert.equal(announcement('http://192.168.1.2:8787/', '1.31.0\nextra'),null)
})
