import {tacticalMatch,tacticalTick} from '../app/games/triggerfriends/tactics.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
// Run from the project root. Six development seeds and twelve independent
// repeat runs, two side assignments per match and three difficulty settings.
mkdirSync('out/trigger-squad',{recursive:true})
const results=[]
for(const mode of [3,4])for(let a=0;a<5;a++){
 const stats={sampleCT:0,sampleT:0,name:'',matches:0,rounds:0,ends:{},teamCT:0,teamT:0,plants:0,rescues:0,defuses:0,team0:0,team1:0,seconds:0,teams:[]}
 for(const seed of [140,241,342,443,544,645,...Array.from({length:12},(_,i)=>7351+191*i)]){
 const players=Array.from({length:12},(_,i)=>({id:'s'+i,avatar:i,name:'Bot'+i,team:i%2,online:true,level:seed%3}))
 const s=tacticalMatch(players,seed,a,{mode,winTarget:3,switchAt:2})
 stats.name=s.map.name
 while(s.phase!=='finished'&&s.t<60000){
 const planted=s.planted,rescued=s.rescued,stage=s.stage,score=s.score.slice()
 tacticalTick(s)
 if(!planted&&s.planted)stats.plants++
 if(s.rescued>rescued)stats.rescues++
 if(stage==='live'&&s.stage==='result'){
 if(s.reason.includes('entschärft'))stats.defuses++
 const ct=s.players[0].role===0?0:1
 const won=s.score[ct]!==score[ct]
 stats[won?'teamCT':'teamT']++
 if(seed>=7351)stats[won?'sampleCT':'sampleT']++
 stats.ends[s.reason]=(stats.ends[s.reason]||0)+1
 stats.rounds++
 }
 }
 if(s.phase!=='finished'||s.places.flat().length!==12)throw Error(s.map.name)
 stats.matches++;stats.seconds+=s.t/60;stats.team0+=s.score[0];stats.team1+=s.score[1]
 stats.teams.push(s.score)
 }
 results.push(stats)
 console.log(stats.name,stats.rounds,stats.teamCT,stats.teamT,stats.rescues,stats.sampleCT,stats.sampleT)
}
writeFileSync('out/trigger-squad/Runden-12.json',JSON.stringify(results,null,2))
