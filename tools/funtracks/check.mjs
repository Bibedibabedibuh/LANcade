// Explicit opt-in checks for a locally prepared installation. Never run as part of packaging.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {preview} from './report.mjs'

const root = fileURLToPath(new URL('../../out/funtracks/', import.meta.url))
const source = process.env.FT_SOURCE || fileURLToPath(new URL('../../Privatarchiv/Quellen/FUNTRACKS-SRC', import.meta.url))
const play = join(root, 'play')
const release = join(play, 'FunTracks.exe')
const dev = join(root, 'build/engine/Release/fun_tracks_recomp.exe')
const read = path => readFileSync(path, 'utf8').trim().split(/\r?\n/)
const run = mkdtempSync(join(root, 'test-'))
console.log(run)

async function drive(exe, scenario, env = {}) {
  const cwd = join(run, scenario.split('/').at(-1))
  mkdirSync(cwd)
  // Only link the private data copies, never the originals or the player's save files.
  for (const name of ['BLEIFUSSFUN.CUE','BLEIFUSSFUN.BIN','dxcompiler.dll','dxil.dll']) {
    linkSync(join(play, name), join(cwd, name))
  }
  writeFileSync(join(cwd, 'fun_tracks_recomp.ini'), 'check_updates=no\nengine=software\nlanguage=de\n')
  let script = join(source, scenario + '.txt')
  if (scenario.startsWith('tools/net/')) {
    // Both clients confirm the track on this disc. Give the guest time to join.
    let lines = read(script).filter(line => /^\d/.test(line))
    if (scenario.endsWith('host_race')) {
      lines = lines.filter(line => !/^(1000|1004|1100|1104) (press|release)/.test(line))
      lines.push('1350 press RETURN','1354 release RETURN','1550 press RETURN','1554 release RETURN')
    } else lines.push('860 press RETURN','864 release RETURN')
    script = join(cwd,'network.txt')
    writeFileSync(script, lines.sort((a,b) => parseInt(a) - parseInt(b)).join('\n')+'\n')
  }
  const child = spawn(exe, [], {cwd, windowsHide:true, timeout:120000, env:{
    ...process.env, FT_HARNESS_OUTPUT:cwd, FT_HARNESS_SCRIPT:script, ...env
  }})
  const [code, signal] = await once(child, 'close')
  assert.equal(code, 0, scenario + ' failed: ' + (signal || code))
  const frames = read(join(cwd, 'trace.txt')).filter(line => line.startsWith('frame '))
  const end = Number(read(script).find(line => /^\d+ end/.test(line)).split(' ')[0])
  assert.ok(Number(frames.at(-1)?.split(' ')[3]) >= end - 2, 'Incomplete trace')
  const active = frames.filter(line => / race (?!0000000000000000)\w+ cars [2-6] /.test(line))
  assert.ok(active.length > 200, 'Race did not start: ' + scenario)
  console.log(scenario, frames.length, 'frames,', active.length, 'race frames')
  return {cwd, frames}
}

switch (process.argv[2]) {
  case '3d': {
    await drive(release, 'tests/harness/scenarios/single_race', {
      FT_RENDER_ENGINE:'webgpu', FT_RENDER_3D:'1', FT_WINDOW_SIZE:'1280x720', FT_RENDER_SCREENSHOT:run
    })
    assert.ok(readdirSync(run).some(name => /^screen_00[1-9]\d{3}\.bmp$/.test(name)), 'Missing 3D captures')
    break
  }
  case 'start': {
    const {frames} = await drive(release, 'tests/harness/scenarios/single_race')
    const baseline = read(join(source, 'tests/harness/baselines/single_race.txt')).slice(1)
    assert.equal(frames.length, baseline.length)
    // German CD and reference menus differ. Compare clock, car count and all coordinates.
    frames.forEach((frame,i) => assert.equal(frame.split(' race ')[1], baseline[i].split(' race ')[1]))
    break
  }
  case 'lan': {
    const [host,guest] = await Promise.all([
      drive(release, 'tools/net/scenarios/host_race', {FT_NET_MOTION_LOG:'1'}),
      delay(150).then(() => drive(release, 'tools/net/scenarios/guest_race', {FT_NET_MOTION_LOG:'1'}))
    ])
    for (const {cwd} of [host,guest]) {
      const positions = read(join(cwd,'motion.txt')).filter(line => line.startsWith('1 '))
      assert.ok(new Set(positions).size > 100, 'Missing remote motion')
    }
    break
  }
  case 'finish': {
    const {cwd} = await drive(dev, 'tests/harness/scenarios/six_players_race', {LANCADE_FUNTRACKS_REPORT:'1'})
    const lines = read(join(cwd,'lancade-races.ndjson'))
    assert.equal(lines.length, 1)
    const race = JSON.parse(lines[0])
    console.log(race)
    assert.equal(race.cars.length, 6)
    assert.equal(race.localPlayers, 6)
    assert.equal(race.track, 2)
    preview(race, join(root,'Siegerehrung.html'))
    break
  }
  default: throw new Error('Use start, 3d, lan or finish')
}
