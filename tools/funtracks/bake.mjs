// Work from the reviewed Retro Mix masters. Layout keys identify slots even
// when artists change pixels. Never infer them again from a source texture.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {deflateSync,inflateSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import {master,output} from './masters.mjs'

const {values,positionals}=parseArgs({allowPositionals:true,options:{
  unpack:{type:'boolean'},from:{type:'string'},alpine:{type:'boolean'},signs:{type:'boolean'}
}})
if(positionals.length>1||positionals[0]===''||[values.unpack,values.from,values.alpine||values.signs].filter(Boolean).length>1||values.from===''||values.unpack&&!positionals.length)
  throw Error('bake.mjs [Zielordner] [--unpack | --from Seitenordner | [--alpine] [--signs]]')
const paintSigns=values.signs?(await import('./signs.mjs')).paintSigns:null
const save=output(positionals[0],values.unpack)
function record(id,key,rgba){
  assert.equal(rgba.length,262144)
  const compressed=deflateSync(rgba,{level:6})
  const block=Buffer.alloc(12+((compressed.length+3)&~3))
  block.writeUInt32LE(id)
  block.writeUInt32LE(key,4)
  block.writeUInt32LE(compressed.length,8)
  compressed.copy(block,12)
  return block
}
async function alpine(){
  const {chromium}=createRequire(import.meta.url)('playwright')
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const tab=await browser.newPage()
    await tab.route('**/*',route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<body>'})
      if(!/^\/[a-z-]+\.js$/.test(path))return route.abort()
      return route.fulfill({path:fileURLToPath(new URL('../../app/public/funtracks'+path,import.meta.url)),contentType:'text/javascript'})
    })
    await tab.goto('http://localhost:38975/')
    const images=[]
    await tab.exposeFunction('storePage',encoded=>images.push(Buffer.from(encoded,'base64')))
    await tab.evaluate(async()=>{
      const {alpineArt}=await import('/alpine-art.js')
      const pages=[null]
      alpineArt({vertices:[],meshes:[],pages,classic:false})
      for(const image of pages.slice(1)){
        let bytes=''
        for(let i=0;i<image.length;i+=8192)bytes+=String.fromCharCode(...image.subarray(i,i+8192))
        await window.storePage(btoa(bytes))
      }
    })
    return images
  }finally{await browser.close()}
}

function build(track,extra){
  const source=master('art/'+track+'.trb')
  const chunks=[source.subarray(0,1024)]
  const ids=new Set()
  let generated=0
  for(let pos=1024;pos<source.length;){
    const id=source.readUInt32LE(pos),key=source.readUInt32LE(pos+4),size=source.readUInt32LE(pos+8)
    const end=pos+12+Math.ceil(size/4)*4
    assert.ok(!ids.has(id)&&size>0&&end<=source.length)
    ids.add(id)
    const pixels=inflateSync(source.subarray(pos+12,pos+12+size),{maxOutputLength:262144})
    assert.equal(pixels.length,262144)
    const file=track+'-'+id+'.rgba'
    if(values.unpack)save(file,pixels)
    let next=values.from?readFileSync(join(values.from,file)):pixels
    if(paintSigns&&track!==7){
      next=Buffer.from(pixels)
      paintSigns(track,id,next)
    }
    if(extra&&id>=256){
      assert.equal(id,256+generated)
      next=extra[generated++]
    }
    assert.equal(next?.length,262144,file)
    // Keep untouched streams bit-identical across different versions of zlib.
    chunks.push(pixels.equals(next)?source.subarray(pos,end):record(id,key,next))
    pos=end
  }
  if(extra)assert.equal(generated,extra.length)
  console.log(track,ids.size,'Seiten')
  return Buffer.concat(chunks)
}

const local=values.alpine?await alpine():null
const atlases=Array.from({length:8},(_,track)=>build(track,track===7?local:null))
if(!values.unpack)atlases.forEach((bytes,track)=>save(track+'.trb',bytes))
