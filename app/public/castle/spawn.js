import {portalPosition} from './selection.js'

// Only the first server tick carries an arrival. Revealing an existing unit
// through fog of war must never make it look like a new spawn.
export function arrival(map,team,m,start){
 if(!m.arrival)return
 const gate=m.arrival==='gate'?portalPosition(map,map.paths[m.path][0]):m
 if(team.vision&&!team.vision.circles.some(([x,y,r])=>(gate.x-x)**2+(gate.y-y)**2<=r*r))return
 return {start,x:gate.x*.7+m.x*.3,y:gate.y*.7+m.y*.3,scale:m.boss?1.45:m.elite?1.15:1}
}
export function emerging(age){
 const t=Math.max(0,Math.min(1,age/520))
 return t*t*(3-2*t)
}
export const mistDuration=950
const wisps=[]
function wisp(index){
 if(wisps[index])return wisps[index]
 const tile=document.createElement('canvas')
 tile.width=60;tile.height=40
 const c=tile.getContext('2d')
 const colors=['#34387044','#5066a972','#709adaaf','#a3cbecc0','#d3f5ffe0']
 for(let y=0;y<20;y+=.5)for(let x=0;x<30;x+=.5){
  const u=x-15,v=(y-10)*1.45
  const shape=Math.min(Math.hypot(u,v+2),Math.hypot(u-7,v)-.4,Math.hypot(u+6,v-3))
  const d=9-shape+Math.sin(x*.77+y*.56+index)*1.2+Math.cos(y+2*index)
  if(d<0)continue
  c.fillStyle=colors[Math.max(0,Math.min(4,Math.floor((d-v*.36)/2.3)))]
  c.fillRect(x*2,y*2,1,1)
 }
 return wisps[index]=tile
}
export function drawMist(c,p,age,id){
 const u=Math.max(0,age/mistDuration)
 if(u>=1)return
 c.save()
 c.translate(Math.round(p.x),Math.round(p.y-6))
 const spread=Math.sqrt(u)*p.scale
 const fade=1-u*u*(3-2*u)
 for(let i=0;i<9;i++){
  const angle=i*2.4+id
  const x=Math.cos(angle)*spread*(24+i*4),y=Math.sin(angle)*spread*21-u*(12+i*2)
  const size=Math.round((1.3+u*.85+(i%3)*.22)*p.scale*5)
  c.globalAlpha=fade*(.73-i*.03)
  c.drawImage(wisp(i%3),Math.round(x)-size*3,Math.round(y)-size*2,size*6,size*4)
 }
 c.globalAlpha=fade
 for(let i=0;i<14;i++){
  const x=Math.round(Math.cos(i*2.4+id)*spread*42),y=Math.round(Math.sin(i*3.7)*12-u*(25+i*3))
  c.fillStyle=i%3?'#98deff':'#eaffff'
  c.fillRect(x,y,2,i%3?2:4)
 }
 c.restore()
}
