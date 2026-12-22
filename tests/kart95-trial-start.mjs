import assert from 'node:assert/strict'
import {advanceSchool} from '../app/games/kart95/fish.mjs'

// Legacy --camera, --navigation and --fish use choose_course() + 412
// menu frames. These are the measured $0038 clocks on the four maps.
// Advance the actual school from green, without injecting any fish positions.
export function alignTrialStart(r,clock){
  if(!r.fish||r.settings.mode!=='trial')return
  const pack=r.road.art.key.startsWith('horizons/')?'horizons':'classic'
  const measured=({classic:{10:392,16:387},horizons:{4:378,11:378}})[pack][r.settings.track]
  clock??=measured
  assert.ok(Number.isInteger(clock)&&clock>=337)
  for(const p of r.players)p.guideClock=clock
  for(let n=337;n<clock;n++)advanceSchool(r.fish)
  if(clock===measured){
    const {seed,initial}=r.road.art.fish
    assert.equal(r.fish.seed,seed)
    assert.deepEqual(r.fish.objects.map(o=>[o.x,o.y,o.z,o.dx,o.dy,o.dz]),initial.map(o=>o.slice(0,6)))
  }
}
