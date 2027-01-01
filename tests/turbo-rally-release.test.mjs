import test from 'node:test'
import assert from 'node:assert/strict'
import {partyClients} from './party-clients.mjs'
import {readFileSync,readdirSync} from 'node:fs'
import {join as pathJoin} from 'node:path'
import {inflateSync} from 'node:zlib'
import {raceAtlas} from '../app/games/funtracks/atlas.mjs'
import pack from '../build/turbo-rally.cjs'

test('Turbo Rally contains both native workers and all release data',()=>{
  const {files}=pack.verifyPack()
  assert.equal(files.length,201)
  const data=files.map(([name])=>name).filter(name=>name.startsWith('data/'))
  assert.equal(data.length,37)
  assert.ok(data.every(name=>/\.(MSH|PLC|POS|SRF|TRI)$/.test(name)))
  assert.equal(files.filter(([name])=>name.startsWith('art/')).length,8)
  assert.ok(!files.some(([name])=>name.includes('ignition-')))
  assert.equal(files.filter(([name])=>name.startsWith('sfx/')).length,127)
  assert.equal(files.filter(([name])=>name.startsWith('music/')).length,6)
})

test('Only listed simulation inputs remain and every Retro Mix layer decodes losslessly',()=>{
  const data=pathJoin(pack.root,'data')
  const files=readdirSync(data,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile())
  assert.equal(files.length,37)
  for(let track=0;track<8;track++){
    const bytes=readFileSync(pathJoin(pack.root,'art',track+'.trb'))
    const atlas=raceAtlas(bytes),native=[],local=[]
    for(let offset=1024;offset<bytes.length;){
      const size=bytes.readUInt32LE(offset+8)
      const block=bytes.subarray(offset,offset+12+Math.ceil(size/4)*4)
      assert.equal(inflateSync(block.subarray(12,12+size),{maxOutputLength:262144}).length,262144)
      const id=block.readUInt32LE(0)
      if(id<256)native.push(block)
      else{
        assert.equal(id,256+local.length)
        local.push(block)
      }
      offset+=block.length
    }
    assert.equal(local.length,track===7?37:0)
    // The grid determines first use. Later trap layers must not resend Alpine scenery.
    native.reverse()
    const ids=Buffer.concat(native.map(block=>block.subarray(0,4)))
    assert.deepEqual(atlas.pack(ids,true),Buffer.concat([...native,...local]))
    assert.deepEqual(atlas.pack(ids,false),Buffer.concat(native))
    assert.throws(()=>atlas.pack(Buffer.from([255,255,255,255]),false),/Missing baked/)
  }
})

const exe=process.env.LANCADE_TEST_EXE
test('Windows release delivers race geometry to host and guest',{skip:!exe},async t=>{
  const {join,until}=await partyClients(t,{exe})
  const host=await join('PilotOne',0),guest=await join('PilotTwo',1)
  const game='funtracks',party=host.party
  const room=()=>party.state.active[game]
  party.send({type:'open',game})
  await until(room)
  const a=host.connect(game),b=guest.connect(game)
  await until(()=>room().ready?.players.length===2)
  party.send({type:'readyAll',game,key:room().ready.key})
  await until(()=>room().ready?.all)
  a.send({type:'start',round:0,serial:0})
  await until(()=>a.scene?.length>1024&&b.scene?.length>1024)
  assert.equal(room().phase,'running')
  party.send({type:'close',game})
  await until(()=>!room())
})
