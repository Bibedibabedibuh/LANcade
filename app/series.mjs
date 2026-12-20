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
    this.limit=list.some(id=>id==='kickring'||id==='dagebaem')?8:12;
    this.players=new Map();
    this.history=[];
    this.phase='pick';
    this.round=0;
  }
  get game(){return this.list[this.round]}
  get active(){return this.phase==='playing'||this.phase==='result'}
  get key(){return this.id+'/'+this.round+'/'+this.phase}
  profile({id,name,avatar,avatarUrl}){
    const player=this.players.get(id);
    if(player)Object.assign(player,{name,avatar,avatarUrl});
  }
  choose(user,priority){
    if(this.phase!=='pick' && (this.phase!=='break'||this.players.has(user.id)))
      throw new Error('Die Priowahl ist für dich schon abgeschlossen.');
    if(priority===null){
      this.players.delete(user.id);
      return;
    }
    const first=this.phase==='pick'?0:this.round+1;
    if(!Number.isInteger(priority)||priority<first||priority>=this.list.length)
      throw new Error('Wähle eine noch offene Runde.');
    const reserve=user.id!==this.hostId&&!this.players.has(this.hostId)?1:0;
    if(!this.players.has(user.id)&&this.players.size+reserve>=this.limit)
      throw new Error('Die Session ist voll.');
    this.players.set(user.id,{id:user.id,name:user.name,avatar:user.avatar,avatarUrl:user.avatarUrl,points:0,priority});
  }
  start(online,skip=false){
    if(this.phase!=='pick'&&this.phase!=='break')throw new Error('Warte auf die nächste Runde.');
    if(!this.players.has(this.hostId))throw new Error('Wähle zuerst dein Priospiel.');
    const index=this.phase==='pick'?0:this.round+1;
    if(!skip&&this.list[index]==='jetoni'&&![...online].some(id=>id!==this.hostId&&this.players.has(id)))
      throw new Error('Jetoni Wars braucht mindestens zwei aktive Spieler. Ein weiterer Gast kann jetzt sein Priospiel wählen.');
    this.round=index;
    this.phase='playing';
  }
  // Accept one final result per room. Hosts may skip a round but never enter a score.
  finish({places,participants}){
    if(this.phase!=='playing')return false;
    const played=new Set(participants);
    const awards=[];
    for(const [rank,base] of [5,3,1].entries()){
      for(const id of places[rank]||[]){
        const player=this.players.get(id);
        if(!player||!played.delete(id))continue;
        const bonus=player.priority===this.round;
        const points=base*(bonus?2:1);
        player.points+=points;
        awards.push({id,place:rank+1,points,bonus});
      }
    }
    this.history.push({awards,skipped:false});
    this.phase='result';
    return true;
  }
  settle(){
    if(!this.active)return;
    if(this.phase==='playing')this.history.push({awards:[],skipped:true});
    this.phase=this.round===this.list.length-1?'done':'break';
  }
  snapshot(){
    return {key:this.key,phase:this.phase,list:this.list,limit:this.limit,round:this.round,
      players:[...this.players.values()].sort((a,b)=>b.points-a.points),
      history:this.history};
  }
}
