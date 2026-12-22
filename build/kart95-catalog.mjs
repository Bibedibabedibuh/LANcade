// Local art import only. The runtime has no ZIP or PNG decoding dependencies.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import {crc32} from 'node:zlib'
import assert from 'node:assert/strict'
import {driver,palette,png} from './kart95-import.mjs'
import {catalogRows,catalogCell as cell} from '../app/public/kart95/track.js'
const require=createRequire(import.meta.url)
const Zip=require('jszip'),{PNG}=require('pngjs')

// In the race, 0 is rear, 5 faces right and 10 faces the camera.
// These sets show the left flank first. Keep both drawn flanks on full sheets.
const left=new Set(['05A','06A','17A','19A','19B','20A','35A','52A','52E'])
function direction(set,i){
  const n=set.frames.length
  if(n===22){
    const sign=set.code==='27A'?-1:1
    return [(set.last+sign*Math.round(i*22/20)+22)%22,false]
  }
  assert(n===11||n===12)
  const k=Math.round(Math.min(i,20-i)*(n-1)/10)
  return [set.last===0?k:n-1-k,left.has(set.code)!==(i>10)]
}
const cap=new Map([[0x00fb00,0xff1810],[0x00ae00,0xb51008],[0x73fb73,0xff8373]])
const shades=[0x007300,0x00ad00,0x00d600,0x00ff00]
const palettes={
  red:[0x85081a,0xb51021,0xe72021,0xff5242],
  blue:[0x10107b,0x1839bd,0x2173ef,0x52bdff],
  yellow:[0xad5a00,0xe79400,0xffce00,0xffff39]
}
function recolor(c,colors){
  const i=shades.indexOf(c)
  return i>=0&&colors?colors[i]:c
}
async function load(zip,set){
  const key=parseInt(set.keys[0],16)
  return Promise.all(set.frames.map(async([,,w,h],i)=>{
    const path=set.code+'/'+String(i+1).padStart(2,'0')+'.png'
    const {width,height,data}=PNG.sync.read(await zip.file(path).async('nodebuffer'))
    assert(w===width&&h===height&&w<=cell&&h<=cell,path)
    const pixels=Array.from({length:w*h},(_,j)=>{
      const v=data.readUInt32BE(j*4)
      if((v&255)&&v!==key)return v>>>8
    })
    // The white moustache and the fire caps use the same white as the background.
    if(['34A','19A','19B'].includes(set.code)){
      const outside=new Set()
      function visit(x,y){
        const index=y*w+x
        if(x<0||x>=w||y<0||y>=h||outside.has(index)||pixels[index]!==undefined)return
        outside.add(index)
        visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1)
      }
      for(let x=0;x<w;x++){visit(x,0);visit(x,h-1)}
      for(let y=0;y<h;y++){visit(0,y);visit(w-1,y)}
      for(let j=0;j<w*h;j++)if((set.code==='34A'||j<w*h/2)&&pixels[j]===undefined&&!outside.has(j))pixels[j]=0xffffff
    }
    assert(pixels.filter(c=>c!==undefined).length>120,path)
    return {w,h,pixels}
  }))
}
export async function catalogSprites(archive,romFile){
  const rom=readFileSync(romFile)
  assert.equal(crc32(rom),0xcd80db86,'US-ROM ohne Header erwartet')
  const colors=palette(rom,0),zip=await Zip.loadAsync(readFileSync(archive))
  const {sets}=JSON.parse(await zip.file('Manifest.json').async('string'))
  const rows=[]
  for(const [id,,code] of catalogRows){
    if(id===5){
      rows.push((i,x,y)=>{
        x-=(cell-32)/2;y-=cell-32
        if(x>=0&&x<32&&y>=0)return recolor(driver(rom,colors,i*32+x,5*32+y,true),palettes[code])
      })
      continue
    }
    const baby=code==='baby-red',set=sets.find(d=>d.code===(baby?'53A':code))
    assert(set&&set.missing===0,'Fahrserie fehlt: '+code)
    const frames=await load(zip,set)
    const angles=Array.from({length:20},(_,i)=>direction(set,i))
    rows.push((i,x,y)=>{
      const [index,mirror]=angles[i],{pixels,w,h}=frames[index]
      x-=Math.floor((cell-w)/2);y-=cell-h
      if(x<0||x>=w||y<0)return
      const color=pixels[y*w+(mirror?w-1-x:x)]
      return baby?cap.get(color)??color:color
    })
  }
  return png(20*cell,rows.length*cell,(x,y)=>rows[Math.floor(y/cell)](Math.floor(x/cell),x%cell,y%cell))
}
if(import.meta.main){
  const [archive,romFile,folder='runtime/kart95-packs']=process.argv.slice(2)
  assert(archive&&romFile,'node build/kart95-catalog.mjs <Kart95-Sprites.zip> <US-ROM> [Zielordner]')
  const data=await catalogSprites(archive,romFile)
  mkdirSync(folder,{recursive:true})
  const file=join(folder,'catalog-drivers.png')
  writeFileSync(file,data)
  console.log(file,catalogRows.length,'Reihen',data.length,'Bytes')
}
