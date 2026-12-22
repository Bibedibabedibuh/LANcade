// Slice the supplied selection art at native resolution. Reuse an unobscured
// chassis where the caption covers the wheels. Wario's sheet supplies the flank.
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {catalogRow} from '../app/public/kart95/track.js'
import {driver,palette,png} from './kart95-import.mjs'
const {PNG}=createRequire(import.meta.url)('pngjs')
const rom=readFileSync(process.argv[2]),pal=palette(rom,0)
const sheet=PNG.sync.read(readFileSync('app/public/kart95/drivers.png'))
const catalog=PNG.sync.read(readFileSync(process.argv[3]||'runtime/kart95-packs/catalog-drivers.png'))
function pixel(image,x,y){
  const p=(y*image.width+x)*4
  if(image.data[p+3])return image.data.readUIntBE(p,3)
}
function side(n,x,y){
  if(n===8)return pixel(catalog,200+x,catalogRow(8)*40+y)
  x-=4;y-=8
  if(x<0||x>=32||y<(n<8?0:-5))return
  if(n<8)return driver(rom,pal,160+x,n*32+y,true)
  if(n>=12&&y>=26)return side(9,x+4,y+8)
  const rgb=pixel(sheet,Math.round(82+239.6*(n%4)+4.992*x),Math.round(114+209*Math.floor(n/4)+4.02*y))
  const r=rgb>>16,g=rgb>>8&255,b=rgb&255
  if(y<22&&b>185&&g>169&&b>r+22||y>=22&&g>144&&r<130&&b<120)return
  if(y<8&&(x<4||x>27)&&r>185&&g>185&&b>185)return
  return rgb
}
writeFileSync('app/public/kart95/garage.png',png(320,80,(x,y)=>side(Math.floor(y/40)*8+Math.floor(x/40),x%40,y%40)))
