// The supplied MIDI set has no dedicated result tracks. Use the short
// titles once on the final ranking, after all achievement bonuses.
export const tracks={
 setup:['intro'],throneSetup:['intro2'],
 alliance:['human1','human2','human3','allianc1','allianc2','allianc3','allianc4','human2-2'],
 horde:['orc1','orc2','orc3','horde1','horde2','horde3','horde4'],
 won:['title'],lost:['title2']
}
export const battleMusic=land=>[2,3,5].includes(land)?'horde':'alliance'
export function score(player=new Audio()){
 let phase='',index=0,timer,muted=false
 const volume=.22
 function resume(){
    if(globalThis.LANcadeAudio?.music===false)return
  if(phase&&!muted&&player.paused&&player.getAttribute('src')&&!player.ended){
   player.play().catch(err=>{
    if(!['AbortError','NotAllowedError'].includes(err.name))console.warn('Castle Carnage Musik',err)
   })
  }
 }
 function start(){
  player.pause()
  if(!phase){player.removeAttribute('src');player.load();return}
  player.src=new URL('./music/'+tracks[phase][index]+'.ogg',import.meta.url).href
  player.loop=phase==='setup'||phase==='throneSetup'
  player.volume=volume
  resume()
 }
 player.onended=()=>{
  if(!phase||tracks[phase].length===1)return
  index=(index+1)%tracks[phase].length
  timer=setTimeout(start,2000)
 }
 return {
  resume,
  mute(value){muted=value;if(value)player.pause();else resume()},
  change(next){
   if(next===phase)return
   clearTimeout(timer)
   phase=next
   index=next==='alliance'||next==='horde'?Math.floor(Math.random()*tracks[next].length):0
   if(player.paused||muted)return start()
   const fade=()=>{
    if(player.volume<=.025)return start()
    player.volume-=.025
    timer=setTimeout(fade,30)
   }
   fade()
  }
 }
}
