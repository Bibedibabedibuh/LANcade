import {ground,LENGTH} from './physics.js'
import {circle,fade,line,noise,shape} from './vector.js'

// Six different crowd strips. Only the rise and fall of each row is animated.
let fans
function crowd(){
  const el=document.createElement('canvas')
  el.width=600;el.height=720
  const g=el.getContext('2d')
  g.lineJoin=g.lineCap='round'
  for(let j=0;j<6;j++){
    g.save();g.translate(0,120*j)
    g.beginPath();g.rect(0,0,600,120);g.clip()
    for(let k=0;k<14;k++){
      const n=j*14+k,x=(k+.5)*600/14,y=55+noise(n)*19
      const coat=['#385279','#476794','#345880','#67859d','#ae5562','#cd8d54','#419892'][Math.floor(noise(n+15)*7)]
      g.save();g.translate(x,y)
      for(const d of [-1,1]){
        const v=12-54*noise(n+d*107),u=d*(16+noise(n-3)*13)
        line(g,coat,10,[d*13,23,d*21,17+v*.45,u,v])
        circle(g,u,v,5,'#253756')
      }
      shape(g,coat,[-20,65,-17,20,0,9,16,19,21,65])
      shape(g,'#1b2b4d7a',[-20,65,-17,20,3,33,12,65])
      circle(g,0,2,12,'#233753')
      if(n%3){
        shape(g,n%4?'#668196':'#ce765a',[-13,-2,-10,-10,-5,-14,6,-13,12,-7,14,0])
        line(g,'#99b6bf',3,[-12,-3,15,-1])
      }else line(g,'#ba9b7d',5,[-10,13,9,17,14,32])
      g.restore()
    }
    g.restore()
  }
  return el
}

function floodlight(g){
  line(g,'#293e59',.17,[0,0,0,-6])
  line(g,'#8ba4b5',.04,[-.06,0,-.06,-6])
  line(g,'#30445b',.09,[-.7,-5.7,0,-4.95,.7,-5.7])
  shape(g,fade(g,-6,-2,'#fff5b960','#fff6ce00'),[-1,-6,1,-6,3,-2,-3,-2])
  shape(g,'#23364f',[-1,-6.55,1,-6.55,.88,-5.76,-.88,-5.76],'#68889d',.045)
  for(let k=-2;k<=2;k++)for(let j=0;j<2;j++)
    circle(g,k*.35,-6.32+j*.32,.126,'#fffde0','#d3c197',.025)
  const glow=g.createRadialGradient(0,-6.1,0,0,-6.1,1.52)
  glow.addColorStop(0,'#fff6b8a8');glow.addColorStop(1,'#ffecbe00')
  g.fillStyle=glow;g.fillRect(-1.52,-7.62,3.04,3.04)
}

export function stadium(g,left,right,t){
  if(right<LENGTH-290)return
  fans??=crowd()
  for(let i=Math.floor((left-6)/6);i*6<right+5;i++){
    const x=i*6
    if(x<LENGTH-290)continue
    g.save();g.translate(x,-ground(x)-.3)
    if(i%3===0)floodlight(g)
    g.fillStyle='#324969';g.fillRect(0,-2.61,6.01,17)
    for(let j=0;j<3;j++){
      const row=(i*3+j)%6,y=-3.37+j*.74+.049*Math.sin(t*7+i*2+j)
      // Leave a transparent gutter above the silhouettes for linear filtering.
      g.drawImage(fans,0,row*120+3,600,117,0,y+.03,6,1.17)
      line(g,'#6e8aa3',.046,[0,y+1.05,6,y+1.05])
    }
    g.fillStyle=fade(g,-3,-.74,'#b4d4e725','#132c52aa')
    g.fillRect(0,-3,6,2.4)
    g.fillStyle='#1f314e';g.fillRect(0,-.92,6.01,.92)
    line(g,'#87a6b8',.052,[0,-.92,6,-.92])
    line(g,i%2?'#468994':'#a36250',.04,[0,-.78,6,-.78])
    for(let k=0;k<3;k++){
      const u=2.28+k*.57
      shape(g,i%2?'#57969e':'#ac6957',[u,-.67,u+.27,-.67,u+.52,-.43,u+.27,-.19,u,-.19,u+.24,-.43])
    }
    g.restore()
  }
}
