// Retain the gallery's palette and native pixel grid.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {columns,library} from '../app/public/castle/symbols.js'

const {PNG}=createRequire(import.meta.url)('pngjs')
const data=fs.readFileSync(process.argv[2]||'out/castle-qol/symbole.png')
// Gallery numbers are only stable for the reviewed sheet.
if(createHash('sha256').update(data).digest('hex')!=='14ccd8f73bcc631e07ffb77902f66a294c190791e7236e2b4c95c5cbd7a5a4ef'){
 throw Error('Die Symboltafel hat sich geändert. Vor dem Import die Nummern prüfen.')
}
const src=PNG.sync.read(data),w=46,h=38,stride=src.width/w
const out=new PNG({width:columns*w,height:Math.ceil(library.length/columns)*h})
for(const [i,[id]] of library.entries()){
 const offset=id-1
 PNG.bitblt(src,out,offset%stride*w,Math.floor(offset/stride)*h,w,h,i%columns*w,Math.floor(i/columns)*h)
}
fs.writeFileSync(process.argv[3]||'app/public/castle/art/symbols.png',PNG.sync.write(out))
