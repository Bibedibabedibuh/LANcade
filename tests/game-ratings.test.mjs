import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {gameRatings} from '../app/game-ratings.mjs'

const a={name:'Alex',device:'device-a'}
const b={name:'Sam',device:'device-b'}

test('one valid vote per LANdash profile, no individual votes disclosed',()=>{
  const ratings=gameRatings()
  const a=person('alex'),b={...person('sam'),name:'Sam'}
  for(const stars of [0,6,2.5,'3',null,true,NaN])assert.equal(ratings.vote('panic',a,stars),false)
  assert.equal(ratings.result('panic',a).average,null)
  assert(ratings.vote('panic',a,5))
  assert(!ratings.vote('panic',a,5))
  assert(ratings.vote('panic',b,2))
  assert.equal(ratings.result('panic',b).average,3.5)
  assert(ratings.vote('panic',{...b,name:'Robin'},3))
  assert.deepEqual(ratings.result('panic',a),{
    type:'gameRating',game:'panic',mine:5,average:4,count:2,names:['Alex','Robin'],temporary:false,canRate:true,pending:true
  })
  assert.equal(ratings.result('galopp',a).mine,null)
})

test('profile votes persist, local users cannot vote and legacy guest votes no longer count',t=>{
  const dir=mkdtempSync(join(tmpdir(),'lancade-ratings-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'ratings.json')
  writeFileSync(file,JSON.stringify({rohrkrepierer:[['a'.repeat(64),{name:'Guest',stars:4}]]}))
  const ratings=gameRatings(dir)
  const linked={...b,dashboardProfile:{profileId:'synthetic-profile'}}
  assert.equal(ratings.vote('rohrkrepierer',a,4),false)
  ratings.vote('rohrkrepierer',linked,1)
  const fresh=gameRatings(dir)
  const otherDevice={...linked,device:'device-c'}
  assert.equal(fresh.result('rohrkrepierer',otherDevice).mine,1)
  assert.equal(fresh.result('rohrkrepierer',a).mine,null)
  assert.deepEqual(fresh.result('rohrkrepierer',a).names,[])
  assert.deepEqual(fresh.result('rohrkrepierer',linked).names,['Sam'])
  fresh.vote('rohrkrepierer',otherDevice,5)
  assert.equal(fresh.result('rohrkrepierer',a).average,5)
  assert.match(readFileSync(file,'utf8'),/Guest/)
  assert.doesNotMatch(readFileSync(join(dir,'ratings.json'),'utf8'),/synthetic-profile|device-/)
})

const allowed=new Set(['panic','galopp'])
const person=profileId=>({...a,dashboardProfile:{profileId}})
const ratingId='c'.repeat(32)
test('LANdash restores a vote across new hosts, rotated links and changed nicknames',async()=>{
  const votes={}
  const request=async data=>{
    if(data.action==='rateGame'){
      assert.deepEqual(Object.keys(data).sort(),['action','game','stars'])
      votes[data.game]=data.stars
    }else assert.deepEqual(data,{action:'ratings'})
    return {ratingId,votes:{...votes}}
  }
  const host=gameRatings(),other=gameRatings()
  const player=person('original')
  const again={...person('renewed'),name:'Robin',device:'another'}
  assert.deepEqual(host.summary('panic'),{average:null,count:0})
  host.vote('panic',player,5)
  await host.synchronize(player,request,allowed,()=>{})
  assert.deepEqual(votes,{panic:5})
  await other.synchronize(again,request,allowed,()=>{})
  assert.equal(other.result('panic',again).mine,5)
  other.vote('panic',again,2)
  await other.synchronize(again,request,allowed,()=>{})
  await host.synchronize(again,request,allowed,()=>{})
  assert.deepEqual(host.summary('panic'),{average:2,count:1})
  assert.deepEqual(host.result('panic',again).names,['Robin'])
  assert.equal(host.result('panic',a).mine,null)
})

test('pending votes survive restart, a later click wins while sending',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ratings-outbox-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const player=person('linked')
  const first=gameRatings(dir)
  await first.synchronize(player,async()=>({ratingId,votes:{panic:1}}),allowed,()=>{})
  first.vote('panic',player,3)
  await first.synchronize(player,async()=>{throw Error('offline')},allowed,()=>{})
  assert(first.result('panic',player).pending)
  const next=gameRatings(dir),writes=[]
  assert.equal(next.result('panic',player).mine,3)
  await next.synchronize(player,async data=>{
    if(data.action==='ratings')return {ratingId,votes:{panic:1}}
    writes.push(data.stars)
    if(data.stars===3)next.vote('panic',player,4)
    return {ratingId,votes:{panic:data.stars}}
  },allowed,()=>{})
  assert.deepEqual(writes,[3,4])
  assert(!next.result('panic',player).pending)
  assert.deepEqual(next.summary('panic'),{average:4,count:1})
  assert.doesNotMatch(readFileSync(join(dir,'ratings.json'),'utf8'),/linked|cccccccc/)
})

test('an old login response cannot populate another account',async()=>{
  const host=gameRatings(),player=person('one')
  const sync=host.synchronize(player,async()=>({ratingId,votes:{panic:4}}),allowed,()=>{})
  player.dashboardProfile={profileId:'two'}
  await sync
  assert.deepEqual(host.summary('panic'),{average:null,count:0})
})

test('global averages are independent of guests, personal imports and pending edits',async()=>{
  const host=gameRatings()
  const player=person('one')
  host.vote('panic',b,1)
  await host.synchronize(player,async()=>({ratingId,votes:{panic:4}}),allowed,()=>{})
  const changes=[]
  const remote={games:{panic:{sum:9,count:2,names:['Robin','Sam']},galopp:{sum:0,count:0,names:[]}}}
  await host.refresh(async data=>{
    assert.deepEqual(data,{action:'ratingSummary'})
    return remote
  },allowed,id=>changes.push(id),true)
  assert.deepEqual(changes,['panic','galopp'])
  assert.deepEqual(host.summary('panic'),{average:4.5,count:2,global:true,cached:false})
  assert.deepEqual(host.result('panic',a,false).names,[])
  assert.equal(host.card('panic',false).names,undefined)
  assert.deepEqual(host.card('panic',true).names,['Robin','Sam'])
  assert.deepEqual(host.result('panic',player).names,['Robin','Sam'])
  assert.equal(host.result('panic',b).canRate,false)
  host.vote('galopp',b,5)
  assert.equal(host.summary('galopp').count,0)
  host.vote('panic',player,2)
  assert.equal(host.result('panic',player).mine,2)
  assert.equal(host.summary('panic').average,4.5)
  let saved=0
  await host.synchronize(player,async()=>({ratingId,votes:{panic:2}}),allowed,()=>{},()=>saved++)
  assert.equal(saved,1)
  remote.games.panic={sum:7,count:2,names:['Robin','Sam']}
  await host.refresh(async()=>remote,allowed,id=>changes.push(id),true)
  assert.deepEqual(changes,['panic','galopp','panic'])
  assert.equal(host.summary('panic').average,3.5)
})

test('only a complete valid snapshot replaces the offline cache, which never contains names',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ratings-summary-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const host=gameRatings(dir)
  const games={panic:{sum:12,count:3,names:['Robin','Sam','Alex']},galopp:{sum:0,count:0,names:[]}}
  await host.refresh(async()=>({games}),allowed,()=>{},true)
  assert.doesNotMatch(readFileSync(join(dir,'rating-summary.json'),'utf8'),/Robin|Sam|Alex|names/)
  const next=gameRatings(dir)
  for(const payload of [{},{games:{panic:{sum:3,count:1}}},{games:{...games,panic:{sum:11,count:2}}}]){
    await next.refresh(async()=>payload,allowed,()=>{})
    assert.deepEqual(next.summary('panic'),{average:4,count:3,global:true,cached:true})
    assert.deepEqual(next.result('panic',a).names,[])
  }
  await next.refresh(async()=>({games}),allowed,()=>{})
  assert.equal(next.summary('panic').cached,false)
  await next.refresh(async()=>{throw Error('offline')},allowed,()=>{})
  assert.deepEqual(next.summary('panic'),{average:4,count:3,global:true,cached:true})
})

test('a late startup response cannot overwrite a post-vote refresh',async()=>{
  const host=gameRatings()
  const snapshot=sum=>({games:{panic:{sum,count:1},galopp:{sum:0,count:0}}})
  let complete
  const slow=host.refresh(()=>new Promise(resolve=>{complete=resolve}),allowed,()=>{})
  await host.refresh(async()=>snapshot(5),allowed,()=>{})
  complete(snapshot(1))
  await slow
  assert.equal(host.summary('panic').average,5)
})
