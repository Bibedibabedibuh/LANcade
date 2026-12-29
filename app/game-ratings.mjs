import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,renameSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'

// Keep the voting key private. Linked profiles follow the player across devices.
const digest=value=>createHash('sha256').update(value).digest('hex')
const localKey=u=>digest('profile:'+u.dashboardProfile.profileId)
const valid=n=>Number.isInteger(n)&&n>=1&&n<=5
const profileVote=vote=>/^[a-f0-9]{64}$/.test(vote.link)
function writeJson(directory,file,data){
  const temp=file+'.'+randomUUID()+'.tmp'
  try{
    mkdirSync(directory,{recursive:true})
    writeFileSync(temp,JSON.stringify(data),{flag:'wx',mode:0o600})
    renameSync(temp,file)
  }catch(error){
    try{rmSync(temp,{force:true})}catch{}
    throw error
  }
}

function parseTotals(data,withNames){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Missing rating totals')
  const result=new Map()
  for(const [id,{sum,count,names}] of Object.entries(data)){
    if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(sum)||sum<count||sum>5*count)
      throw Error('Invalid rating totals')
    if(withNames&&(!Array.isArray(names)||names.length!==count||
        names.some(n=>typeof n!=='string'||!n.trim()||n.length>64)))throw Error('Invalid voter list')
    result.set(id,{sum,count,...(withNames?{names} : {})})
  }
  return result
}

export function gameRatings(directory){
  const games=new Map()
  const accounts=new WeakMap()
  // Recognize a previously synced link even while LANdash is unreachable.
  const knownLinks=new Map()
  const voter=u=>{
    const key=localKey(u)
    return knownLinks.get(key)??key
  }
  const file=directory&&join(directory,'ratings.json')
  // Keep the last complete aggregate separate from personal votes and the
  // offline queue. Only counts and sums need to survive an application restart.
  const cache=directory&&join(directory,'rating-summary.json')
  let totals=new Map(),cached=true,requestId=0
  if(cache){
    try{totals=parseTotals(JSON.parse(readFileSync(cache,'utf8')),false)}catch{}
  }
  let writable=true
  if(file){
    try{
      const data=JSON.parse(readFileSync(file,'utf8'))
      for(const [game,entries] of Object.entries(data)){
        const votes=new Map(entries)
        for(const [key,vote] of votes){
          if(!/^[a-f0-9]{64}$/.test(key)||typeof vote.name!=='string'||!valid(vote.stars))throw Error('Invalid vote')
          if(profileVote(vote))knownLinks.set(vote.link,key)
        }
        games.set(game,votes)
      }
    }catch(error){
      if(error.code!=='ENOENT'){
        games.clear()
        knownLinks.clear()
        writable=false
        console.warn('Spielbewertungen konnten nicht geladen werden. Die Datei bleibt unverändert.')
      }
    }
  }
  function save(){
    if(!file||!writable)return
    try{
      const data=Object.fromEntries([...games].map(([game,votes])=>[game,[...votes]]))
      writeJson(directory,file,data)
    }catch{
      writable=false
      console.warn('Spielbewertungen werden nur bis zum Serverneustart gespeichert.')
    }
  }
  async function refresh(request,allowed,changed,withNames=false){
    const id=++requestId
    let next
    try{
      const response=await request({action:'ratingSummary'})
      if(id!==requestId)return
      next=parseTotals(response.games,withNames)
      for(const game of allowed.keys())if(!next.has(game))throw Error('Incomplete rating totals')
    }catch{
      if(id!==requestId||cached)return
      cached=true
      for(const game of allowed.keys())if(totals.has(game))changed(game)
      return
    }
    const updates=[]
    let dirty=false
    for(const game of allowed.keys()){
      const old=totals.get(game),value=next.get(game)
      const different=old?.sum!==value.sum||old?.count!==value.count
      if(different)dirty=true
      if(different||cached||JSON.stringify(old?.names)!==JSON.stringify(value.names))updates.push(game)
    }
    totals=next
    cached=false
    if(cache&&dirty){
      try{
        writeJson(directory,cache,Object.fromEntries([...totals].map(([game,{sum,count}])=>[game,{sum,count}])))
      }catch{console.warn('LANdash-Durchschnitte konnten nicht zwischengespeichert werden.')}
    }
    for(const game of updates)changed(game)
  }
  function summary(game){
    const global=totals.get(game)
    if(global)return {average:global.count?global.sum/global.count:null,count:global.count,global:true,cached}
    // Older files also contain device votes. Preserve them on disk but
    // only include votes linked to a LANdash profile in the fallback.
    let total=0,count=0
    for(const vote of games.get(game)?.values()??[]){
      if(!profileVote(vote))continue
      total+=vote.stars
      count++
    }
    return {average:count?total/count:null,count}
  }
  // The profile id changes on pairing. LANdash supplies a stable, opaque
  // account key. Migrate cached votes only after authenticating the link.
  async function synchronize(user,request,allowed,changed,onSaved=()=>{}){
    const profile=user.dashboardProfile
    if(!profile)return
    const account=accounts.get(profile)??{delay:5000}
    accounts.set(profile,account)
    if(account.running)return
    clearTimeout(account.timer)
    account.running=true
    try{
      if(!account.key){
        const {ratingId,votes}=await request({action:'ratings'})
        if(user.dashboardProfile!==profile)return
        if(typeof ratingId!=='string'||!/^[a-f0-9]{32}$/.test(ratingId)||!votes||
           typeof votes!=='object'||Array.isArray(votes)||!Object.values(votes).every(valid))throw Error()
        const old=localKey(user)
        const key=account.key=digest('rating:'+ratingId)
        knownLinks.set(old,key)
        for(const game of allowed.keys()){
          const entries=games.get(game)??new Map()
          const previous=entries.get(old)
          const cached=entries.get(key)
          const local=previous?.pending?previous:cached??previous
          const stars=local?.pending?local.stars:votes[game]??local?.stars
          if(!stars)continue
          entries.delete(old)
          entries.set(key,{name:user.name,stars,pending:stars!==votes[game],link:old})
          games.set(game,entries)
          changed(game)
        }
        save()
      }
      // Serialize changes. A click during a request replaces the entry and
      // stays pending until that particular value has been acknowledged.
      while(user.dashboardProfile===profile){
        const item=[...games].find(([game,entries])=>allowed.has(game)&&entries.get(account.key)?.pending)
        if(!item)break
        const [game,entries]=item
        const vote=entries.get(account.key)
        const reply=await request({action:'rateGame',game,stars:vote.stars})
        if(user.dashboardProfile!==profile)return
        if(digest('rating:'+reply.ratingId)!==account.key||reply.votes?.[game]!==vote.stars)throw Error()
        onSaved()
        if(entries.get(account.key)===vote){
          vote.pending=false
          save()
          changed(game)
        }
      }
      account.delay=5000
    }catch(error){
      if(user.dashboardProfile!==profile||[401,403,410].includes(error.status))return
      const delay=Math.max(error.retry||0,account.delay)
      account.delay=Math.min(300000,account.delay*2)
      account.timer=setTimeout(()=>{
        if(user.dashboardProfile===profile&&user.party?.size)synchronize(user,request,allowed,changed,onSaved)
      },delay).unref()
    }finally{account.running=false}
  }
  return {
    summary,synchronize,refresh,
    card(game,linked){
      const score=summary(game)
      const names=linked&&totals.get(game)?.names
      return names?{...score,names}:score
    },
    vote(game,user,stars){
      if(!user.name||!user.dashboardProfile?.profileId||!valid(stars))return false
      const key=voter(user)
      const votes=games.get(game)??new Map()
      const old=votes.get(key)
      if(old?.stars===stars&&old.name===user.name)return false
      votes.set(key,{name:user.name,stars,pending:true,link:localKey(user)})
      games.set(game,votes)
      save()
      return true
    },
    result(game,user,canRate=!!user.dashboardProfile?.profileId){
      const votes=games.get(game)
      const mine=canRate?votes?.get(voter(user)):null
      const score=summary(game)
      const names=!canRate?[]:score.global?totals.get(game).names??[]:
        [...(votes?.values()??[])].filter(profileVote).map(v=>v.name)
      return {type:'gameRating',game,canRate,mine:mine?.stars??null,...score,names,
        temporary:!writable,...(mine?.pending?{pending:true}:{})}
    }
  }
}
