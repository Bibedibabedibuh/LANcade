import {randomUUID} from 'node:crypto'

const origin='https://lanparty.dg-media.com'
export const profileColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():null
const opaque=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
const validProfile=p=>opaque(p?.profileId)&&typeof p.nickname==='string'&&p.nickname.length>0&&p.nickname.length<=64
const authError=e=>[401,403,410].includes(e.status)
const now=()=>new Date().toISOString()

export async function postDashboard(data,token){
  const headers={'Content-Type':'application/json'}
  if(token)headers.Authorization='Bearer '+token
  const res=await fetch(origin+'/?api&lancade=1',{method:'POST',headers,body:JSON.stringify(data),
    redirect:'error',signal:AbortSignal.timeout(data.action==='status'?2500:6000)})
  if(!res.ok){
    const retry=res.headers.get('retry-after')
    throw Object.assign(Error('Dashboard'),{status:res.status,retry:retry?Number(retry)*1000||Date.parse(retry)-Date.now():0})
  }
  return res.json()
}

export class Dashboard {
  constructor({store,request=postDashboard,notify=()=>{},users=()=>[],clock=()=>performance.now()}){
    Object.assign(this,{store,request,notify,users,clock,active:new Set(),backoff:1000})
    this.data={links:{},outbox:{},used:[]}
    try{this.data=store.load()??this.data}catch{this.locked=true}
    this.schedule(1)
  }
  get event(){return this.data.event}
  save(){
    if(this.locked)return false
    try{this.store.save(this.data);this.diskError=false;return true}
    catch{this.diskError=true;return false}
  }
  state(u){
    const p=u.dashboardProfile
    const event=this.event
    const info={type:'dashboard',connected:!!event&&!event.disabled,profile:p?{
      nickname:p.nickname,realName:typeof p.realName==='string'?p.realName.slice(0,128):null,checkedIn:p.checkedIn===true,color:profileColor(p.color),
      avatarUrl:typeof p.avatarUrl==='string'&&p.avatarUrl.startsWith(origin+'/avatars/')?p.avatarUrl:null
    }:null,linked:!!this.data.links[u.device],busy:!!u.linking}
    if(u.login?.url&&u.login.expires>Date.now()){
      const {url,code,expires}=u.login
      info.login={url,code,expires}
    }
    if(u.host)Object.assign(info,{title:event?.title,waiting:Object.keys(this.data.outbox).length,
      warning:this.locked||this.diskError?'Lokaler Speicher nicht verfügbar.':event?.disabled?'LAN beendet oder Schlüssel ungültig.':this.warning,
      last:this.data.last,grant:this.grant?{mode:this.grant.mode,fun:this.grant.fun,count:this.grant.profileIds.length}:null,
      playing:[...this.active].map(s=>s.grantLabel)})
    return info
  }
  cancelLogin(u){
    delete u.login
    this.notify(u)
  }
  async startLogin(u){
    if(this.locked||this.data.links[u.device])throw Error('Bitte zuerst die bestehende Verbindung lösen.')
    const login={}
    u.login=login
    try{
      const data=await this.request({action:'loginStart'})
      if(login!==u.login)return
      if(typeof data.verificationUrl!=='string'||!/^https:\/\/lanparty\.dg-media\.com\/\?login#lancade=[0-9a-f]{32}$/.test(data.verificationUrl)||
         !/^[0-9a-f]{64}$/.test(data.deviceToken)||!/^[A-F0-9]{8}$/.test(data.userCode)||
         data.expiresIn!==300||data.interval!==3)throw Error()
      Object.assign(login,{url:data.verificationUrl,code:data.userCode,token:data.deviceToken,
        expires:Date.now()+300000,next:Date.now()+3000})
    }catch{
      if(login!==u.login)return
      delete u.login
      throw Error('Anmeldung nicht verfügbar. Prüfe die Internetverbindung oder spiele als Gast.')
    }finally{this.notify(u)}
  }
  async pollLogin(u){
    const login=u.login
    if(!login?.token||login.busy)return
    if(Date.now()>=login.expires){
      this.cancelLogin(u)
      throw Error('Anmeldung abgelaufen. Bitte erneut starten.')
    }
    if(Date.now()<login.next){this.notify(u);return}
    login.next=Date.now()+3000
    login.busy=true
    try{
      const answer=await this.request({action:'loginPoll'},login.token)
      if(login!==u.login||answer.status==='pending')return
      if(answer.status!=='approved'||!validProfile(answer.profile)||!/^[0-9a-f]{64}$/.test(answer.profileToken)||
          this.data.links[u.device]||Date.now()>=login.expires)throw Error()
      this.data.links[u.device]=answer.profileToken
      if(!this.save()){delete this.data.links[u.device];throw Error()}
      u.dashboardProfile=answer.profile
      u.validatedAt=Date.now()
      delete u.login
    }catch(e){
      if(login!==u.login)return
      delete u.login
      throw Error(e.status===403?'Anmeldung abgelehnt.':e.status===410?'Anmeldung abgelaufen. Bitte erneut starten.':
        'Anmeldung fehlgeschlagen. Bitte erneut versuchen.')
    }finally{login.busy=false;this.notify(u)}
  }
  async profile(u,code){
    const existing=this.data.links[u.device]
    if(u.linking||(!code&&!existing))return
    if(code&&!/^\d{6}$/.test(code))throw Error('Bitte sechs Ziffern eingeben.')
    if(this.locked)throw Error('Lokaler Speicher gesperrt.')
    u.linking=true
    try{
      const answer=await (code?this.request({action:'pair',code}):this.request({action:'profile'},existing))
      const p=answer.profile
      if(!validProfile(p)||code&&!/^[a-f0-9]{64}$/.test(answer.profileToken))throw Error()
      if(this.data.links[u.device]!==existing)return
      if(code){
        this.data.links[u.device]=answer.profileToken
        if(!this.save()){
          if(existing===undefined)delete this.data.links[u.device]
          else this.data.links[u.device]=existing
          throw Error()
        }
      }
      u.dashboardProfile=p
      u.validatedAt=Date.now()
    }catch(e){
      if(!code&&authError(e))this.unlink(u)
      throw Error(code?'Kopplung fehlgeschlagen. Code und Verbindung prüfen.':'Profil konnte nicht aktualisiert werden.')
    }finally{u.linking=false;this.notify(u)}
  }
  unlink(u){
    delete u.login
    delete this.data.links[u.device]
    delete u.dashboardProfile
    this.save()
    this.notify(u)
  }
  async status(token){
    const answer=await this.request({action:'status'},token)
    const connectionId=token.split('.')[0]
    if(answer.connectionId!==connectionId||!Number.isSafeInteger(answer.eventId)||typeof answer.title!=='string')throw Error()
    const grant=answer.grant
    return {event:{connectionId,token,eventId:answer.eventId,title:answer.title},
      grant:opaque(grant?.grantId)&&['single','party'].includes(grant.mode)&&typeof grant.fun==='boolean'&&
        Array.isArray(grant.profileIds)&&grant.profileIds.length>=2&&grant.profileIds.every(opaque)?grant:null}
  }
  async connect(token){
    if(this.locked||typeof token!=='string'||!/^([a-f0-9]{32})\.([a-f0-9]{64})$/.test(token))
      throw Error('Bitte den vollständigen Event-Schlüssel prüfen.')
    const {event,grant}=await this.status(token).catch(()=>{throw Error('LAN nicht erreichbar oder Schlüssel ungültig.')})
    if(this.active.size)throw Error('Bitte zuerst die laufenden Partien beenden.')
    this.data.event=event
    this.grant=grant
    this.warning=''
    for(const entry of Object.values(this.data.outbox))if(entry.connectionId===event.connectionId)delete entry.blocked
    this.save()
    this.notify()
    this.schedule(1)
  }
  disconnect(){
    if(this.active.size)throw Error('Bitte zuerst die laufenden Partien beenden.')
    delete this.data.event
    this.grant=null
    this.warning=''
    this.save()
    this.notify()
  }
  async prepare(){
    const event=this.event
    if(!event||event.disabled)return null
    try{
      const {grant}=await this.status(event.token)
      if(this.event!==event)return null
      this.grant=grant
      if(grant){
        const relevant=this.users().filter(u=>u.dashboardProfile&&grant.profileIds.includes(u.dashboardProfile.profileId))
        await Promise.all(relevant.map(u=>this.profile(u).catch(()=>{u.validatedAt=0})))
      }
      return {event,grant}
    }catch(e){
      if(this.event===event){
        this.grant=null
        if(authError(e)){event.disabled=true;this.save()}
        this.warning='Keine Startfreigabe abrufbar. Nur Spaßwertung.'
      }
      return null
    }finally{this.notify()}
  }
  begin(plan,players,prepared,seriesId){
    if(!this.event||this.event.disabled||this.locked||!players.length)return
    const report=new Report(this,plan,players,prepared,seriesId)
    this.active.add(report)
    return report
  }
  enqueue(snapshot,event){
    const key=snapshot.sessionId
    this.data.outbox[key]={connectionId:event.connectionId,snapshot:structuredClone(snapshot)}
    this.save()
    this.notify()
    this.schedule(10)
  }
  schedule(ms){
    if(this.sending||!this.event||this.event.disabled)return
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>this.flush(),ms).unref()
  }
  async flush(){
    if(this.sending||!this.event||this.event.disabled)return
    const event=this.event
    const entry=Object.values(this.data.outbox).find(e=>!e.blocked&&e.connectionId===event.connectionId)
    if(!entry)return
    this.sending=true
    const {snapshot}=entry
    let delay=10
    try{
      const reply=await this.request(snapshot,event.token)
      if(reply.sessionId!==snapshot.sessionId||!Number.isSafeInteger(reply.storedRevision)||reply.storedRevision<snapshot.revision||
         !['accepted','duplicate','stale','review'].includes(reply.result))throw Error()
      if(this.data.outbox[snapshot.sessionId]===entry)delete this.data.outbox[snapshot.sessionId]
      this.warning=reply.result==='review'?'Zur Prüfung im Dashboard.':''
      this.data.last=now()
      this.backoff=1000
    }catch(e){
      if(e.status>=400&&e.status<500&&![408,429].includes(e.status)){
        entry.blocked=true
        if(authError(e)&&this.event===event){event.disabled=true;this.grant=null}
        this.warning=authError(e)?'Event-Schlüssel prüfen.':'Import prüfen (HTTP '+e.status+').'
      }else{
        this.warning='Offline · Ergebnisse werden nachgesendet.'
        delay=Math.min(2147483647,Math.max(e.retry||0,this.backoff+Math.random()*500))
        this.backoff=Math.min(60000,this.backoff*2)
      }
    }finally{
      this.sending=false
      this.save()
      this.notify()
      this.schedule(delay)
    }
  }
}

class Report {
  constructor(dashboard,plan,players,prepared,seriesId){
    this.dashboard=dashboard
    this.event=dashboard.event
    const mode=seriesId?'party':'single'
    this.body={schemaVersion:1,sessionId:seriesId||randomUUID(),revision:0,mode,grantId:null,status:'running',
      startedAt:now(),endedAt:null,players:[],rounds:plan.map((gameId,i)=>({
        index:i+1,gameId,status:'planned',startedAt:null,endedAt:null,durationSeconds:null,participantIds:[],awards:[]
      }))}
    this.sync(players)
    const grant=prepared?.event===this.event?prepared.grant:null
    const ids=this.body.players.map(p=>p.profileId)
    this.grantLabel='Spaßrunde'
    if(grant&&grant.mode===mode&&!dashboard.data.used.includes(grant.grantId)&&
      ids.length===grant.profileIds.length&&new Set(ids).size===ids.length&&
      ids.every(id=>id&&grant.profileIds.includes(id))&&players.every(p=>p.dashboardProfile?.checkedIn&&Date.now()-p.validatedAt<30000)){
      dashboard.data.used.push(grant.grantId)
      this.body.grantId=grant.grantId
      this.grantLabel=grant.fun?'Freigegebene Spaßrunde':'Cup-Freigabe'
      dashboard.grant=null
    }
  }
  sync(players){
    for(const p of players){
      const current=this.body.players.find(q=>q.playerId===p.id)
      // Only the v1 results API has a 14-character field. Never shorten
      // the in-game nickname or use this label for account matching.
      const nickname=Array.from(p.name).slice(0,14).join('').trimEnd()
      if(current){
        current.nickname=nickname
        if(this.body.mode==='party'&&Number.isInteger(p.priority))current.priorityRound=p.priority+1
        continue
      }
      this.body.players.push({playerId:p.id,profileId:p.dashboardProfile?.profileId??null,nickname,
        priorityRound:this.body.mode==='party'?p.priority+1:null,totalPoints:0})
    }
  }
  publish(){
    if(this.closed)return
    this.body.revision++
    if(this.body.status!=='running'){this.closed=true;this.dashboard.active.delete(this)}
    this.dashboard.enqueue(this.body,this.event)
  }
  open(index){
    this.round=this.body.rounds[index]
    this.round.status='playing'
    this.publish()
  }
  start(index=0,delay=0,starters=[]){
    this.starters=[...starters]
    this.round=this.body.rounds[index]
    this.round.status='playing'
    this.round.startedAt=now()
    this.elapsed=0
    this.since=this.dashboard.clock()+delay
    this.publish()
  }
  pause(paused){
    if(!this.round?.startedAt||this.round.status!=='playing')return
    const time=this.dashboard.clock()
    if(paused&&this.since!==null){this.elapsed+=Math.max(0,time-this.since);this.since=null}
    if(!paused&&this.since===null)this.since=time
  }
  finish({participants,places,dnfIds=[]},awards){
    if(this.closed||this.round?.status!=='playing')return
    const r=this.round,players=this.body.players
    this.pause(true)
    r.status='completed'
    r.endedAt=now()
    r.durationSeconds=r.startedAt&&this.elapsed<=86400000?Math.round(this.elapsed/1000):null
    // Some rooms drop a departed seat from the final result altogether.
    const missing=(this.starters||[]).filter(id=>!participants.includes(id))
    const retired=new Set([...dnfIds,...missing])
    r.participantIds=[...new Set([...participants,...missing])].filter(id=>players.some(p=>p.playerId===id))
    const dnf=r.participantIds.filter(id=>retired.has(id))
    if(dnf.length)r.dnfIds=dnf
    for(const id of r.participantIds){
      if(retired.has(id))continue
      const award=awards?.find(a=>a.id===id)
      const place=awards?award?.place:places.findIndex(group=>group?.includes(id))+1
      if(!(place>=1&&place<=3))continue
      const awardedPoints=award?.points??[0,5,3,1][place]
      r.awards.push({playerId:id,place,awardedPoints})
      players.find(p=>p.playerId===id).totalPoints+=awardedPoints
    }
    this.advance()
  }
  skip(index){
    if(this.closed)return
    const r=this.body.rounds[index]
    if(r.status==='completed'||r.status==='skipped')return
    this.round=r
    Object.assign(r,{status:'skipped',endedAt:now(),durationSeconds:0})
    this.advance()
  }
  advance(){
    if(this.round.index===this.body.rounds.length)Object.assign(this.body,{status:'completed',endedAt:now()})
    this.publish()
  }
  abort(){
    if(this.closed)return
    if(this.round?.status==='playing')Object.assign(this.round,{status:'aborted',endedAt:now(),durationSeconds:0})
    Object.assign(this.body,{status:'aborted',endedAt:now()})
    this.publish()
  }
}
