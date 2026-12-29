// Interactive development run. The release executable stays untouched.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {existsSync, readFileSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {preview} from './report.mjs'

const root = fileURLToPath(new URL('../../out/funtracks/', import.meta.url))
const cwd = join(root,'play')
const log = join(cwd,'lancade-races.ndjson')
const offset = existsSync(log) ? statSync(log).size : 0
const child = spawn(join(root,'build/engine/Release/fun_tracks_recomp.exe'), [], {
  cwd, env:{...process.env, LANCADE_FUNTRACKS_REPORT:'1'}
})
const [code] = await once(child, 'close')
if (code !== 0) throw Error('Turbo Rally exit ' + code)
const added = existsSync(log) ? readFileSync(log).subarray(offset).toString().trim() : ''
if (!added) {
  console.log('Kein vollständiges lokales Einzelrennen. Die bisherige Vorschau bleibt erhalten.')
} else {
  const file = join(root,'Siegerehrung.html')
  preview(JSON.parse(added.split('\n').at(-1)), file)
  console.log(file)
  // Open only the fixed local report, never a path supplied by the game.
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const viewer = spawn(join(process.env.SystemRoot,'explorer.exe'), [file], {stdio:'ignore', windowsHide:true})
    viewer.on('error', () => console.error('Bitte die HTML-Datei direkt öffnen.'))
    viewer.unref()
  }
}
