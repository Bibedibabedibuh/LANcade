// Turbo Rally SFX. Work once per decoded mono sample at its source rate.
// Coefficients weight the low body, midrange and top octave independently.
// No simulation RNG, device-dependent scheduling or music processing.
const profiles={
  idle:[1.19,1,.77],rev:[1.07,1.08,.82],
  road:[1.09,.93,.74],gravel:[1,.97,.94],mud:[1.35,.86,.49],
  sand:[.87,1.05,.75],snow:[1.21,.93,.43],skid:[1.12,1,.73],
  metal:[1.13,1.04,.86],blast:[1.25,1,.68],rubber:[1.08,1.07,.91],
  boost:[1.08,1,.79],cue:[.92,1.09,.91],weather:[1.03,.96,.78],
  scenery:[1.04,1,.83],water:[1.05,1,.89],timber:[1.14,1.05,.86]
}
export function family(id){
  if(id<0)return id===-1?'idle':'rev'
  if(id<16)return ['road','gravel','mud','sand','snow'][id]
  if(id<32)return 'skid'
  if(id===36)return 'blast'
  if(id===37||[84,112,114,115,116,117,118,135,162,166].includes(id))return 'water'
  if(id===38||id===39)return 'rubber'
  if(id<48||id===66)return 'metal'
  if(id===49||id===50||id===64||id===65||id===67||id===68)return 'cue'
  if(id<80)return 'boost'
  if(id===165||id===151)return 'timber'
  if([80,81,82,98,102,144,146,160,167,168].includes(id))return 'weather'
  return 'scenery'
}

// Excite short material resonances only after the recorded attack.
// The click and pressure release share the NOS confirmation envelope.
function detail(x,rate,id,rms){
  let seed=127+id,low=0,last=0,phase=0
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648)
  if(id>=1&&id<=4){
    // The four original rolling samples are byte-identical. Excite grit,
    // low wet pulses, loose sand or soft snow without adding a new cue.
    const density=[0,73,28,550,180][id]/rate
    const decay=Math.exp(-[0,870,83,1300,360][id]/rate)
    let envelope=0
    for(let i=0;i<x.length;i++){
      const n=noise()
      low+=Math.min(.95,2600/rate)*(n-low)
      envelope=noise()<2*density-1?1:envelope*decay
      x[i]+=rms*envelope*(id===2?low*1.35:id===4?low*.6:(n-low)*(id===1?.83:.44))
    }
    return
  }
  const hit=id===32||id===33||id===35||id===41||id===165
  const air=id===48||id===50||id===37||id===69
  if(!hit&&!air&&id!==36&&id!==38&&id!==39&&id!==67)return
  let onset=id===165?4160:0
  while(onset<x.length&&Math.abs(x[onset])<rms*.45)onset++
  const end=Math.min(x.length,onset+Math.floor(rate*(id===36?.59:air?.28:.16)))
  const root=({32:208,33:290,35:139,41:96,165:245})[id]
  for(let i=onset;i<end;i++){
    const t=(i-onset)/rate,n=noise()
    low+=Math.min(.95,2150/rate)*(n-low)
    const bright=n-last
    last=n
    let layer
    if(hit){
      const ring=id===32||id===35
      layer=.58*Math.sin(6.283185*root*t)*Math.exp(-34*t)
        +.28*Math.sin(6.283185*root*(ring?5.71:2.37)*t)*Math.exp(-(ring?26:51)*t)
        +.5*bright*Math.exp(-134*t)
    }else if(id===36){
      phase+=6.283185*(52+103*Math.exp(-19*t))/rate
      layer=.73*Math.sin(phase)*Math.exp(-9*t)+1.4*low*Math.exp(-6*t)+.34*bright*Math.exp(-55*t)
    }else if(air){
      const tick=id===50?.72*Math.sin(6.283185*1880*t)*Math.exp(-83*t):0
      layer=tick+(.48*(n-low)+.72*low)*Math.exp(-(id===50?24:12)*t)
    }else{
      const rising=id!==38
      phase+=6.283185*(rising?170+2150*t:420-1560*t)/rate
      layer=(.38*Math.sin(phase)+.47*low)*Math.exp(-27*t)
    }
    x[i]+=rms*layer*Math.min(1,t*900,(end-i)*500/rate)
  }
}

// Separate the timbres of shared recordings (Jeep, school bus, truck).
// Tilt the spectrum, never shift an engine's authored RPM curve.
const engineBody=[1,.94,1.04,.92,1.08,1.19,1.10,.9,1.31,1.14,.91]
export function master(clip,id,from=0,to=0,model=0){
  const x=clip.getChannelData(0),rate=clip.sampleRate,n=x.length
  const kind=family(id),[lowWeight,mid,top]=profiles[kind]
  const tilt=id<0?engineBody[model]:1
  const body=lowWeight*tilt,high=top/tilt
  const bass=1-Math.exp(-2*Math.PI*320/rate)
  const edge=1-Math.exp(-2*Math.PI*Math.min(3100,rate*.28)/rate)
  const rumble=1-Math.exp(-2*Math.PI*(id<0?22:34)/rate)
  let dc=0
  for(const s of x)dc+=s
  dc/=n
  let l=0,m=0,base=0,input=0,output=0
  for(let i=0;i<n;i++){
    const dry=x[i]-dc
    base+=rumble*(dry-base)
    const v=dry-base
    l+=bass*(v-l)
    m+=edge*(v-m)
    const wet=body*l+mid*(m-l)+high*(v-m)
    x[i]=wet
    input+=dry*dry
    output+=wet*wet
  }
  // Match AC energy within a small window. Preserve differences between
  // models, positional volume and the authored quiet scenery beds.
  const scale=Math.max(.82,Math.min(1.19,Math.sqrt(input/Math.max(.000001,output))))
  detail(x,rate,id,Math.sqrt(input/n))
  for(let i=0;i<n;i++){
    const v=x[i]*scale,a=Math.abs(v)
    x[i]=a<.74?v:Math.sign(v)*(.74+.22*Math.tanh((a-.74)/.22))
  }
  // Match the exact loop endpoint without moving loop markers or
  // shortening scenery. Leave the start of one-shots intact.
  const loop=id<32||id>=80&&![81,82,104].includes(id)||to>from
  const start=Math.round(from*rate),end=to?Math.round(to*rate):n
  const fade=Math.min(Math.round(rate*(loop?.003:.005)),Math.floor((end-start)/6))
  for(let j=0;j<fade;j++){
    const k=end-1-j,t=j/fade
    const a=t*t*(3-2*t)
    x[k]=x[k]*a+(loop?x[start+j]:0)*(1-a)
  }
  return clip
}

// Each bus is separate from the soundtrack. The knee has no lookahead
// and leaves room for the independent music gain of 0.59.
export function effectsMix(ctx){
  const ceiling=ctx.createWaveShaper()
  ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1,a=Math.abs(x)
    return a<.27?x:Math.sign(x)*(.27+.13*Math.tanh((a-.27)/.13))
  })
  ceiling.connect(ctx.destination)
  const buses={}
  for(const [name,value] of Object.entries({engine:1.04,road:.96,rivals:.8,scene:.84,hits:.94,feedback:1})){
    const gain=ctx.createGain()
    gain.gain.value=value
    gain.connect(ceiling)
    buses[name]=gain
  }
  return buses
}
