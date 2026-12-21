import { randomUUID } from 'node:crypto';

// All identities come from the parent lobby. Game-local seat numbers and display
// names can change between rounds and must never be used as scoreboard keys.
export class PartySeries {
  constructor(list,games,hostId){
    if(!Array.isArray(list)||list.length<2||list.length>32||!list.every(id=>games.has(id)))
      throw new Error('Wähle 2 bis 32 Runden aus.');
    this.id=randomUUID();
    this.hostId=hostId;
    this.list=list.slice();
    this.limit=12;
    this.players=new Map();
    this.history=[];
    this.phase='pick';
    this.round=0;
  }
  get game(){return this.list[this.round]}
  get active(){return this.phase==='playing'||this.phase==='result'}
  get key(){return this.id+'/'+this.round+'/'+this.phase}
  hasSeat(id){const p=this.players.get(id);return !!p&&!p.inactive}
  get free(){
    return this.limit-[...this.players.values()].filter(p=>!p.inactive).length-Number(!this.hasSeat(this.hostId));
  }
  // The v1 report includes everyone who ever played, including released seats.
  get reportFull(){return !!this.report&&this.players.size>=12}
  release(id,online){
    if(!['pick','break'].includes(this.phase)||id===this.hostId||!this.hasSeat(id)||online.has(id))
      throw new Error('Nur Plätze abwesender Gäste können freigegeben werden.');
    if(this.phase==='pick')this.players.delete(id);
    else this.players.get(id).inactive=true;
  }
  rejoin(id){
    const p=this.players.get(id);
    if(this.phase!=='break'||!p?.inactive||!this.free)throw new Error('Kein freier Platz für den Wiedereinstieg.');
    delete p.inactive;
  }
  profile({id,name,avatar,avatarUrl,profileColor}){
    const player=this.players.get(id);
    if(player)Object.assign(player,{name,avatar,avatarUrl,profileColor});
  }
  choose(user,priority){
    const existing=this.players.get(user.id);
    if(this.phase!=='pick' && (this.phase!=='break'||existing&&
       (existing.inactive||existing.editableAfter!==this.round||priority===null)))
      throw new Error('Die Priowahl ist für dich schon abgeschlossen.');
    if(priority===null){
      this.players.delete(user.id);
      return;
    }
    const first=this.phase==='pick'?0:this.round+1;
    if(!Number.isInteger(priority)||priority<first||priority>=this.list.length)
      throw new Error('Wähle eine noch offene Runde.');
    if(!existing&&this.reportFull)throw new Error('Das LANDashboard erlaubt maximal 12 Personen pro Session.');
    if(!existing&&user.id!==this.hostId&&!this.free)
      throw new Error('Die Session ist voll.');
    if(existing){existing.priority=priority;return}
    this.players.set(user.id,{id:user.id,name:user.name,avatar:user.avatar,avatarUrl:user.avatarUrl,profileColor:user.profileColor,points:0,priority,
      ...(this.phase==='break'?{editableAfter:this.round}:{})});
  }
  start(online,skip=false){
    if(this.phase!=='pick'&&this.phase!=='break')throw new Error('Warte auf die nächste Runde.');
    if(!this.players.has(this.hostId))throw new Error('Wähle zuerst dein Priospiel.');
    const index=this.phase==='pick'?0:this.round+1;
    const game=this.list[index];
    if(!skip&&['jetoni','tauziehen'].includes(game)&&![...online].some(id=>id!==this.hostId&&this.hasSeat(id))){
      const name=game==='jetoni'?'Jetoni Wars':'Gib ihm Tauziehen';
      throw new Error(name+' braucht mindestens zwei aktive Spieler. Warte auf einen Mitspieler oder gib einen Offline-Platz frei.');
    }
    this.round=index;
    this.phase='playing';
  }
  // Accept one final result per room. Hosts may skip a round but never enter a score.
  finish({places,participants,dnfIds=[]},starters=participants,left=new Set(),disconnected=new Set()){
    if(this.phase!=='playing')return false;
    const played=new Set(participants);
    const started=new Set(starters);
    const retired=new Set(dnfIds);
    for(const id of started)if(!played.has(id))retired.add(id);
    const results=new Map();
    for(const p of this.players.values()){
      if(p.inactive)continue;
      const status=!started.has(p.id)?'absent':!retired.has(p.id)?'finished':
        left.has(p.id)?'quit':disconnected.has(p.id)?'disconnected':'dnf';
      results.set(p.id,{id:p.id,status,bonus:p.priority===this.round,points:0,total:p.points});
    }
    const awards=[];
    for(const [rank,group] of places.entries()){
      const base=[5,3,1][rank]??0;
      for(const id of group||[]){
        const player=this.players.get(id);
        const row=results.get(id);
        if(row?.status!=='finished'||!played.delete(id))continue;
        const {bonus}=row;
        const points=base*(bonus?2:1);
        Object.assign(row,{place:rank+1,points});
        if(!points)continue;
        player.points+=points;
        row.total=player.points;
        awards.push({id,place:rank+1,points,bonus});
      }
    }
    this.history.push({awards,skipped:false,results:[...results.values()]});
    this.resultAt=performance.now();
    this.phase='result';
    return true;
  }
  settle(){
    if(!this.active)return;
    if(this.phase==='playing'){
      this.history.push({awards:[],skipped:true});
      if(this.round+1<this.list.length)for(const p of this.players.values()){
        if(p.priority===this.round){p.priority++;p.editableAfter=this.round;p.replacement=true}
      }
    }
    this.phase=this.round===this.list.length-1?'done':'break';
  }
  snapshot(){
    // Settle points once on the host, but reveal them only after the ceremony.
    const pending=this.phase==='result'
    const hidden=new Map(pending?this.history.at(-1).awards.map(a=>[a.id,a.points]):[])
    const players=[...this.players.values()].map(p=>({...p,points:p.points-(hidden.get(p.id)||0)}))
    return {key:this.key,phase:this.phase,list:this.list,limit:this.limit,round:this.round,
      free:this.free,reportFull:this.reportFull,canSettle:this.canSettle,
      players:players.sort((a,b)=>b.points-a.points),
      history:pending?this.history.slice(0,-1):this.history};
  }
  get canSettle(){return this.phase==='result'&&performance.now()-this.resultAt>=30000}
}
