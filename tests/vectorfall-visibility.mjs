// Browser-only probes loaded by vectorfall-shadows.cjs. No additional game loop.
import {hud} from '/vectorfall/ui.js'
import {course,travel} from '/vectorfall/rules.js'
import * as T from '/triggerfriends/three.module.min.js'

const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const luma=([r,g,b])=>.2126*r+.7152*g+.0722*b
const transforms=[
  [1,0,0,0,1,0,0,0,1],
  [.1523,1.0526,-.2049,.1145,.7863,.0992,-.0039,-.0481,1.052],
  [.3673,.8606,-.2279,.2801,.6725,.0474,-.0118,.0429,.9689],
  [1.2555,-.0767,-.1788,-.0784,.9308,.1476,.0047,.6914,.3039]
]
function contrast(a,b,m){
  const y=rgb=>luma([0,3,6].map(i=>Math.max(0,Math.min(1,m[i]*rgb[0]+m[i+1]*rgb[1]+m[i+2]*rgb[2]))))
  const x=y(a),z=y(b)
  return +((Math.max(x,z)+.05)/(Math.min(x,z)+.05)).toFixed(2)
}
function mean(group){
  const sum=[0,0,0]
  for(const rgb of group)for(let k=0;k<3;k++)sum[k]+=rgb[k]
  return sum.map(v=>v/group.length)
}
export async function acceptance({s,ctx,canvas,base,ghosts,group,draw,next}){
  if(!T.ColorManagement.enabled||T.ColorManagement.workingColorSpace!==T.LinearSRGBColorSpace)throw Error('colour management')
  const signals=[],warnings=[],resources=[]
  // Differential masks from actual warning lights at a controlled distance. Subtract
  // a clear deck at the same camera. Compare flat colour interiors, not borders.
  for(const [scene,t,sector] of [['M1',93,0],['M2',631,0],['F1',392,1],['D1',1474,2]]){
    const {r,track}=group(sector),{d,v}=travel(t,r)
    for(const quality of [0,1,2]){
      function pixels(k){
        const gate={k,n:3,closed:[0],target:1,tick:t+Math.round(14*216/v),d:d+14}
        const test=i=>({...track(i),gates:k===null||i!==Math.floor(t/720)?[]:[gate]})
        s.render({r,track:test,t,me:{...base,x:1,to:1},prefs:{quality,retro:false}})
        const data=new Uint8Array(canvas.width*canvas.height*4)
        ctx.readPixels(0,0,canvas.width,canvas.height,ctx.RGBA,ctx.UNSIGNED_BYTE,data)
        return data
      }
      const clear=pixels(null)
      for(const k of [0,6,10]){
        const data=pixels(k),groups={red:[],boost:[],brake:[],road:[],yellow:[],cyan:[],ink:[],reflector:[]}
        for(let i=0;i<data.length;i+=4){
          const r=data[i],g=data[i+1],b=data[i+2]
          if(r===clear[i]&&g===clear[i+1]&&b===clear[i+2])continue
          const c=[linear[r],linear[g],linear[b]]
          if(r>146&&g<62&&b<62)groups.red.push(c)
          if(g>180&&r<74&&b<149)groups.boost.push(c)
          if(r>192&&g>42&&g<86&&b>41&&b<90)groups.brake.push(c)
          if(r<27&&g<32&&b<46)groups.road.push(c)
          if(r>190&&g>170&&b<85)groups.yellow.push(c)
          if(r<90&&g>152&&b>170)groups.cyan.push(c)
          if(r<40&&g<42&&b<56)groups.ink.push(c)
          if(r>204&&g>202&&b>190)groups.reflector.push(c)
        }
        for(const [a,b] of k===0?[['red','reflector'],['boost','road'],['brake','road']]:[[k===6?'yellow':'cyan','ink']]){
          const x=mean(groups[a]),y=mean(groups[b])
          signals.push({scene,quality,color:a,pixels:Math.min(groups[a].length,groups[b].length),
            ratios:transforms.map(m=>contrast(x,y,m))})
        }
      }
    }
  }
  for(const id of 'instruments routes gallery outer levelA levelB packA packB routeA routeB riskA riskB routeTime standings drive callsign district duelTitle feedback followNow live pilots speed clock distance shield power charge ability controls camera auto warning following prompt'.split(' ')){
    const el=document.createElement('span');el.id=id;el.hidden=true;document.body.appendChild(el)
  }
  const {track,r}=group(0),state={settings:r,players:[base]}
  for(let i=0;i<31;i++){
    const block=track(i)
    for(const g of block.gates){
      const seconds=[2.5,2.1,1.8,1.5,1.25,1.05,.95,.85][[180,240,320,400,480,560,640,720].indexOf(g.v)]
      if(!seconds)continue
      const prep=Math.max(30,(g.n-1)*11+2)
      const t=g.tick-Math.round(seconds*60)-prep,{d,v}=travel(t,r)
      if(v!==g.v)continue
      // Check both the current and the preview slot against the actual gate.
      const here=track(Math.floor(t/720))
      const queue=[...here.gates,...track(here.i+1).gates].filter(x=>x.tick>t)
      const idx=queue.findIndex(x=>x.tick===g.tick)
      hud(state,t,base,track,false,x=>x,false)
      let cue=idx<0||idx>1?'':document.getElementById(idx?'following':'prompt').textContent
      if(!document.getElementById('routes').hidden){
        const left=document.getElementById('riskA').textContent,right=document.getElementById('riskB').textContent
        const passage=h=>[-1,0,1].map(x=>h.closed.includes(x)?'×':'□').join('')
        if(idx!==0||!g.right||!left.startsWith(passage(g))||!right.startsWith(passage(g.right)))
          throw Error('Missing fork preview '+t)
        cue=left+' / '+right
      }
      warnings.push({tick:g.tick,v,seconds,prep,idx,cue,metres:Math.round(g.d-d),visible:Math.max(295,v/3.6*1.65+85)})
    }
  }
  for(let round=0;round<=10;round++){
    const track=course(31415+round,r)
    for(let i=0;i<12;i++){
      const me={...base,slot:i,ship:i,exit:20286,flash:20306}
      s.render({t:20298,r,track,me,others:ghosts,prefs:{quality:0,retro:false}})
    }
    const a=draw(93)
    resources.push(a.slice(2,5))
    await next()
  }
  return {signals,warnings,resources}
}
