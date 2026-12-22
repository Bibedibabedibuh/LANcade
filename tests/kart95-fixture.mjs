import {crc32,deflateSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

function image(w,h,r,g,b){
  const u32=n=>{const x=Buffer.alloc(4);x.writeUInt32BE(n);return x}
  const chunk=(type,bytes)=>{
    const data=Buffer.concat([Buffer.from(type),bytes])
    return Buffer.concat([u32(bytes.length),data,u32(crc32(data))])
  }
  const header=Buffer.concat([u32(w),u32(h),Buffer.from([8,2,0,0,0])])
  const pixels=Buffer.alloc((3*w+1)*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*(3*w+1)+1+3*x
    pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64')
}
export function fixture(id){
  const points=[[10,80],[70,80],[105,42],[95,-70],[0,-110],[-80,-85],[-100,30],[-60,80]]
  return {format:1,name:'Test '+id,id,version:'1',images:{turns:image(640,256,255,170,60),floor:image(1024,1024,93,125,133),sky:image(1024,120,67,81,158)},
    cups:Array.from({length:4},(_,j)=>({name:'Cup '+(j+1),tracks:Array.from({length:5},(_,i)=>({
      id:'test-'+j+'-'+i,name:'Test '+(j+1)+'-'+(i+1),points,sky:['#43519e','#45659e','#57899e'],
      terrain:Buffer.from([...Array(64).fill([255,64]).flat(),64,64]).toString('base64'),
      turns:'turns',drops:[[52,60,1],[57,57,0]],obstacles:[],objectType:0,ground:'floor',background:'sky',gaps:[[.2,.25]],slip:[[.7,.8]]
    }))}))}
}
export function writeFixtures(dir){
  mkdirSync(dir,{recursive:true})
  for(const id of ['classic','horizons'])writeFileSync(join(dir,id+'.kart95'),JSON.stringify(fixture(id)))
}
