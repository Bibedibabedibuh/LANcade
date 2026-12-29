import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {partyClients} from './party-clients.mjs'
import {recordings} from '../app/public/triggerfriends/sound-bank.js'
import {localFiles} from '../app/public/galaxy/local-audio.js'
import checkAudio from '../build/check-audio.cjs'
import hashes from '../build/audio-sha256.json' with {type:'json'}

test('The release contains the complete sound banks and both versions of every lobby track',()=>{
  checkAudio(fileURLToPath(new URL('../app/',import.meta.url)))
  assert.equal(recordings.length,175)
  assert.equal(localFiles.length,27)
  for(const name of recordings)assert.ok(hashes['triggerfriends/audio/'+name+'.wav'],name)
  for(const name of localFiles)assert.ok(hashes['galaxy/raptor-local/'+name],name)
  const tracks=Object.keys(hashes).filter(f=>f.startsWith('party-music/')&&!f.endsWith('-jazz.ogg'))
  assert.equal(tracks.length,10)
  for(const name of tracks)assert.ok(hashes[name.replace('.ogg','-jazz.ogg')],name)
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
