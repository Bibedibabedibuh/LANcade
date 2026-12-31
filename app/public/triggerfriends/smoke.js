// Integrate a turbulent density volume once, sharing its lit projection
// across grenades. Moving overlapping lobes then cost only canvas blits.
let volume
function bake(){
  const n=144,canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d'),image=c.createImageData(n,n)
  let seed=127
  const values=Float32Array.from({length:32768},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5)
  const smooth=t=>t*t*(3-2*t)
  function noise(x,y,z){
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
    const u=smooth(x-i),v=smooth(y-j),w=smooth(z-k)
    const index=i+j*32+k*1024
    const row=a=>values[a&32767]*(1-u)+values[(a+1)&32767]*u
    return (row(index)*(1-v)+row(index+32)*v)*(1-w)+(row(index+1024)*(1-v)+row(index+1056)*v)*w
  }
  const alpha=new Float32Array(n*n),light=new Float32Array(n*n)
  let sun=new Float32Array(n*n).fill(1),next=sun.slice()
  for(let slice=0;slice<32;slice++){
    const z=(slice-16)/16
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=2*i/n-1,y=2*j/n-1,p=i+n*j,r=x*x+y*y+z*z
      const incoming=i<2||j<3?1:sun[p-2-3*n]
      next[p]=incoming
      if(r>=.99)continue
      const field=noise(x*4,y*4,z*4)+.48*noise(x*9,y*9,z*9)+.23*noise(x*19,y*19,z*19)+.13*noise(x*38,y*38,z*38)
      const density=Math.min(1,Math.max(0,(.58-r+.62*field)*3.2))*Math.min(1,(.99-r)*12)
      const a=1-Math.exp(-density*.48)
      next[p]=incoming*(1-a)
      light[p]+=(1-alpha[p])*a*(63+108*incoming-24*z-12*y)
      alpha[p]+=(1-alpha[p])*a
    }
    const tmp=sun;sun=next;next=tmp
  }
  for(let i=0;i<n*n;i++){
    const l=light[i]/Math.max(.001,alpha[i])
    image.data[i*4]=l-5;image.data[i*4+1]=l;image.data[i*4+2]=l+3
    image.data[i*4+3]=255*alpha[i]
  }
  c.putImageData(image,0,0)
  return canvas
}
export function prepareSmoke(){volume??=bake()}
export function smoke(c,q,t,reduced=false){
  prepareSmoke()
  const age=Math.max(0,480-(q.until-t)),time=reduced?0:age/60
  const phase=q.x*12.7+q.y*4.9+q.until
  c.save();c.translate(q.x,q.y);c.scale(q.radius,q.radius)
  // The host blocks sight immediately and for the entire lifetime.
  // Keep the core opaque, even during ignition and dissipation.
  const core=c.createRadialGradient(0,0,0,0,0,1.08)
  core.addColorStop(0,'#444849');core.addColorStop(.82,'#565b5d');core.addColorStop(1,'#565b5d00')
  c.fillStyle=core;c.fillRect(-1.08,-1.08,2.16,2.16)
  const bloom=reduced?1:Math.min(1,age/22,Math.max(0,(q.until-t)/36))
  for(let i=0;i<14;i++){
    const a=phase+i*2.4+.12*time,outer=i<9
    const d=(outer?.52+.16*bloom:.32)+.055*Math.sin(a+time*1.6)
    const r=(outer?.54+.14*bloom:.69)+.085*Math.cos(i*13+time*1.9)
    c.save()
    c.translate(d*Math.cos(a),d*Math.sin(a)-.04*bloom)
    c.rotate(.28*Math.sin(time*(i%2?.63:-.8)+i))
    if(i%3===0)c.scale(-1,1)
    c.globalAlpha=outer?.84:.68+.19*Math.sin(i+time*1.7)
    c.drawImage(volume,-r,-r,r*2,r*2)
    c.restore()
  }
  c.restore()
}
