import {readFileSync, writeFileSync} from 'node:fs'
import {tracks} from '../../app/public/funtracks/tracks.js'
import {Presentation} from '../../app/presentation.mjs'

// Only completed local single races. Slots come from the simulation, identities
// from the seat list. Never accept names, profile IDs or points from the file.
export function result(race, seats) {
  const {version,track,cars,localPlayers} = race
  if (version !== 1 || !Number.isInteger(track) || track < 0 || track > 6 ||
      !Array.isArray(cars) || cars.length > 6 || !Array.isArray(seats) ||
      localPlayers !== seats.length || !localPlayers || localPlayers > cars.length ||
      seats.some(s => !s?.id || typeof s.id !== 'string') ||
      new Set(seats.map(s => s.id)).size !== localPlayers) throw Error('Invalid race or seats')
  const ranking = cars.map(({slot, laps, place, ms}, i) => {
    if (slot !== i || laps !== 3 || !Number.isInteger(place) || place < 1 ||
        !Number.isSafeInteger(ms) || ms < 1) throw Error('Invalid or incomplete finish')
    return {slot, rank:place, ms, id:seats[i]?.id, name:seats[i]?.name ?? 'Bot ' + (i+1)}
  }).sort((a,b) => a.rank-b.rank)
  const places = []
  for (const [i, row] of ranking.entries()) {
    const previous = ranking[i-1]
    if (row.rank !== i+1 && !(row.rank === previous?.rank && row.ms === previous.ms)) {
      throw Error('Invalid finish order')
    }
    if (!row.id) continue
    while (places.length < row.rank) places.push([])
    places[row.rank-1].push(row.id)
  }
  return {ranking, participants:seats.map(s => s.id), places, dnfIds:[]}
}

// Build a standalone offline replay of this one diagnostic report. Use the
// project's real podium and timing modules without exposing the game folder.
export function preview(race, file) {
  const seats = Array.from({length:race.localPlayers}, (_,i) => ({id:'test-'+i,name:'Fahrer '+(i+1)}))
  const {ranking} = result(race, seats)
  const rows = ranking.map(({id, name, rank, ms, slot}) => ({
    id:id ?? 'bot-'+slot, name, rank, values:[3, Math.floor(ms/60000) + ':' +
      String(Math.floor(ms/1000)%60).padStart(2,'0') + ',' + String(ms%1000).padStart(3,'0')]
  }))
  const show = new Presentation()
  show.begin(rows.length, [], () => {})
  const report = show.snapshot()
  show.stop()
  const shared = name => readFileSync(new URL('../../app/public/'+name, import.meta.url),'utf8')
  const css = shared('ui-tokens.css').replace(/^@import.*$/m,'') + shared('ceremony.css')
  const code = shared('reveal.js') + '\n' + shared('ceremony.js').replace(/^import .*$/m,'')
  const title = tracks[race.track] ? 'Turbo Rally · '+tracks[race.track] : 'Turbo Rally'
  writeFileSync(file, `<!doctype html><html lang="de"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Lokaler Renntest</title>
<style>body{font-family:var(--lc-body)}${css}</style><body class="lc-ui">
<script type="module">
${code}
const podium = gameReport('${title}')
podium.present({report:${JSON.stringify(report)},rows:${JSON.stringify(rows)},
  host:false,session:false,columns:['Runden','Zeit'],meta:'Lokaler Testlauf',
  note:()=>'Testlauf ohne Cup-Wertung', description:'Drei Runden mit synthetischen Fahrerprofilen.'})
</script></body></html>`)
}
