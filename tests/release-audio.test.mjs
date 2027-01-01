import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {partyClients} from './party-clients.mjs'
import {recordings} from '../app/public/triggerfriends/sound-bank.js'
import {localFiles} from '../app/public/galaxy/local-audio.js'
import checkAudio from '../build/check-audio.cjs'
import hashes from '../build/audio-sha256.json' with {type:'json'}

test('The release contains the complete sound banks and the Neon Nights playlist',()=>{
  checkAudio(fileURLToPath(new URL('../app/',import.meta.url)))
  assert.equal(recordings.length,175)
  assert.equal(localFiles.length,27)
  for(const name of recordings)assert.ok(hashes['triggerfriends/audio/'+name+'.wav'],name)
  for(const name of localFiles)assert.ok(hashes['galaxy/raptor-local/'+name],name)
  const tracks=Object.keys(hashes).filter(f=>f.startsWith('party-music/'))
  assert.equal(tracks.length,11)
  assert.ok(tracks.every(name=>name.endsWith('.ogg')&&!name.endsWith('-jazz.ogg')))
})

test('All bundled recordings are served intact',async t=>{
  const {url}=await partyClients(t,{exe:process.env.LANCADE_TEST_EXE})
  for(const [name,digest] of Object.entries(hashes)){
    const response=await fetch(new URL('/'+name,url))
    assert.equal(response.status,200,name)
    assert.equal(response.headers.get('content-type'),name.endsWith('.wav')?'audio/wav':'audio/ogg',name)
    assert.equal(createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex'),digest,name)
  }
})

test('Windows serves lossless WebP at existing image URLs and restores text assets',{skip:!process.env.LANCADE_TEST_EXE},async t=>{
  const {readFileSync}=await import('node:fs')
  const {url}=await partyClients(t,{exe:process.env.LANCADE_TEST_EXE})
  for(const name of ['castle/art/structures.png','vectorfall/nature.png','castle/client.js','ceremony.css']){
    const source=readFileSync(new URL('../app/public/'+name,import.meta.url))
    const response=await fetch(new URL('/'+name,url))
    assert.equal(response.status,200,name)
    const data=Buffer.from(await response.arrayBuffer())
    if(response.headers.get('content-type')==='image/webp'){
      assert.equal(data.toString('ascii',8,16),'WEBPVP8L')
      const dimensions=data.readUInt32LE(21)
      assert.equal((dimensions&16383)+1,source.readUInt32BE(16))
      assert.equal(((dimensions>>>14)&16383)+1,source.readUInt32BE(20))
    }else assert.ok(data.equals(source),name)
  }
})
