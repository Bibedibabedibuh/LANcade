// Small native-resolution reliefs. Each skin stores its height and material.
// Light arrives from the upper right, shared with the ground installations.
const paints=[
  [154,161,174],[98,105,117],[58,61,73],[190,195,201],
  [179,45,34],[32,112,162],[203,137,35],[60,86,87],
  [33,52,74],[112,122,106],[25,26,34],[124,66,50]
]
const sq=x=>x*x
const clamp=x=>Math.min(1,Math.max(0,x))
// Roll the hull around its longitudinal axis before lighting it. Resolve the
// side walls and overlapping wings by depth, keeping the canopy above the nose.
const angle=bank=>bank*.158
export const rollX=(x,z,bank=0)=>Math.round(x*Math.cos(angle(bank))+(z-4)*Math.sin(angle(bank)))
function relief(c,model,bank=0,palette=paints,flight=false){
  const n=c.canvas.width,m=n/2
  const height=new Float32Array(n*n),skin=new Int8Array(n*n).fill(-1)
  for(let y=-m;y<m;y++)for(let x=-m;x<m;x++)model(Math.abs(x),y,(z,k)=>{
    const i=(y+m)*n+x+m
    height[i]=z;skin[i]=k
  },x)
  if(bank){
    const src=height.slice(),material=skin.slice(),sin=Math.sin(angle(bank)),cos=Math.cos(angle(bank))
    skin.fill(-1)
    for(let i=0;i<material.length;i++){
      if(material[i]<0)continue
      const x=i%n-m
      for(let z=src[i];z>=0;z--){
        const j=i-x+Math.round(x*cos+(z-4)*sin)
        const depth=12+(z-4)*cos-x*sin
        if(skin[j]!==-1&&height[j]>=depth)continue
        height[j]=depth
        skin[j]=z===src[i]?material[i]:z===src[i]-1?1:2
      }
    }
  }
  const out=c.createImageData(n,n)
  for(let i=n;i<n*(n-1);i++){
    const k=skin[i]
    if(k<0)continue
    const z=height[i],x=i%n,y=i/n|0
    const slope=(a,b)=>Math.max(-2.2,Math.min(2.2,(a-b)*.5))
    const sample=j=>skin[j]<0&&bank?z-3:height[j]
    const dx=slope(sample(i-1),sample(i+1)),dy=slope(sample(i-n),sample(i+n))
    const dot=clamp((.55*dx-.52*dy+.65)/Math.sqrt(1+dx*dx+dy*dy))
    const spec=clamp((.29*dx-.27*dy+.918)/Math.sqrt(1+sq(dx)+sq(dy)))
    // Sample only occupied texels. After rolling, an empty cell may still
    // contain a height from the unrotated hull.
    let occlusion=1
    for(let d=1;d<=5;d++){
      const j=i-d*(n-1)
      if(skin[j]>=0&&height[j]>z+d*1.14){occlusion=.47+d*.045;break}
    }
    const grain=((x*23+y*19+x*y*11)%13-6)*.005
    const l=Math.round((.20+.94*dot+grain)*19)/19*occlusion
    // A broad sky reflection runs along the engine cowls. The narrow
    // specular streak travels across the cylinder as the craft banks.
    const rim=skin[i+1]<0||skin[i-n]<0
    const metal=k<4||k===9||k===13
    const sky=metal?Math.max(0,1-Math.abs(dx-.26)*2.8)*Math.max(0,1-Math.abs(dy)*1.3):0
    const glint=(Math.pow(spec,k===8?15:29)*(k===8?178:k===10?5:metal?89:29)+
      (rim&&k!==10?dot*46:0)+sky*35)*occlusion
    const lower=(skin[i+n]<0||skin[i-1]<0)&&!rim
    // Keep lacquer saturated in a turn. A cool secondary bounce picks out
    // the shaded sides, with a thin dark seam under raised armour.
    const lip=flight&&[i-1,i+1,i-n,i+n].some(j=>skin[j]>=0&&height[j]-z>1.65)
    const bounce=flight?(1-dot)*occlusion:0
    // Broken sky band on polished panels and a sharper horizon on glass.
    const band=flight&&metal?Math.max(0,1-Math.abs(dy+.12+dx*.17)*5)*occlusion:0
    const glass=flight&&k===8?Math.max(0,1-Math.abs(dy+.33)*3.1):0
    for(let b=0;b<3;b++){
      let value=palette[k][b]*l+glint*(.97+b*.04)
      if(flight){
        if(!metal&&k!==8&&k!==10)value=palette[k][b]*(.26+.89*dot)*occlusion+glint*.48
        value=(value+bounce*(16+b*7))*(lip?.73:1)
        if(!lip)value+=band*(10+8*b)+glass*(40+22*b)
        if(lower&&metal)value+=bounce*(12+b*15)
      }
      out.data[i*4+b]=Math.round(value*(lower?.64:1)/5)*5
    }
    out.data[i*4+3]=255
  }
  c.save()
  c.resetTransform()
  c.putImageData(out,0,0)
  c.restore()
}
export const jets=[7,5,10]
export function hazard(c,type,s,frame=0){
  const turn=frame*Math.PI/(type==='mine'?32:16)
  const sin=Math.sin(turn),cos=Math.cos(turn)
  const turret=type==='turret'
  relief(c,(x,y,put,signed)=>{
    const d=Math.hypot(x,y)
    if(type==='rock'){
      const u=signed*cos+y*sin
      y=y*cos-signed*sin;signed=u
      const theta=Math.atan2(y,signed)
      const a=18+1.6*Math.sin(theta*5)+1.2*Math.sin(theta*7+s)
      const cracks=Math.sin(signed*.44+y*.73)*.57+Math.cos(y*.47-signed*.11)*.85
      if(d>a+cracks)return
      let z=Math.sqrt(a*a-Math.min(d,a)**2)*.74+cracks
      for(const [u,v,r] of [[-5,-6,5],[6,4,4],[3,12,2],[-8,6,3]]){
        const dist=Math.hypot(signed-u,y-v)
        if(dist<r)z-=(r-dist)*1.46
      }
      put(z,s===4?0:s===6||s===1?11:9)
      return
    }
    const tooth=Math.cos(8*(Math.atan2(signed,y)-turn))
    if(!turret&&d<13&&tooth>.26)put(2+tooth*2,d<10?2:d<11?6:3)
    const rad=turret?13:9
    if(d<=rad)put(3+Math.sqrt(rad*rad-d*d)*.5,d>rad-1?2:tooth>.65?0:1)
    if(d<rad-2)put(5,d>rad-3?10:turret?9:4)
    if(d<rad*.6)put(7+Math.sqrt(sq(rad*.6)-d*d)*.82,turret?9:d>4?1:4)
    if(turret){
      const cross=Math.abs(signed*cos-y*sin),along=y*cos+signed*sin
      if(cross<6&&along>=-7&&along<=4)put(12-.4*cross,along<-4?2:cross>4?0:9)
      if(cross<3&&along>=-5&&along<-2)put(12,along<-4?10:5)
      if(cross>=1.5&&cross<=4.5&&along>=0&&along<=15)
        put(13-Math.abs(3-cross),along>14?10:along>11?1:along>9?3:along>6?2:0)
    }
  },0,paints,type!=='rock')
  if(type==='mine'){
    c.fillStyle='#ffae30';c.fillRect(-2,-2,5,5)
    c.fillStyle='#fff4ae';c.fillRect(-1,-1,3,3)
  }
}
// Coordinates are in native pixels. The cowl is modelled from the outlet
// towards the intake, so the same ribs and lip work in either direction.
function cowl(put,u,t,r,length,metal,band){
  if(u>r||t<0||t>length-Math.max(0,u-1))return
  const z=4+3.1*Math.sqrt(1-sq(u/(r+.16)))
  if(t<=3)return put(z-.9,t===0||t===3?10:u%2?1:0)
  if(t<=7&&u<r)return put(z-.55,t%2?2:10)
  if(t>=length-3&&u<r)return put(z-.8,t===length?3:t===length-3?1:10)
  put(z,t===8?1:t===10||t===11?band:metal)
}
function lance(put,u,t,end,paint){
  if(u>1||t<0||t>end)return
  put(4.4-u-(t<4?.9:0),t<3?2:t===3?3:t===4?10:t<7?paint:t===end?2:0)
}
function glass(put,x,y,w,h,z){
  const r=sq(x/w)+sq(y/h)
  if(r<=1.5)put(z-.75,2)
  if(r<=1)put(z+1.55*(1-r),8)
}
const span=[17,15,20]
export const canopy=[-7,-5,-8]
export function fighter(c,s,bank=0,color){
  const phantom=s===1,titan=s===2,base=[0,1,0][s]
  const rgb=color?.slice(1).match(/../g).map(hex=>parseInt(hex,16))
  const palette=rgb?[...paints,rgb,rgb.map((v,i)=>paints[base][i]*.81+v*.19)]:paints
  const paint=rgb?12:4+s,alloy=rgb?13:base
  const a=span[s],j=jets[s]
  relief(c,(x,y,put)=>{
    // Three separate wing plans. Flaps catch the light independently
    // of the wing and the inboard edge sinks beneath the engine pylon.
    const front=Math.round(phantom?6-x*1.14:titan?-10+Math.max(0,x-8)*.55:-14+x*1.16)
    const rear=Math.round(phantom?15-x*.98:titan?12-Math.max(0,x-12)*.59:8+x*.3)
    const v=y-front,b=rear-y
    if(x<=a&&v>=0&&b>=0){
      const z=2+(a-x)*.12+1.65*Math.sin(Math.PI*v/(b+v))
      put(z,v===0?3:v<=3?paint:b===0?2:b===2?1:alloy)
      if(b===3&&x>j+2)put(z+.35,3)
      if(titan&&x>=14&&v>=5&&b>=4)put(z-.2,x===14?2:x===18?3:1)
    }
    if(phantom){
      // Forked swept tail, long dark nose and paired forward outriggers.
      if(x>=3&&x<=9&&y>=x+1&&y<=x+9)put(4-(x-3)*.26,y>=x+6?paint:alloy)
      lance(put,Math.abs(x-14),y+15,16,paint)
      if(x<=8&&y>=-7+x&&y<=9)put(4.1-x*.2,x===7?paint:1)
    }else if(titan){
      lance(put,Math.abs(x-18),y+12,19,paint)
      if(x>=14&&x<=16&&y>=-8&&y<=8)put(5-Math.abs(x-15),y<-4?2:y<0?paint:y===6?10:1)
      if(x>=4&&x<=8&&y>=-14+x*.5&&y<=12)put(5,x===6?10:1)
    }else{
      lance(put,Math.abs(x-16),y+1,12,paint)
      if(x>=3&&x<=9&&y>=5&&y<=18-Math.abs(x-5))put(4,y>=14?paint:1)
      if(x<=6&&y>=-15+x&&y<1)put(5,x===5?1:3)
    }
    cowl(put,Math.abs(x-j),14-y,titan?4:phantom?2:3,titan?24:phantom?17:21,alloy,paint)
    if(titan&&Math.abs(x-j)<4&&y>=-4&&y<=2){
      put(7-.35*Math.abs(x-j),y===-4?2:y===-3?3:y<0?paint:1)
      if(x===j&&y>=0)put(7.5,10)
    }
    // Raised tail fins along the outside of each exhaust.
    if(x===j+(phantom?1:2)&&y>=4&&y<=12)put(7.5,y<7?3:paint)
    const nose=titan?-18:-21
    const width=phantom?Math.min(3.3,(y-nose+2)*.21,(16-y)*.36):
      titan?Math.min(5.8,(y-nose+3)*.71,(15-y)*.86):
      Math.min(4.2,(y-nose+2)*.32,(16-y)*.55)
    if(y>=nose&&x<=width){
      const z=5+(titan?4:3)*Math.sqrt(1-sq(x/(width+.3)))
      put(z,y<=nose+2?2:y<-12&&x<2?paint:alloy)
      if(titan&&x===4)put(z+.2,y>4?2:paint)
      if(y>=0&&x<3){
        put(z,y===0||y===11?1:alloy)
        if(x===0&&y>=2&&y<=12)put(z+.75,y<9?paint:1)
        if(x===2&&y>=4&&y<=9)put(z-.45,y%2?10:1)
        if(y>=13)put(z-.5,2)
      }
      glass(put,x,y-canopy[s],titan?3.5:2.35,phantom?6:5,8.35)
    }
  },bank,palette,true)
  const u=rollX(0,9,bank),v=canopy[s]
  c.fillStyle='#11233b';c.fillRect(u-1,v-3,3,7)
  c.fillStyle='#28648e';c.fillRect(u-1,v-3,3,4)
  c.fillStyle='#69b9df';c.fillRect(u,v-4,2,4)
  c.fillStyle='#d5faff';c.fillRect(u+1,v-3,1,2)
  c.fillStyle='#3f84a6';c.fillRect(u,v+1,1,2)
}
export function cruiser(c){
  relief(c,(x,y,put)=>{
    const v=Math.abs(y)
    if(x<=64&&v<=9){
      put(y%4===0?2:3,2)
      if(x>40&&x<55&&v<7)put(3.2+Math.cos(y*1.1),x%6?1:2)
    }
    if(x<=48&&v<25-Math.max(0,x-31)*.84){
      put(4,x%8===0||v%7===0?2:1)
      if(x>37&&v<11)put(6,7)
      if(x>=40&&x<=46&&v<16){
        const z=5+Math.sqrt(16-sq(x-43))
        put(z,v===12||v===14?2:y>7?6:1)
        if(v<5&&x>40&&x<46)put(z-.75,y%3?10:1)
      }
    }
    if(x>=19&&x<40&&v<=23){
      const u=(x-19)%10
      put(7+Math.sin(u*.32)*1.6,u===0?2:0)
      if(y<-14)put(6,u%3===0?1:10)
      if(y>=-10&&y<2&&u>1&&u<9)put(8,y%3?2:1)
      if(y===4||y===5)put(8,u<2?2:4)
      if(v>17&&u>1&&u<8)put(8,y>0?1:2)
      if(v>18&&u>2&&u<7)put(8.7,y>0?u%2?3:2:10)
    }
    if(x<=18&&v<=29-Math.max(x-9,0)){
      put(8+Math.min(3,(18-x)*.6),x===14||y===-18?1:0)
      if(v>21&&x<11)put(10.3+Math.cos(x*1.6),x%4===0?1:2)
      if(x>=13&&x<=16&&v<23)put(10.7+Math.sin((x-13)*1.07),v===18?6:v%8===0?2:3)
      if(y<-10&&y>=-19&&x<=12)put(12,x>9?2:1)
      if(y===-14&&x<10)put(12,8)
      if(y>14&&x>=6&&x<11)put(13,x===9?1:2)
    }
    const rad=Math.hypot(x,y-2)
    if(rad<13)put(12+Math.sin(rad*1.1),rad<8?10:1)
    if(rad<6)put(12+Math.sqrt(36-rad*rad)*.5,4)
  })
  for(const d of [-1,1]){
    for(let i=0;i<5;i++){
      c.fillStyle=i%2?'#e1c47b':'#c3eeff'
      c.fillRect(d*(1+i*2),-14,1,1)
    }
    c.fillStyle='#ffae4c'
    c.fillRect(d*44,6,2,1)
    c.fillRect(d*22,-19,1,1)
  }
  c.fillStyle='#ffa421';c.fillRect(-2,0,5,5)
  c.fillStyle='#fff4a8';c.fillRect(-1,1,3,3)
}
// The wake and the relief share the same outlet coordinates. Raiders
// overtake from behind and have their engines on the opposite end.
export const outlets={
  wing:[6,-10,1],sweeper:[8,-10,1],dart:[5,-10,1],heavy:[12,-13,3],
  needle:[4,-8,1],interceptor:[9,-12,1],sniper:[9,-14,2],raider:[7,12,1],
  layer:[13,-13,2],carrier:[16,-17,3],talon:[8,-12,1]
}
export const lateralJets={falcon:[5,-11,1],manta:[7,-10,2],corsair:[10,-17,2]}
export function headingVector(pose){
  const a=pose*Math.PI/32
  return [Math.sin(a),Math.cos(a)]
}
function foil(put,x,y,tail,lead,metal,band){
  const a=Math.round(tail),b=Math.round(lead)
  if(y<a||y>b)return
  const z=2.8+1.6*Math.sin(Math.PI*(y-a)/(b-a+1))-x*.055
  put(z,y===a?2:y===b?3:b-y<=3?band:metal)
}
function fuselage(put,x,y,tail,nose,width,metal,band){
  const w=Math.min(width,(nose-y+2)*.6,(y-tail+3)*.74)
  if(x>w||y<tail||y>nose)return
  const z=4+3.9*Math.sqrt(1-sq(x/(w+.35)))
  put(z,y===tail?2:y<=tail+3?band:metal)
  if(y>=tail+4&&y<=-2&&x<width*.55)put(z-.45,y%2?10:1)
  if(x===0&&y>nose-3)put(z,band)
}
const frames={
  falcon(x,y,put){
    // Narrow scarlet pursuit wing, extended nose and twin brass tips.
    if(x<=10)foil(put,x,y,-6-.44*x,9-1.42*x,4,3)
    if(x===10&&y>=-11&&y<=-4)put(3.2,y<-8?2:6)
    cowl(put,Math.abs(x-5),y+11,2,15,1,6)
    fuselage(put,x,y,-8,15,3.2,4,0)
    glass(put,x,y-4,2,3.5,8)
  },
  manta(x,y,put){
    // Blue gull wings curve forward around the inset cockpit.
    if(x<=15)foil(put,x,y,-8+.048*x*x,7+.034*(x-6)**2,5,0)
    lance(put,Math.abs(x-14),12-y,11,5)
    cowl(put,Math.abs(x-7),y+10,3,17,0,5)
    fuselage(put,x,y,-11,11,4.7,5,3)
    glass(put,x,y-3,3,3.3,8)
    if(y===8&&x<3)put(6,6)
  },
  corsair(x,y,put){
    // Armoured broadside ship with paired outriggers and a dorsal turret.
    if(x<=16)foil(put,x,y,-12+x*.37,14-x*.58,9,6)
    lance(put,Math.abs(x-15),12-y,20,6)
    cowl(put,Math.abs(x-10),y+17,3,28,9,6)
    if(x>=7&&x<=13&&y>=-4&&y<=5)
      put(7-.32*Math.abs(x-10),y===-3?2:y===3?6:y<0?9:0)
    if(x===6&&Math.abs(y)<12)put(5,y%3?2:0)
    fuselage(put,x,y,-16,19,5.7,9,6)
    glass(put,x,y-10,3.5,3.2,8)
    const r=Math.hypot(x,y+3)
    if(r<=6)put(8,r<5?2:0)
    if(r<=4)put(9+Math.sqrt(16-r*r)*.65,r>3?9:6)
    if(x===2&&y>11&&y<=18)put(6,y<16?1:2)
  },
  talon(x,y,put){
    if(x<=12)foil(put,x,y,-6+x*.32,7-x*.35,11,6)
    lance(put,Math.abs(x-11),13-y,16,6)
    cowl(put,Math.abs(x-8),y+12,2,21,6,11)
    if(x===5&&Math.abs(y)<6)put(5,y%3?2:0)
    fuselage(put,x,y,-10,10,4,11,6)
    glass(put,x,y-2,2.4,3.2,8)
    if(x<2&&y>=7)put(7,3)
  },
  wing(x,y,put){
    // Wide bat wing with a cut-out trailing edge and brass tip rails.
    if(x<=13)foil(put,x,y,-5-Math.abs(x-5)*.8,9-x*.88,7,6)
    lance(put,Math.abs(x-12),1-y,11,7)
    cowl(put,Math.abs(x-6),y+10,2,15,0,7)
    fuselage(put,x,y,-6,11,3.8,0,7)
    glass(put,x,y-3,2.1,3.5,8)
  },
  sweeper(x,y,put){
    if(x<=14)foil(put,x,y,-10+x*.53,1+x*.61,9,4)
    lance(put,Math.abs(x-14),12-y,14,4)
    cowl(put,Math.abs(x-8),y+10,2,17,9,4)
    if(x===5&&y>=-6&&y<=4)put(5,y<1?1:3)
    fuselage(put,x,y,-10,8,4.7,9,4)
    glass(put,x,y-2,3.1,2.6,8)
  },
  dart(x,y,put){
    if(x<=10)foil(put,x,y,-7-x*.42,11-x*1.6,4,0)
    if(x===9&&y>=-12&&y<=-5)put(4,y<-9?3:4)
    cowl(put,Math.abs(x-5),y+10,2,13,1,4)
    fuselage(put,x,y,-7,12,3,4,3)
    glass(put,x,y-2,1.8,3.5,8)
  },
  heavy(x,y,put){
    if(x<=20)foil(put,x,y,-12+x*.37,13-x*.41,1,6)
    lance(put,Math.abs(x-19),14-y,21,6)
    if(x>=17&&x<=21&&y>=-8&&y<=6)
      put(5.4-Math.abs(x-19)*.7,y<-4?2:y===2?10:y>2?6:0)
    cowl(put,Math.abs(x-12),y+13,4,23,9,6)
    if(x>=9&&x<=15&&y>1&&y<8)
      put(7-.32*Math.abs(x-12),y===2?1:y<6?6:9)
    if(x>=5&&x<=8&&y>=-9&&y<=12)put(5,x===7?10:y%4?1:0)
    fuselage(put,x,y,-14,15,6,9,6)
    if(x<=5&&y>=-8&&y<=-2)put(8-x*.2,x===4?0:y%2?2:10)
    if(x<=5&&y>=0&&y<=2)put(8.5-x*.24,6)
    glass(put,x,y-7,3.6,3,8)
    if(x===0&&y>=5&&y<=9)put(9.4,1)
  },
  needle(x,y,put){
    if(x<=8)foil(put,x,y,-6-x*.3,6-x*1.25,4,6)
    if(x>=3&&x<=5&&y>=-8&&y<=3)put(5-Math.abs(x-4),y<-5?2:y===0?6:0)
    if(x<=2&&y>=-6&&y<=11-2*x)put(6-x*.8,y<-2?4:y>4?3:1)
    glass(put,x,y,1.45,2.6,6)
  },
  interceptor(x,y,put){
    if(x<=15)foil(put,x,y,-11+x*.71,3+x*.62,0,4)
    lance(put,Math.abs(x-14),14-y,14,4)
    cowl(put,Math.abs(x-9),y+12,2,20,1,4)
    if(x>=4&&x<=6&&y>=-7&&y<=9)put(6.5-Math.abs(x-5),y<-4?2:y>6?4:0)
    fuselage(put,x,y,-11,13,4,4,3)
    glass(put,x,y-4,2.4,3.9,8)
  },
  raider(x,y,put){
    if(x<=12)foil(put,x,-y,-8-x*.25,12-x*1.32,11,6)
    cowl(put,Math.abs(x-7),12-y,2,18,4,6)
    lance(put,Math.abs(x-6),y+11,8,6)
    fuselage(put,x,-y,-8,14,4,1,6)
    glass(put,x,y+4,2.5,3.7,8)
  },
  sniper(x,y,put){
    if(x<=12)foil(put,x,y,-15+x*.36,2+x*.36,7,0)
    cowl(put,Math.abs(x-9),y+14,3,18,7,6)
    lance(put,Math.abs(x-10),11-y,11,6)
    // Paired magnetic rails and a recessed centre channel.
    if(x<=4&&y>=-16&&y<=16)put(6,x<=1?10:2)
    if(x>=2&&x<=4&&y>=-1&&y<=16)
      put(7.5-Math.abs(x-3),y>13?6:y%4===0?2:0)
    if(x<=5&&y>=-12&&y<=0)put(9-.35*x,y===-2?6:x===5?1:0)
    glass(put,x,y+7,3.4,2.7,9)
  },
  layer(x,y,put){
    if(x<=19)foil(put,x,y,-11+x*.4,11-x*.35,9,1)
    lance(put,Math.abs(x-18),9-y,17,9)
    cowl(put,Math.abs(x-13),y+13,3,24,6,1)
    if(x<=9&&y>=-14+Math.max(0,x-4)&&y<=14)put(6-.18*x,x===9?2:x>=7?9:1)
    const r=Math.hypot(x,y-5)
    if(r<=8)put(7,r>7?3:10)
    if(r<=6)put(7+Math.sqrt(36-r*r)*.75,r>4?1:4)
    glass(put,x,y+8,4,2.7,7)
  },
  carrier(x,y,put){
    if(x<=25&&Math.abs(y)<11)put(3,y%5?7:2)
    if(x<=8&&y>=-17+x*.6&&y<=15-x*.5){
      put(8-x*.3,x===7?1:y===8||y===9?6:7)
      if(y<-8&&x<5)put(8,y%2?2:10)
      if(y>0&&y<7&&x<=4)put(8,x===4?0:x%2?2:1)
    }
    glass(put,x,y+4,4.6,2.9,8)
    const u=Math.abs(x-16)
    if(u<=6&&y>=-17&&y<=17){
      put(5+3*Math.sqrt(1-sq(u/6.5)),y===-12?2:y<-12?1:0)
      if(u<=4&&y>=-9&&y<=12)put(5,u===4?1:u===3?2:10)
      if(y>=13&&y<16&&u<=4)put(7,(x+y)%5<2?6:2)
      if(y<-13&&u<=3)put(6,y===-14?1:x%2?10:2)
    }
    if(x>=23&&x<=25&&Math.abs(y)<=13)put(5-Math.abs(x-24),y%6===0?2:y>8?6:1)
  }
}
function rotor(x,y,put,u,pose){
  const r=Math.hypot(u,y),a=Math.atan2(y,u)+pose*Math.PI/32
  const blade=Math.cos(4*(a+r*.051))
  if(r<17&&blade>-.31)put(3+blade*2,r>15?3:r>12?5:1)
  if(r<11)put(4+Math.sin(r*1.6),r<8?2:Math.cos(a*8)>.6?6:0)
  if(r<6)put(6+Math.sqrt(36-r*r),r<3?6:5)
}
export function aircraft(c,type,s,pose=0){
  if(lateralJets[type]){
    // Rotate the model before lighting, so highlights stay on the sunward
    // side and the shadow mask exactly matches the direction of travel.
    const [dx,dy]=headingVector(pose)
    return relief(c,(x,y,put,u)=>{
      const span=Math.abs(Math.round(u*dy-y*dx))
      frames[type](span,Math.round(u*dx+y*dy),put)
    },0,paints,true)
  }
  if(type==='spinner')relief(c,(x,y,put,u)=>rotor(x,y,put,u,pose),0,paints,true)
  else relief(c,frames[type],pose,paints,true)
}
