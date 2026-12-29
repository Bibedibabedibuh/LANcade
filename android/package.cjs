const fs = require('node:fs')
const path = require('node:path')
const source = path.join(__dirname, '../app')
const out = path.resolve(process.argv[2], 'assets/offline')
const cache = path.join(__dirname, '../out/android')
fs.mkdirSync(out, {recursive:true})
for(const name of ['companion.js','party-display.html'])
  fs.copyFileSync(path.join(__dirname,name),path.resolve(out,'..',name))

// Mobile's V8 omits ICU. Expand the profile validators using the build host's
// Unicode tables so names have the same allowed characters as on Windows.
function ranges(property) {
  const expression = new RegExp(property,'u')
  const escape = value => '\\u{'+value.toString(16)+'}'
  let start, text = ''
  for (let point=0; point<=0x110000; point++) {
    if (point < 0x110000 && expression.test(String.fromCodePoint(point))) {
      start ??= point
    } else if (start !== undefined) {
      text += escape(start) + (point-1 > start ? '-'+escape(point-1) : '')
      start = undefined
    }
  }
  return text
}

function copy(name) {
  const src = path.join(source, name)
  const dest = path.join(out, name)
  const stat = fs.lstatSync(src)
  if (stat.isSymbolicLink()) throw Error(name)
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, {recursive:true})
    for (const file of fs.readdirSync(src)) {
      if (/^[\w-][\w.-]*$/.test(file)) copy(name+'/'+file)
    }
  } else if (name.endsWith('.mjs')) {
    // Node.js Mobile 18 does not provide the desktop single-executable API or CRC32.
    let code = fs.readFileSync(src,'utf8').replaceAll("'node:sea'", "'#mobile'")
    if (name === 'server.mjs' || name === 'profile.mjs') {
      code = code.replace(/\\p\{(?:L|Nd|Cc)\}/g, ranges)
    }
    if (name === 'games/kart95/packs.mjs') {
      code = code.replace("import {crc32,inflateSync} from 'node:zlib'",
        "import {crc32} from '#mobile'\nimport {inflateSync} from 'node:zlib'")
    }
    fs.writeFileSync(dest, code)
  } else fs.copyFileSync(src, dest)
}
for (const name of fs.readdirSync(source).filter(name=>name.endsWith('.mjs'))) copy(name)
for (const name of ['games','public','node_modules/ws','jumpprix-pack']) copy(name)
require('../build/check-audio.cjs')(out)
const jumpNotices=require('../build/check-jumpmania.cjs')(out)
fs.appendFileSync(path.join(out,'public/lizenzen.txt'),'\n\n'+jumpNotices)
fs.mkdirSync(path.join(out,'kart95-packs'))
for (const name of ['classic.kart95','horizons.kart95','deluxe.kart95','super-circuit.kart95',
                    'catalog-drivers.png','guest-drivers.png','items-smw.png']) copy('kart95-packs/'+name)
fs.writeFileSync(path.join(out,'package.json'),JSON.stringify({
  ...require('../app/package.json'), imports:{'#mobile':'./mobile.mjs'}
}))
for (const file of ['mobile.mjs','start.cjs','public/offline.css','public/offline.js']) {
  fs.copyFileSync(path.join(__dirname,path.basename(file)),path.join(out,file))
}
const index = path.join(out,'public/index.html')
const rally=require('../build/turbo-rally.cjs').verifyPack()
fs.copyFileSync(rally.android,path.resolve(process.argv[2],'lib/arm64-v8a/libturborally.so'))
for(const [name,file] of rally.files){
  const dest=path.join(out,'race-pack',name)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.copyFileSync(file,dest)
}
fs.appendFileSync(path.join(out,'public/lizenzen.txt'),'\n\n'+rally.notices)
const html = fs.readFileSync(index,'utf8')
  .replace('</head>','<link rel="stylesheet" href="/offline.css"><script defer src="/offline.js"></script></head>')
  .replace('<div id="hostingActions"', '<button id="handheldAddress" class="soft" hidden><span>Gästeadresse</span> <b translate="no"></b></button><div id="hostingActions"')
fs.writeFileSync(index,html)
for (const file of [path.join(cache,'node-LICENSE.txt'), path.join(process.argv[3],'NOTICE'),
    path.join(process.argv[2],'LICENSE.TXT'),path.join(process.argv[2],'THIRD-PARTY-NOTICES.TXT')]) {
  fs.appendFileSync(path.join(out,'public/lizenzen.txt'), '\n\n'+fs.readFileSync(file,'utf8'))
}
