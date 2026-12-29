// Above both the native mesh dictionary and Alpine's course sectors.
export const bottleId=5000,refill=35

// A single instanced pressure bottle. Build it only after the network atlas
// so late-arriving track textures keep their original indices.
export function bottleMesh(layers,extra,first){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d')
  ctx.fillStyle='#094cc8';ctx.fillRect(0,0,256,256)
  for(const [y,h,color] of [[0,14,'#01eafa'],[14,6,'#efffff'],[158,6,'#f9ffff'],[164,14,'#00edff'],
    [178,15,'#142944'],[193,15,'#c7e9ef'],[208,16,'#ff4328'],[224,16,'#159dff'],[240,16,'#ffd322']]){
    ctx.fillStyle=color;ctx.fillRect(0,y,256,h)
  }
  for(const x of [64,192]){
    ctx.fillStyle='#ffde33'
    ctx.beginPath()
    for(const [a,b] of [[-8,28],[35,28],[4,64],[32,64],[-23,114],[-8,78],[-33,78]])ctx.lineTo(x+a,b)
    ctx.fill()
    ctx.fillStyle='white';ctx.textAlign='center';ctx.font='1000 36px system-ui'
    ctx.fillText('N₂O',x,148,104)
  }
  const layer=layers.push(new Uint8Array(ctx.getImageData(0,0,256,256).data.buffer))-1
  function ring(lo,hi,r,R,v,t=v){
    for(let i=0;i<12;i++){
      const shade=.83+.19*Math.sin(i*Math.PI/6)+.19*(i===5||i===11)
      for(const j of [0,1,2,2,1,3]){
        const k=i+(j&1),a=k*Math.PI/6,d=j<2?r:R
        extra.push(Math.cos(a)*d,j<2?-lo:-hi,Math.sin(a)*d,k/12,(j<2?v:t)/256,layer,0,0,90,85,0,shade)
      }
    }
  }
  ring(-23,-19,0,13,185)
  ring(-19,-16,13,14,200)
  ring(-16,14,14,14,176,2)
  ring(14,20,14,10,231)
  ring(20,23,10,5,200)
  ring(23,28,5,5,185)
  ring(28,32,8,8,216)
  ring(32,32,8,0,248)
  return {first,count:8*12*6,radius:40,bounds:{x:0,y:0,z:0,w:16,h:40,d:16}}
}
