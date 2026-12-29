// Regenerate the shared runtime data explicitly after rebuilding the reactor.
// Normal desktop and Android builds only consume the checked package.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {deflateSync} from 'node:zlib'
import {machine,bootPad} from '../app/public/jumpprix/machine.js'

const source=new URL('../out/jumpprix/',import.meta.url)
const output=new URL('../app/jumpprix-pack/',import.meta.url)
const hash=data=>createHash('sha256').update(data).digest()
const rom=readFileSync(process.argv[2]||process.env.LANCADE_SMW_ROM)
if(hash(rom).toString('hex')!=='0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b')
  throw Error('Jump Mania requires the verified US cartridge for regeneration')
const code=readFileSync(new URL('wasm/world.wasm',source))
const game=machine(await WebAssembly.compile(code),{rom,hash})
for(let i=1;i<=1990;i++)game.step(bootPad(i),i>1755?1:0)
if(game.ram()[256]!==14||game.ram()[0x13d9]!==3)throw Error('Jump Mania startup failed')
// The input buffer is cleared. The live engine still needs its mapped
// cartridge banks, so this state is private game data, not a public asset.
const memory=Buffer.from(game.memory())
const license=name=>readFileSync(new URL('phase1/source/'+name,source),'utf8')
const engine='snesrecomp-af3c34538dcd59c0c690fac1a7f97945c1d7915a/'
const notices=['Jump Mania · SuperMarioWorldRecomp v0.15.17 · https://github.com/mstan/SuperMarioWorldRecomp',
  license('SuperMarioWorldRecomp-0.15.17/LICENSE'),
  'snesrecomp · https://github.com/RetroPortingToolKit/snesrecomp',
  license(engine+'LICENSE'),license(engine+'THIRD_PARTY_ATTRIBUTION.md')].join('\n\n')
mkdirSync(output,{recursive:true})
const manifest={}
for(const [name,bytes] of [['world.deflate',code],['start.deflate',memory]]){
  const packed=deflateSync(bytes,{level:9})
  manifest[name]={length:bytes.length,sha256:hash(packed).toString('hex')}
  writeFileSync(new URL(name,output),packed)
}
writeFileSync(new URL('NOTICE.txt',output),notices)
writeFileSync(new URL('manifest.json',output),JSON.stringify(manifest,null,2)+'\n')
