// Games with delta frames can supply a lazy, public snapshot. A new viewer
// and a viewer that missed a frame both need it before consuming more deltas.
export function createViewBroadcast(audience){
  const synced=new WeakSet()
  return function broadcastView(data,finalState=false,snapshot,tvFrame){
    if(!audience.size)return
    if(typeof data==='function')data=data()
    let full,tv
    for(const ws of audience.keys()){
      if(ws.readyState!==1)continue
      if(!finalState&&ws.bufferedAmount>=131072){
        if(snapshot)synced.delete(ws)
        continue
      }
      if(tvFrame&&ws.tv)ws.send(tv??=tvFrame())
      else if(snapshot&&!synced.has(ws)){
        ws.send(full??=snapshot())
        synced.add(ws)
      }else ws.send(data)
    }
  }
}
