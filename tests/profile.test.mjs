import test from 'node:test'
import assert from 'node:assert/strict'
import {portrait,servePortrait,uniqueName} from '../app/profile.mjs'

test('dashboard nicknames keep punctuation, accents and shared names stay distinct',()=>{
  const used=new Set(['Alex','Alex (2)'])
  assert.equal(uniqueName('Alex',n=>used.has(n)),'Alex (3)')
  assert.equal(uniqueName('Ame\u0301lie #1 🎯 – Gast',()=>false),'Amélie #1 🎯 – Gast')
  assert.equal(uniqueName('a'.repeat(64),n=>n==='a'.repeat(64)).length,64)
  assert.equal(uniqueName('   ',()=>false),'Spieler')
})

test('Android profile names also work without String.toWellFormed, including collisions',t=>{
  const descriptor=Object.getOwnPropertyDescriptor(String.prototype,'toWellFormed')
  if(descriptor){
    delete String.prototype.toWellFormed
    t.after(()=>Object.defineProperty(String.prototype,'toWellFormed',descriptor))
  }
  const prefix='A'.repeat(19)
  assert.equal(uniqueName(prefix+'🎯',()=>false,24),prefix+'🎯')
  assert.equal(uniqueName(prefix+'🎯',name=>name===prefix+'🎯',24),prefix+'\uFFFD (2)')
  assert.equal(uniqueName(prefix+'🎯',()=>false,20),prefix+'\uFFFD')
  assert.equal(uniqueName('A\uDFFFZ',()=>false,24),'A\uFFFDZ')
})

test('only URLs in the dashboard avatar directory are accepted',()=>{
  for(const url of [null,'','file:///avatars/a','https://example.org/avatars/a',
    'https://landash.dg-media.com/avatars/../index.php','https://user@landash.dg-media.com/avatars/a',
    'http://landash.dg-media.com/avatars/a'])assert.equal(portrait(url),undefined)
})

const picture=()=>portrait('https://landash.dg-media.com/avatars/face.webp')
function response(){
  return {writeHead(status,headers){this.status=status;this.headers=headers},end(data){this.data=data}}
}

test('avatar requests share a bounded host download without credentials',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,picture().src)
    assert.equal(options.redirect,'error')
    assert.equal(options.headers,undefined)
    return new Response('webp',{headers:{'Content-Type':'image/webp'}})
  })
  const image=picture(),a=response(),b=response()
  await Promise.all([servePortrait(image,{method:'HEAD'},a),servePortrait(image,{method:'GET'},b)])
  assert.equal(fetch.mock.callCount(),1)
  assert.equal(a.data,undefined)
  assert.equal(b.data.toString(),'webp')
  assert.equal(b.headers['Content-Type'],'image/webp')
  assert.ok(!image.path.includes('face.webp'))
})

test('unavailable, non-image and oversized avatars fail without serving their contents',async t=>{
  const fetch=t.mock.method(globalThis,'fetch')
  for(const headers of [{'Content-Type':'text/html'},{'Content-Type':'image/png','Content-Length':'9000000'},null]){
    fetch.mock.mockImplementation(async ()=>{
      if(!headers)throw Error('offline')
      return new Response('ignored',{headers})
    })
    const res=response()
    await servePortrait(picture(),{method:'GET'},res)
    assert.equal(res.status,404)
    assert.equal(res.data,undefined)
  }
})
