import {shape,line,circle,fade,noise} from './vector.js'
import {ground} from './physics.js'

// Colours run from deep shadow to the sunlit edges of the advancing wall.
const palettes={
  alpine:['#10233f','#25466a','#4474a0','#78b4d7','#b2e5f6','#edffff'],
  forest:['#1b1824','#372525','#583325','#93502e','#bf7a42','#ebaa63'],
  canyon:['#2a1226','#541e2d','#8a3132','#c34f32','#ed8145','#ffbf70'],
  desert:['#451d26','#813426','#b85521','#db812a','#ffb54b','#ffdd8b'],
  city:['#090e24','#191733','#35224b','#664475','#d96064','#ffbd62']
}
const clamp=v=>Math.min(1,Math.max(0,v))
const phase=v=>v-Math.floor(v)
const tau=Math.PI*2

function block(g,c,x,y,r,angle){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r)
  shape(g,c[1],[-1,-.38,-.3,-1,.71,-.8,1,.28,.24,.92,-.72,.6])
  shape(g,c[3],[-1,-.38,-.3,-1,.71,-.8,1,.28,.14,.12,-.72,.6])
  shape(g,c[4],[-1,-.38,-.3,-1,.71,-.8,.14,.12])
  shape(g,c[5],[-.3,-1,.71,-.8,.21,-.57])
  g.restore()
}
function pine(g,x,y,h,angle,snow){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(h/200,h/200)
  shape(g,'#301e21',[-7,0,-2,-164,4,-164,8,2,23,20,-2,9,-27,20])
  line(g,'#996446',3,[0,-66,2,-1,12,9])
  for(let i=0;i<4;i++){
    const a=53-i*9,b=-40-i*34
    shape(g,'#0e2931',[-a,b,0,b-65,a,b,8,b-15,0,b+4,-13,b-13])
    shape(g,snow?'#a6dbed':'#5a883a',[0,b-65,a,b,11,b-21,0,b-13,-15,b-25,-a,b])
    shape(g,snow?'#e4faff':'#8baa42',[0,b-65,a,b,0,b-39])
  }
  g.restore()
}
function tower(g,x,y,h,angle,seed){
  g.save();g.translate(x,y);g.rotate(angle)
  g.fillStyle='#100e2c';g.fillRect(-39,-h,78,h)
  g.fillStyle='#382853';g.fillRect(12,-h,26,h)
  line(g,'#ff6796',3,[37,0,37,-h,-38,-h])
  line(g,'#a673b2',3,[-9,-h,-9,-h-42])
  circle(g,-9,-h-42,4,'#ff456a')
  for(let j=12;j<h-10;j+=17){
    g.fillStyle=noise(seed+j)>.5?'#5adfea':'#6267ad'
    g.fillRect(-33,j-h,38,5)
    if(noise(j)>.28)g.fillRect(19,j-h,14,5)
  }
  line(g,'#ff9334',7,[-40,-70,-8,-87,-15,-53,18,-65,39,-92])
  g.restore()
}
function blast(g,x,y,r,seed){
  const light=g.createRadialGradient(x,y,0,x,y,r*1.6)
  light.addColorStop(0,'#ffec6f');light.addColorStop(.4,'#ff5424a8');light.addColorStop(1,'#ff322400')
  circle(g,x,y,r*1.6,light)
  for(let i=0;i<9;i++){
    const a=i*2.4+seed
    circle(g,x+Math.cos(a)*r*.47,y+Math.sin(a)*r*.52,r*(.27+noise(i)*.27),i<5?'#fc5622':'#ffa927')
  }
  circle(g,x,y,r*.54,'#fff6ab')
}
// These silhouettes break off in the middle distance, where the actual
// collision edge can still be several metres outside the camera.
function collapse(g,kind,c,x,t){
  for(let i=0;i<4;i++){
    const a=phase(t*.48+i*.25),f=a*a
    const u=x+50-a*270,v=490+f*148
    if(kind==='forest'||kind==='alpine'){
      pine(g,u,v,(kind==='forest'?450:270)+noise(i)*148,1.9*f-.14,kind==='alpine')
    }else if(kind==='city'){
      tower(g,u,v,305+noise(i+7)*190,.07+.94*f,i)
    }else if(kind==='canyon'){
      g.save();g.translate(u,v);g.rotate(.15+f*.79)
      const h=243+noise(i+6)*175
      shape(g,c[1],[-60,0,-36,-h,-14,-h-20,44,-h,73,0])
      shape(g,c[3],[-14,-h-20,44,-h,73,0,7,-90])
      for(let j=1;j<5;j++)line(g,c[2],8,[-34,-h+j*42,52,-h+j*42-10])
      line(g,c[0],6,[-40,-h+75,3,-h+106,-10,-h+123,54,-h+145])
      g.restore()
    }else{
      // Palm tops bend, tear away and disappear under the sand.
      g.save();g.translate(u,v);g.rotate(.45+f*1.8)
      line(g,c[1],14,[0,0,-18,-121,-6,-228])
      for(let j=-3;j<=3;j++)shape(g,c[2],[-7,-220,j*26,-280+j*6,j*49,-250+j*j*7,j*22,-258+j*7])
      g.restore()
    }
  }
}

function wall(g,kind,c,x,t){
  g.save();g.translate(x,0)
  g.fillStyle=fade(g,0,720,c[3],c[2],c[0])
  g.fillRect(-2000,-10,1945,770)
  for(let layer=0;layer<3;layer++){
    const shade=4-layer
    for(let i=0;i<10;i++){
      const n=noise(i+layer*20),a=t*1.6+n*tau
      const u=-99-layer*68+24*Math.sin(a)-38*Math.cos(i*.8)
      const v=i*88-30+18*Math.cos(a),r=74+n*62
      circle(g,u,v,r,c[shade])
      circle(g,u-r*.29,v+r*.17,r*.94,c[shade-1])
      circle(g,u+r*.69,v-r*.22,r*.42,c[shade])
      circle(g,u+r*.53,v-r*.09,r*.39,c[shade-1])
      if(kind==='alpine'||kind==='desert')
        shape(g,c[shade+1],[u+r*.7,v-r*.6,u+r*1.1,v-r*.28,u+r*.71,v-r*.39,u+r*.33,v-r*.81])
    }
  }
  if(kind==='desert'){
    for(let i=0;i<27;i++){
      const y=phase(noise(i)*3-t*.14)*830-50
      const u=85+50*Math.cos(y*.02+t*3)-noise(i+9)*180
      shape(g,c[i%2?4:3],[-425,y+42,u-50,y-10,u,y-7,u+52,y+28,u-38,y+3])
    }
  }
  if(kind==='city')for(let i=0;i<4;i++){
    const a=phase(t*.84+i*.25)
    blast(g,-27+noise(i)*100,188+112*i-a*81,Math.sin(a*Math.PI)*62,i)
  }
  for(let i=0;i<25;i++){
    const a=phase(t*(.45+noise(i)*.5)+noise(i+11))
    const y=880*a-70,x=-234+noise(i+43)*310+35*Math.sin(a*6)
    if(kind==='canyon'||kind==='forest'||kind==='city')
      block(g,c,x,y,9+noise(i)*((kind==='canyon'?84:49)),i+a*5)
    else circle(g,x,y,3+noise(i)*16,c[i%4+1])
  }
  g.restore()
}

// Tear up the cap in world space. Keep the intact lip exactly at the
// authoritative front and drop broken, rotating slabs into the chasm behind.
function tear(g,c,front,offset,z,w,h,trackX,t){
  if(front<0)return
  const lip=offset-ground(trackX)*z
  const end=Math.min(w+z,front)
  shape(g,fade(g,lip-2*z,lip+3*z,c[2]+'00',c[0],'#070e1d'),[0,lip-2*z,end,lip-2*z,end,lip,end-.38*z,lip+.62*z,end-.12*z,lip+1.25*z,end-z,h+6,0,h+6])
  for(let i=0;i<18;i++){
    const a=phase(t*1.45+noise(i))
    const dx=(a*7+noise(i+3)*1.3)*z
    const x=front-dx,y=offset-ground(trackX-dx/z)*z+z*(a*a*9-.86*Math.sin(a*Math.PI)+noise(i+2))
    if(x<-2*z||y>h+z)continue
    g.save();g.translate(x,y);g.rotate((noise(i)-.5)*a*6)
    const r=(.32+noise(i+7)*.51)*z
    shape(g,c[1],[-r,0,r,0,r*.42,r*1.62,-r*.52,r])
    shape(g,c[3],[-r,0,r,0,-r*.52,r])
    line(g,c[5],.1*z,[-r,0,r,0])
    if(i%3===0){
      line(g,'#1c263d',.25*z,[-r,0,r,0])
      line(g,'#ffb835',.2*z,[-r*.72,.08*z,-r*.51,-.08*z])
      line(g,'#ffb835',.2*z,[0,.08*z,r*.25,-.08*z])
    }
    g.restore()
  }
}
// Leave a broken skyline behind the wave instead of covering the ruins
// with a full-screen flash. The foreground rushes past the stopped camera.
function ruins(g,kind,c,wide,t,age){
  g.save()
  g.globalAlpha=clamp((age-.15)*3)
  g.fillStyle=fade(g,0,740,c[1],c[2],c[0])
  g.fillRect(0,0,wide,740)
  for(let i=0;i<wide/140+1;i++){
    const x=i*140,y=530+noise(i)*95
    if(kind==='city'){
      tower(g,x,y,145+noise(i)*320,(noise(i+2)-.5)*1.6,i)
      blast(g,x,y-80,48+12*Math.sin(t*7+i),i)
    }else if(kind==='alpine'||kind==='forest'){
      pine(g,x,y,200+noise(i)*250,.76+noise(i),kind==='alpine')
    }else block(g,c,x,y,119+noise(i)*106,noise(i))
  }
  for(let i=0;i<wide/59+3;i++){
    const x=i*59,y=559+noise(i)*102
    block(g,c,x,y,80+noise(i+8)*47,i)
    if(i%4===0){
      g.save();g.translate(x,y-44);g.rotate(noise(i)*1.9-1)
      line(g,c[0],14,[0,0,0,-94])
      shape(g,'#db3d3c',[0,-92,99,-92,51,-70,93,-49,0,-49])
      line(g,'#ffecd0',8,[17,-84,38,-71,17,-58])
      g.restore()
    }
    block(g,[c[0],c[0],c[1],c[1],c[2],c[3]],x,737,132,i)
  }
  g.restore()
}
export function drawDisaster(g,threat,w,h,px,z,offset,bikeX,t,reduced){
  const {design,distance,age}=threat,c=palettes[design]
  if(distance>=100)return
  const closing=age!=null
  const advance=closing?(reduced?1:clamp(age*1.65)):0
  const near=clamp(1-distance/100),loom=clamp(1-distance/50)
  const scale=h/740,wide=w/scale
  const edge=px-distance*z+advance*w*1.14
  const crest=px/scale*(1.04-1.6*Math.sqrt(1-loom))-28+advance*wide*1.14
  g.save()
  const sky=fade(g,0,h,c[0]+'dd',c[1]+'55',c[2]+'00')
  g.globalAlpha=near
  g.fillStyle=sky;g.fillRect(0,0,w,h)
  g.globalAlpha=1
  if(loom>0){
    g.save();g.scale(scale,scale)
    g.globalAlpha=clamp(loom*3)
    collapse(g,design,c,crest,t)
    wall(g,design,c,crest,t)
    if(closing)ruins(g,design,c,wide,t,reduced?1:age)
    g.restore()
    if(advance<.85)tear(g,c,edge,offset,z,w,h,bikeX-distance+advance*w*1.14/z,t)
  }
  if(!reduced){
    g.scale(scale,scale)
    g.globalAlpha=near
    for(let i=0;i<90;i++){
      const a=phase(noise(i+6)+t*(.68+noise(i)*.6))
      const x=crest-83+a*(230+noise(i)*310)
      const y=noise(i+8)*820-32-140*Math.sin(a*Math.PI)+112*a
      if(x<0||x>wide||a>near)continue
      if(i%9===0&&loom>.35)block(g,c,x,y,3+noise(i+12)*11,8*a+i)
      else line(g,design==='city'?'#ff9b37':c[i%3+3],1+noise(i)*3,[x,y,x+8+noise(i)*33,y+12*a-6])
    }
  }
  g.restore()
}
