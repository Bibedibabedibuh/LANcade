import {silkColor} from './sprites.js'
import {arcadeKit} from './portraits.js'

// The nose follows measured positions up to the exact winning instant.
function position(points,time){
  const n=points.findIndex(([t])=>t>=time)
  if(n<=0)return points[n<0?points.length-1:0][1]
  const [a,x]=points[n-1],[b,y]=points[n]
  return x+(time-a)/(b-a)*(y-x)
}

function gallop(c,x,y,phase,silk){
  c.save()
  c.translate(Math.round(x)-78,y)
  const ink='#211330',fur='#bc5635',shine='#f4944e'
  function line(color,width,...v){
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round'
    c.beginPath();c.moveTo(v[0],v[1])
    for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1])
    c.stroke()
  }
  for(const side of [1,-1])for(const leg of [1,-1]){
    const a=phase+leg*.7+(side<0?2.6:0),root=27+side*16
    const knee=root+9*Math.sin(a),hoof=knee+13*Math.sin(a-.8)
    const h=25-10*Math.max(0,Math.cos(a))
    line(ink,6,root,1,knee,12,hoof,h)
    line(leg<0?'#693242':fur,4,root,1,knee,12,hoof,h-3)
  }
  line(ink,6,12,-4,-1,-6,-12,5*Math.sin(phase))
  line(ink,22,12,0,43,0);line(fur,18,12,0,43,0)
  line(ink,15,45,0,58,-16,72,-10);line(fur,11,45,0,58,-16,72,-10)
  line(shine,3,7,-4,40,-4);line(ink,3,55,-13,55,-22)
  c.fillStyle=ink;c.fillRect(61,-17,3,3);c.fillRect(74,-11,4,4)
  const bob=2*Math.sin(phase)
  line(ink,12,23,-11,36,-26+bob);line(silk,9,23,-11,36,-26+bob)
  line(ink,6,35,-24+bob,43,-17,51,-19)
  line(silk,4,35,-24+bob,43,-17,51,-19)
  line(ink,8,24,-10,33,-6,26,5);line('#fffadd',5,24,-10,33,-6,28,2)
  line(ink,13,42,-30+bob,42,-31+bob)
  line(silk,8,41,-33+bob,43,-33+bob)
  c.restore()
}

export function showPhoto(state,tone,id){
  const root=document.getElementById('photo')
  const visible=state.photo&&state.report?.elapsed<0
  root.hidden=!visible
  if(!visible)return
  const c=root.querySelector('canvas').getContext('2d')
  const riders=state.photo.map(row=>state.players.find(p=>p.id===row.id))
  const fun=globalThis.lcPersonal?.comments!==false&&riders.some(p=>arcadeKit(p.portrait)&&p.id===id)
  const [winner,second]=riders,delta=second.finishAt-winner.finishAt
  const start=performance.now()-state.report.elapsed-3800
  const reduced=globalThis.LANcadeMotion?.matches
  let drum=-1
  function frame(){
    if(root.hidden)return
    const age=performance.now()-start
    if(age>=3800){root.hidden=true;return}
    const reveal=age>=2100
    const time=winner.finishAt-(reduced?0:Math.max(0,2100-age)*.44)
    if(!reveal&&Math.floor(age/95)>drum){
      drum=Math.floor(age/95)
      tone(130,.07,.045,54)
    }
    c.fillStyle='#281e47';c.fillRect(0,0,480,180)
    state.photo.forEach(({points},i)=>{
      const p=riders[i],y=90*i
      c.fillStyle=i?'#854339':'#a4523b';c.fillRect(0,y+19,480,69)
      c.fillStyle='#ffd492';c.fillRect(0,y+82,480,2)
      c.fillStyle=silkColor(p);c.fillRect(8,y+3,6,13)
      c.fillStyle='#fff9dd';c.font='bold 13px monospace';c.fillText(p.name,21,y+14,280)
      // Even a decisive lead can be less than one pixel at this scale.
      // Keep the measured positions and reveal the official rank per lane.
      if(reveal){
        c.fillStyle='#211330';c.fillRect(8,y+32,56,36)
        c.fillStyle=p.place===1?'#ffe157':'#fff9dd'
        c.font='bold 26px monospace';c.fillText('#'+p.place,20,y+59)
      }
      gallop(c,397-(state.trackLength-position(points,time))*10,y+56,time/72+i,silkColor(p))
    })
    for(let i=0;i<36;i++){
      c.fillStyle=i%2?'#fff':'#201527';c.fillRect(398,i*5,5,5)
    }
    c.fillStyle='#ffec50';c.fillRect(397,0,1,180)
    const en=document.documentElement.lang==='en'
    root.querySelector('strong').textContent=!reveal?(fun?(en?'A joint finish?':'Gleichzeitig gekommen?'):en?'Slow motion':'Zeitlupe'):
      second.place===winner.place?(en?'Dead heat!':'Gleichstand!'):winner.name+'  ·  '+Math.round(delta)+' ms '+(en?'ahead':'Vorsprung')
    requestAnimationFrame(frame)
  }
  frame()
}
