// World coordinates are texels on the same maps the terrain builder draws.
// Widths and heights are half-extents for the projectile tests.
export const structures={
  tank:  {w:12,h:12,hp:4,points:150},
  bridge:{w:40,h:12,hp:7,points:200},
  hangar:{w:17,h:19,hp:8,points:300},
  depot: {w:34,h:23,hp:12,points:400},
  ship:  {w:38,h:11,hp:14,points:450},
  relay: {w:27,h:15,hp:9,points:300},
  nest:  {w:17,h:16,hp:6,points:200}
}
export const mapHeight=stage=>stage===0?1440:3312
export const mapTop=(stage,scroll)=>Math.max(0,mapHeight(stage)-360-Math.round(scroll*(stage===0?.29:.8)))
export const airfields=[[83,390],[325,1687],[108,2803]]
export const crossings=[710,1430,2212,3158]
export const docks=[[305,119],[226,631],[316,1230],[218,1803],[321,2410],[224,2946]]
export const shipRun=112
export const stations=[[202,365],[287,1599],[129,2722]]
export const fleet=[[85,112,2],[374,681,3],[298,788,1],[224,1033,2],[85,1310,3],[409,1922,2],[186,2254,3],[342,2370,2],[360,3039,3],[270,3107,1]]
export const batteries={
  tank:{mounts:[0],length:18,slew:2.9,interval:2.45},
  ship:{mounts:[-21,22],length:14,slew:2.35,interval:1.75}
}
export const bases=stage=>{
  const count=stage===3?9:4
  return Array.from({length:count},(_,i)=>[i%2?34+i*6:346-i*7,165+i*(mapHeight(stage)/count)])
}
export function layout(stage){
  const sites=[]
  const add=(type,x,y,patrol=0)=>sites.push({type,x,y,patrol})
  if(stage===1){
    for(const [x,y] of airfields){
      for(let j=0;j<4;j++)add('hangar',x+63,y+31+j*52)
      for(const d of [-1,1])add('tank',x+20,y+115+d*57,33)
    }
    for(const y of crossings){
      for(let i=0;i<5;i++)add('bridge',72+80*i,y+12)
    }
  }
  if(stage===2){
    for(const [x,y] of docks){
      for(const dy of [6,58])add('ship',x-56,y+dy,shipRun)
      add('depot',x+34,y+10)
    }
  }
  if([1,3,4,5].includes(stage)){
    bases(stage).forEach(([x,y],i)=>{
      if(i%3!==1)add('depot',x+39,y+25)
      if((i%2&&stage===1)||stage===3)add('depot',(i%2?339:29)+39,y+8)
      if(stage===3){
        add('tank',i%2?208:321,y+125,39)
        if(i%2)add('hangar',235,y-40)
      }else if(stage!==1)add('tank',x+39,y+115,24)
    })
  }
  if(stage===0||stage===8||stage===9){
    const relays={
      0:[[222,1196],[73,1008],[384,680],[157,585],[314,300],[103,151]],
      8:[[169,3110],[366,2867],[290,2560],[71,2350],[330,2110],[155,1825],[73,1475],[300,1165],[116,892],[180,615],[372,237]],
      9:Array.from({length:6},(_,i)=>[220+(i%2?133:-133),655+i*467])
    }
    for(const [x,y] of relays[stage])add('relay',x,y)
  }
  if(stage===6||stage===7){
    for(let i=0;i<12;i++){
      const x=75+(i*137)%302,y=152+i*269
      if(stage===6){
        add('depot',x,y)
        add('tank',x+33,y+65,17)
      }else{
        add('nest',x,y)
        add('nest',x+(i%2?-49:49),y+53)
      }
    }
  }
  return sites
}
