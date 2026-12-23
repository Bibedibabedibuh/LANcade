import {climates,weatherNames} from '../../public/kart95/weather.js'
import {raceExtras as extras,classicItems,allItems,packs,tracks,cupFor} from '../../public/kart95/track.js'

// A pack owns its courses, music and rule tables. Switching worlds keeps
// the cup and stage ordinal where possible, even with partial local packs.
export function selectPack(track,id,mode){
  const fits=cup=>!!cup.arena===(mode==='arena')
  const current=cupFor(track)
  const source=packs.find(p=>p.id===current.pack)
  const choices=packs.find(p=>p.id===id)?.cups.filter(fits)
  if(!choices?.length)return
  const cup=choices[source.cups.filter(fits).indexOf(current)]??choices[0]
  const stage=mode==='cup'?0:track-current.first
  return cup.first+(cup.tracks[stage]?stage:0)
}

const presets={
  snes:{cc:1,laps:5,mirror:false,balloons:true,enabled:classicItems,driftTurbo:false},
  extended:{...extras,cc:3,laps:3,mirror:false,balloons:false,enabled:allItems,driftTurbo:true}
}
const choices={...Object.fromEntries(Object.keys(extras).map(k=>[k,[true,false]])),cc:[0,1,2,3],laps:[1,3,5,8],mirror:[true,false],coinLine:[true,false],balloons:[true,false],driftTurbo:[true,false]}

// One private custom configuration per room. A preset is applied in one
// snapshot, without changing the course, mode or driver reservations.
export function roomRules(session){
  const custom={...presets.extended,coinLine:false,cc:1,enabled:classicItems}
  const settings={...custom,track:0,mode:'race',preset:'custom',extendedDrivers:true}
  function change(key,value,people){
    if(key==='format'){
      if(session||![0,1,2,3].includes(value))return false
      if(value)settings.format=value
      else delete settings.format
    }else if(key==='weather'){
      if(typeof value!=='string'||!Object.hasOwn(weatherNames,value)||value==='inherit')return false
      settings.weather=value
    }else if(key==='localSky'){
      const i=value?.track,sky=value?.sky
      if(!Number.isInteger(i)||!tracks[i]||!['inherit','random','progressive',...climates(tracks[i].name)].includes(sky))return false
      settings.skies={...settings.skies}
      if(sky==='inherit')delete settings.skies[i]
      else settings.skies[i]=sky
    }else if(key==='preset'){
      if(typeof value!=='string'||value!=='custom'&&!Object.hasOwn(presets,value))return false
      if(value!=='custom')delete settings.coinLine
      if(value==='snes')for(const k of Object.keys(extras))delete settings[k]
      Object.assign(settings,value==='custom'?custom:presets[value],{preset:value})
    }else if(key==='mode'){
      if(!(session?['race']:['race','cup','trial','arena']).includes(value)||value==='trial'&&people>1)return false
      const current=cupFor(settings.track)
      if(!!current.arena!==(value==='arena')){
        const index=tracks.findIndex((t,i)=>!!t.arena===(value==='arena')&&cupFor(i).pack===current.pack)
        const next=index>=0?index:tracks.findIndex(t=>!!t.arena===(value==='arena'))
        if(next<0)return false
        settings.track=next
      }
      settings.mode=value
    }else if(key==='pack'||key==='track'){
      const i=key==='pack'?selectPack(settings.track,value,settings.mode):value
      if(!Number.isInteger(i)||!tracks[i]||!!tracks[i].arena!==(settings.mode==='arena'))return false
      settings.track=i
    }else{
      if(key==='enabled'?(!Number.isInteger(value)||value<0||value>allItems):
        !Object.hasOwn(choices,key)||!choices[key].includes(value))return false
      if(settings[key]===value)return false
      settings[key]=value
      settings.preset='custom'
      settings.coinLine??=false
      for(const k of Object.keys(extras))settings[k]??=false
      for(const field of Object.keys(custom))custom[field]=settings[field]
    }
    if(settings.mode==='cup')settings.track=cupFor(settings.track).first
    return true
  }
  return {settings,change}
}
