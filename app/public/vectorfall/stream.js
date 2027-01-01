const natural=[10,91],standard=[69,154],handheld=[69,90]
// Shift the boundaries by half a cell group so the centre of each
// 64 m chunk changes tier around 40 / 120 m. Use identical predictions.
export function thresholds(path,d,lite){
  return path.band(d).sector>=3?natural:lite?handheld:standard
}
// Predict the next pool entry and both LOD crossings in absolute metres.
// Never wait for a worker. Seeking, a missed deadline or a blocked module
// worker all use the same local compiler, without changing draw distance.
export function roadStream(){
  const jobs=new Map()
  let worker,disabled=false,epoch=0,source,mode,serial=0
  function stop(){
    disabled=true
    worker?.terminate();worker=null;source=null;jobs.clear()
  }
  function release(overlay,base){
    if(!worker)return
    const release=base?[overlay,base]:[overlay]
    try{worker.postMessage({release},release)}catch{stop()}
  }
  function receive({data}){
    if(data.epoch===epoch)for(const job of jobs.values()){
      if(job.id===data.id){job.packet=data;return}
    }
    release(data.overlay.buffer,data.base?.buffer)
  }
  function plan(path,d,end,lite,active){
    if(disabled)return
    if(path!==source||mode!==lite){
      source=path;mode=lite;epoch++;jobs.clear()
      if(worker)try{worker.postMessage({epoch,sections:path.sections})}catch{stop()}
    }
    if(!active)return
    try{
      if(!worker){
        worker=new Worker(new URL('./road-worker.js',import.meta.url),{type:'module'})
        worker.onerror=e=>{e.preventDefault();stop()}
        worker.onmessageerror=stop
        worker.onmessage=receive
        worker.postMessage({epoch,sections:path.sections})
      }
      const [near,far]=thresholds(path,d,lite)
      for(let detail=-1;detail<=1;detail++){
        const n=detail===-1?end+1:Math.floor((d+(detail===0?far:near))/64)+1
        const old=jobs.get(detail)
        if(old?.n===n)continue
        if(old?.packet)release(old.packet.overlay.buffer,old.packet.base?.buffer)
        const id=++serial
        jobs.set(detail,{n,id})
        worker.postMessage({epoch,id,start:n*64,detail,lite})
      }
    }catch{stop()}
  }
  function apply(item,n,path,detail,lite,retain){
    const job=jobs.get(detail),ready=job?.n===n?job.packet:null
    if(job?.n===n)jobs.delete(detail)
    const retired=item.build(n*64,path,detail,lite,ready,retain)
    if(ready)release(ready.overlay.buffer,retired)
  }
  return {plan,apply,stop}
}
