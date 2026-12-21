// Opt-in only. Supply {testKey,profileTokens,colors} via stdin with isolated
// synthetic profiles. No event token, pairing, local store or result export.
import {EventEmitter} from 'node:events'
import {Dashboard,profileColor} from '../app/dashboard.mjs'
import {createGame} from '../app/games/galaxy/index.mjs'
import {colors as defaults,pilotColor} from '../app/public/galaxy/rules.js'

let step='input',index=0,requests=0
const check=ok=>{if(!ok)throw Error()}
function checkFlight(players){
  const game=createGame({host:players[0],clock:()=>0})
  try{
    const sockets=players.map(p=>{
      const ws=Object.assign(new EventEmitter(),{
        readyState:1,bufferedAmount:0,close(){},send(raw){this.view=JSON.parse(raw)}
      })
      game.connect(ws,p)
      return ws
    })
    for(const phase of ['lobby','running']){
      step=phase
      if(phase==='running')sockets[0].emit('message','{"type":"start"}')
      for(const {view} of sockets){
        check(view.phase===phase&&view.rows.length===players.length)
        const used=new Set()
        for(const p of players){
          const row=view.rows.find(r=>r.id===p.id)
          const value=pilotColor(row)
          check(row?.color===value&&!used.has(value))
          check(p.profileColor===null?defaults.includes(value):value===p.profileColor)
          used.add(value)
        }
      }
    }
  }finally{game.close()}
}
async function main(){
  let input=''
  for await(const chunk of process.stdin){input+=chunk;check(input.length<16384)}
  const {testKey,profileTokens,colors}=JSON.parse(input)
  check(typeof testKey==='string'&&/^[a-zA-Z0-9._-]{32,128}$/.test(testKey))
  check(Array.isArray(profileTokens)&&profileTokens.length>=1&&profileTokens.length<=64)
  check(profileTokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)))
  check(new Set(profileTokens).size===profileTokens.length)
  check(Array.isArray(colors)&&colors.length===profileTokens.length&&colors.every(c=>c===null||profileColor(c)))
  const dispatch=globalThis.fetch
  globalThis.fetch=(url,options)=>{
    check(url==='https://lanparty.dg-media.com/?api&lancade=1'&&options.method==='POST'&&options.redirect==='error')
    check(options.body==='{"action":"profile"}'&&options.headers.Authorization==='Bearer '+profileTokens[requests])
    requests++
    return dispatch(url,{...options,headers:{...options.headers,'X-LANcade-Test':testKey}})
  }
  const api=new Dashboard({store:{load(){},save(){}}})
  clearTimeout(api.timer)
  const players=[],ids=new Set()
  try{
    for(const [i,token] of profileTokens.entries()){
      step='profile';index=i+1
      const u={device:'test-'+index}
      api.data.links[u.device]=token
      await api.profile(u)
      const p=api.state(u).profile
      check(p&&u.dashboardProfile.color!==undefined)
      step='color'
      check(p.color===profileColor(colors[i]))
      if(colors[i]===null)check(u.dashboardProfile.color===null)
      ids.add(u.dashboardProfile.profileId)
      players.push({id:u.device,name:'Test '+index,profileColor:p.color})
    }
    check(ids.size===players.length&&requests===players.length)
    for(let i=0;i<players.length;i+=12)checkFlight(players.slice(i,i+12))
    console.log(JSON.stringify({ok:true,profiles:players.length,requests,matched:players.length,
      distinctColors:new Set(players.map(p=>p.profileColor).filter(Boolean)).size,
      automatic:players.filter(p=>!p.profileColor).length,lobby:true,flight:true}))
  }finally{globalThis.fetch=dispatch;clearTimeout(api.timer)}
}
main().catch(()=>{console.error(JSON.stringify({ok:false,step,index,requests}));process.exitCode=1})
