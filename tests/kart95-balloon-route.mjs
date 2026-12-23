import {writeFileSync} from 'node:fs'

// Controller transitions, 1-based fields from green. Keep the two near
// misses as negative controls. Never read a simulated pose to steer.
const plans={
  classic:[
    [749,456,[[532,601],[678,749]]],
    [747,455,[[435,454],[531,601],[678,747]]],
    [744,456,[[437,455],[532,595],[672,744]]]
  ],
  horizons:[
    [553,388,[[464,546]]],
    [550,388,[[369,387],[464,543]]],
    [550,388,[[371,387],[464,543]]],
    ...[365,366,367,368,370,372,373,374].map(t=>[550,388,[[t,387],[464,543]]])
  ]
}
for(const [pack,routes] of Object.entries(plans)){
  const offset=pack==='classic'?0:66
  const inputs=routes.map(([length,brake,gas])=>({
    keys:Array.from({length},(_,i)=>{
      const t=i+1,f=t+offset
      const a=f<99?'':f<193?'B':f===243?'YA':f<379?'Y':f<399?'':f===399?'BA':f<416?'B':t<brake?'':'Y'
      return [a,gas.some(([lo,hi])=>lo<=t&&t<=hi)?'B':'']
    })
  }))
  writeFileSync('out/kart95-snes/balloon-route-input-'+pack+'.json',JSON.stringify(inputs))
}
