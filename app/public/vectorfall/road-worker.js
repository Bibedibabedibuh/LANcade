import {compileLayer,trackPath} from './route.js'

// Pure geometry in this realm. No renderer, canvas, network or game clock.
// Slabs arrive back only once the main thread has finished copying them.
const spare=[]
let path,epoch
function take(){
  return spare.pop()
}
self.onmessage=({data})=>{
  if(data.release){
    for(const buffer of data.release)if(spare.length<8)spare.push(buffer)
    return
  }
  if(data.sections){
    path=trackPath(data.sections);epoch=data.epoch
    return
  }
  const {id,start,detail,lite}=data
  if(!path||data.epoch!==epoch)return
  const base=detail<0?compileLayer(start,path,null,lite,take()):null
  const overlay=compileLayer(start,path,detail,lite,take())
  self.postMessage({epoch,id,base,overlay},base?[base.buffer,overlay.buffer]:[overlay.buffer])
}
