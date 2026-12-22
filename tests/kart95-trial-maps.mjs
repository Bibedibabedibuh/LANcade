// Run --navigation for both packs first. Compare against the actual 128 x 128
// tile grid in console RAM, then check every imported collision cell.
import assert from 'node:assert/strict'
import {crc32} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {sources,decode,graphics,ptr,names} from '../build/kart95-import.mjs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {setExpansions,course,tracks} from '../app/public/kart95/track.js'

for(const [n,r] of sources(...process.argv.slice(2)).entries()){
  const id=['classic','horizons'][n]
  const {trial_crc}=JSON.parse(readFileSync('out/kart95-snes/courses-'+id+'.json'))
  const dir=process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs'
  setExpansions([parsePack(readFileSync(dir+'/'+id+'.kart95','utf8')).pack])
  assert.equal(trial_crc.length,20)
  for(const [i,t] of names(r).slice(0,20).entries()){
    const raw=decode(decode(r,ptr(r,ptr(r,0x1e749)+3*t.id)))
    assert.equal(crc32(raw),trial_crc[i],t.name)
    const {types,theme}=graphics(r,t.id)
    assert.equal(tracks[i].theme,theme)
    for(const mirror of [false,true]){
      const road=course(i,mirror,'trial')
      for(const [j,key] of raw.entries()){
        const {x,y}=road.world(j%128+.5,(j>>7)+.5)
        assert.equal(road.surface(x,y),types[key],t.name+' cell '+j)
      }
    }
  }
  console.log(id,trial_crc.length,'time trials verified')
}
