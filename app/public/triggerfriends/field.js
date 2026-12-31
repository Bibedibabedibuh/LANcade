import {arm,heldItem} from './armament.js'
export const actors=new Image(),tiles=new Image(),props=new Image()
props.src=new URL('./props.png',import.meta.url)
actors.src=new URL('./operators.png',import.meta.url)
tiles.src=new URL('./materials.png',import.meta.url)
export const fieldReady=Promise.all([actors.decode(),tiles.decode(),props.decode()])
export const tau=Math.PI*2
export function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
export function dot(c,x,y,r,color,stroke,width=.05){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(color){c.fillStyle=color;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
export function label(c,text,x,y,size,color='#fff',align='center'){
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
  c.font='800 '+size+'px "Segoe UI",sans-serif';c.fillText(text,x,y)
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  box(c,x-r,y-r,2*r,2*r,g)
}
export function soldier(c,p,t,kind=(p.role??p.team??p.avatar%2)*4+(p.model??p.avatar)%4){
  const scale=p.crouch?.84:1
  c.save();c.translate(p.x,p.y);c.scale(scale,scale)
  dot(c,.07,.08,.54,'#02080c79')
  c.save();c.rotate(p.stride??p.a)
  for(const sign of [-1,1]){
    const x=(p.moving||p.walk?Math.sin(t*.38)*sign*.33:0)-.16
    box(c,x-.16,sign*.19-.095,.36,.19,'#191d1b')
  }
  c.restore();c.rotate(p.a+Math.PI/2)
  const w=actors.width/4,h=actors.height/3
  const item=kind<8?heldItem(p,t):undefined
  if(item!=null){
    // Remove the fixed rifle barrel from the source art, retain both gloves.
    c.save();c.beginPath();c.rect(-.76,-.59,1.52,1.18);c.clip()
  }
  c.drawImage(actors,kind%4*w,Math.floor(kind/4)*h,w,h,-.76,-.94,1.52,1.52)
  if(item!=null){c.restore();arm(c,item,p,t)}
  if(p.model>=4){
    box(c,-.25,.25,.5,.21,'#242721')
    for(let i=0;i<3;i++)box(c,-.22+.16*i,.26,.12,.17,p.model===4?'#956d45':'#536870')
    if(p.model===5)box(c,.27,.12,.05,.56,'#131d22')
  }
  c.restore()
}
export function portrait(i,role){
  const el=document.createElement('canvas')
  el.width=el.height=90
  const c=el.getContext('2d');c.scale(56,56)
  soldier(c,{avatar:i,x:.8,y:.89,a:-Math.PI/2,role,model:i%6},0)
  return el
}
function texture(c,k,x,y,w,h,scale=3){
  const cell=tiles.width/4
  for(let u=0;u<w;u+=scale)for(let v=0;v<h;v+=scale){
    const a=Math.min(scale,w-u),b=Math.min(scale,h-v)
    c.drawImage(tiles,cell*(k%4)+4,cell*Math.floor(k/4)+4,(cell-8)*a/scale,(cell-8)*b/scale,x+u,y+v,a+.012,b+.012)
  }
}
function prop(c,k,x,y,w,h=w){
  const u=props.width/4,v=props.height/4
  c.drawImage(props,k%4*u+4,Math.floor(k/4)*v+4,u-8,v-8,x-w/2,y-h/2,w,h)
}
// One full-map bitmap per renderer, only while drawing in 2D.
export function fallbackTerrain(){
  let canvas
  return {
    get(map,tile){
      if(!canvas){
        canvas=document.createElement('canvas')
        canvas.width=map.W*tile
        canvas.height=map.H*tile
        terrain(canvas,map)
      }
      return canvas
    },
    clear(){
      if(canvas)canvas.width=0
      canvas=null
    }
  }
}
export function terrain(canvas,m){
  const c=canvas.getContext('2d'),{W,H,arena=0,name}=m
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  const floor=m.floor??[0,7,12,10,8][arena],wall=m.wall??[3,6,4,15,4][arena]
  texture(c,floor,0,0,W,H,4)
  if(name==='Headquarters'){
    texture(c,11,0,0,W/8,H);texture(c,11,W*.92,0,W*.08,H)
    texture(c,13,W*.74,H*.12,W*.18,H*.24)
    texture(c,14,W*.36,H*.43,W*.37,H*.14)
  }else if(name==='Airlift'){
    c.save();c.translate(W*.665,H*.5);c.scale(W/56,H/28)
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);c.beginPath();c.moveTo(-6,4);c.lineTo(1,13);c.lineTo(4,13);c.lineTo(1,4)
      c.fillStyle='#b9c9cd';c.fill();box(c,-2,7,4,1.6,'#374f5d');c.restore()
    }
    c.beginPath();c.ellipse(0,0,18,6,0,0,tau);c.fillStyle='#e1ddd2';c.fill()
    texture(c,12,-13,-5,26,10);box(c,-13,-.7,26,1.4,'#7898ac');c.restore()
  }else if(name==='Freight'){
    for(let y=5;y<27;y+=5)for(let x=0;x<W;x+=.56){
      box(c,x,H*y/28-1,.24,2,'#24190ec4')
      for(const s of [-1,1])box(c,x,H*y/28+s*.66,.57,.11,'#bdc1bb')
    }
  }else if(name==='Lost Temple'){
    for(const sign of [-1,1]){
      const x=W*(.5+sign*.17)
      box(c,x,0,2,H,'#185558bf')
      for(let y=1;y<H;y+=H/4)texture(c,13,x-.4,y,2.8,4)
    }
  }else if(m.trim!=null){
    texture(c,m.trim,W*.38,H*.28,W*.24,H*.44)
    if(name==='Homestead')texture(c,13,W*.60,H*.15,W*.31,H*.73)
  }
  for(const [x,y,w,h] of m.beams){
    const l=x-w/2,b=y-h/2
    for(let i=1;i<=5;i++)box(c,l+.05*i,b+.09*i,w+.04*i,h+.04*i,'#04090828')
    box(c,l-.04,b-.08,w+.08,h+.13,'#242425')
    texture(c,wall,l,b,w,h)
    box(c,l,b,w,h,'#0309134b')
    texture(c,name==='Freight'?6:wall,l,b-.23,w,h)
    box(c,l,b-.23,w,.065,'#fff5dc96');box(c,l,b-.23,.06,h,'#fff0c391')
    box(c,l,b+h-.31,w,.09,'#201e1e9d')
    if(['Warehouse','Reactor','Freight'].includes(name)){
      for(const edge of [l+.12,l+w-.2])box(c,edge,b-.2,.09,h,'#e1e6d1ab')
      box(c,l+.2,b+.15,Math.min(w-.4,1),.2,'#ffb033')
    }
    if(['Sandstorm','Bellavista','Lost Temple','Homestead','Mercato'].includes(name)&&w>=2&&h>=3)
      prop(c,({Sandstorm:0,Bellavista:3,Mercato:15,Homestead:1,'Lost Temple':2})[name],l+w*.42,b+h*.39,Math.min(w,h)*.94)
    if(w>3&&h>2&&['Warehouse','Reactor','Sandstorm'].includes(name))prop(c,12,l+w-.82,b+h-.8,1.3)
    if(name==='Headquarters'&&w>=2){
      texture(c,13,l,b-.23,w,h)
      for(let i=0;i<w-1;i+=2){prop(c,h>=3?11:8,l+i+1,y-.2,1.86,Math.min(1.86,h));if(h>=3)prop(c,10,l+i+1,y+1,.87)}
    }
  }
  for(const [x,y,r] of m.posts)dot(c,x,y,r,'#6a7472','#303333',.13)
  box(c,0,0,W,H,['Headquarters','Reactor','Freight'].includes(name)?'#05102270':'#150e0b26')
  for(const [x,y] of m.doors)glow(c,x,y,5,name==='Reactor'?'#ff3e1a61':'#ffd78a74')
  if(m.targets)for(const [i,p] of m.targets.entries()){
    glow(c,p.x,p.y,5,'#ffcd8270')
    dot(c,p.x,p.y,2,'#fc542015','#e43e22bc',.12)
    label(c,m.rescue?'H'+(i+1):'AB'[i],p.x,p.y,2.2,'#bf301cdb')
  }
  if(m.rescue){
    dot(c,m.exit.x,m.exit.y,2.4,'#39fadb30','#55ffce',.12)
    label(c,'EVAC',m.exit.x,m.exit.y,.8,'#e4ffea')
  }
}
export function crate(c,x,y,glass=false,name,i=0){
  box(c,x-.43,y-.38,1.09,1,'#11192180')
  if(glass){
    box(c,x-.5,y-.5,1,1,'#8dcfeb90')
    box(c,x-.49,y-.33,.98,.08,'#f4fcff');box(c,x-.49,y+.26,.98,.1,'#5d7983')
    return
  }
  const choices=({Headquarters:[9,10,8],Mercato:[15,4,6],Warehouse:[7,4,13],Reactor:[13,5,12],
    'Lost Temple':[14,2,6],Homestead:[4,2,1],Freight:[7,13,5]})[name]||[4,5,6]
  prop(c,choices[i%3],x,y-.05,1.1)
}
export function gate(c,x,y,w,f){
  for(const sign of [-1,1]){
    const l=x+sign*w/2,r=-sign*w*.5*(1-f)
    box(c,l,y-.12,r,.35,'#0a161ce0')
    box(c,l,y-.2,r,.24,'#758484')
    box(c,l,y-.21,r,.055,'#dbebe1')
    box(c,l,y-.24,.08,.46,f>.6?'#5affbf':'#ff922d')
  }
}
export function weapon(c,k){
  if(k===6||k===22){
    if(k===22){dot(c,0,-.05,.32,'#91a7ad');box(c,-.38,.05,.76,.1,'#263643');return}
    box(c,-.31,-.23,.62,.56,'#acb8b2')
    for(const x of [-.29,.15])box(c,x,-.36,.14,.26,'#85979b')
    for(let i=0;i<3;i++)box(c,-.25,-.16+i*.14,.5,.08,'#394e54')
    return
  }
  if(k===7){box(c,-.34,-.23,.68,.5,'#4e8d9d');box(c,-.12,-.33,.24,.1,'#eee');label(c,'+',0,0,.4);return}
  if([8,9,10,21].includes(k)){
    c.save()
    const color=({8:'#929956',9:'#9ac7d3',10:'#f9e9aa',21:'#ef753e'})[k]
    dot(c,.145,-.299,.106,null,'#d7dcce',.034)
    box(c,-.11,-.31,.202,.16,'#737f7c')
    const skin=c.createLinearGradient(-.2,0,.2,0)
    skin.addColorStop(0,'#353f44');skin.addColorStop(.28,color);skin.addColorStop(.61,color);skin.addColorStop(1,'#25353c')
    c.beginPath();c.roundRect(-.2,-.18,.4,.54,k===8?.18:.05);c.fillStyle=skin;c.fill()
    for(const y of [-.14,.28])box(c,-.21,y,.42,.04,'#bfc4b7')
    box(c,-.2,-.041,.4,.17,'#243038');box(c,-.11,.013,.21,.05,color)
    if(k===10)for(let i=-1;i<=1;i++)dot(c,.106*i,.21,.035,'#263339')
    c.beginPath();c.moveTo(.075,-.31);c.lineTo(-.15,-.31);c.lineTo(-.25,-.159);c.lineTo(-.25,.134)
    c.lineWidth=.043;c.strokeStyle='#e3e3d6';c.stroke();c.restore();return
  }
  profile(c,k)
}
// Side views are shared by the HUD, buy cards and the 2D fallback.
// Coordinates span 100 units so small cutouts survive at strip size.
function profile(c,k){
  const edge='#edf1db',steel='#aebebf',dark='#4f6065',ink='#192021',wood='#db9353'
  const pistol=k===0||k===1||k===11,smg=[2,12,13].includes(k),pump=k===3||k===18
  const scope=[5,16,17].includes(k),ak=k===14
  c.save();c.scale(.01,.01);c.lineJoin='round'
  function shape(color,...pts){
    c.beginPath()
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.closePath();c.strokeStyle=ink;c.lineWidth=2;c.stroke();c.fillStyle=color;c.fill()
  }
  function metal(x,y,w,h,top=edge,bottom=dark){
    const g=c.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,top);g.addColorStop(.31,steel);g.addColorStop(1,bottom)
    box(c,x-1,y-1,w+2,h+2,ink);box(c,x,y,w,h,g)
    box(c,x,y,w,1.4,top)
  }
  if(k===20){
    shape(steel,-12,-9,48,-9,36,3,22,8,-12,8)
    shape(edge,-10,3,28,2,48,-9,31,6,-10,8)
    metal(-49,-7,34,14,wood,'#744530');metal(-17,-14,5,28)
    for(let i=-45;i<-22;i+=6)box(c,i,-6,2,12,ink)
  }else if(pistol){
    const x=k===0?-46:-34,right=k===0?13:k===1?40:32
    shape(dark,x+5,-6,x+35,-4,x+21,28,x-1,28,x+5,4,x,1)
    shape(steel,x+3,-5,right-1,-5,right-5,1,x+33,1,x+29,11,x+14,11,x+13,4,x+26,7,x+28,0,x+6,0)
    box(c,x+21,-1,3,8,ink)
    metal(x-1,25,22,4)
    for(let i=0;i<3;i++)box(c,x+6-i,7+5*i,10,2,steel)
    if(k===0)metal(12,-16,36,10,steel,'#374447')
    metal(x,-19,right-x,14,k===1?'#fff5ce':edge)
    for(let i=4;i<17;i+=4)box(c,x+i,-16,2,9,dark)
    box(c,x+29,-16,13,5,ink);box(c,x+30,-16,10,1.5,wood)
    box(c,x+3,-23,7,4,steel);box(c,right-7,-23,4,4,edge)
  }else if(pump||scope){
    // A continuous comb and wrist make the hunting stocks read at HUD size.
    const timber=k===3||k===5
    shape(timber?wood:steel,-49,-4,-27,-10,-14,-9,-10,2,-23,5,-32,7,-46,17,-49,17)
    box(c,-49,-4,3,21,dark);box(c,-42,-1,18,2,timber?'#9c552d':dark)
    shape(steel,-21,0,-18,8,-11,8,-8,0,-6,0,-9,11,-20,11,-24,0)
    metal(-18,-12,29,15);box(c,-13,-9,15,5,ink)
    metal(9,-10,40,5)
    if(pump){
      metal(9,-3,31,5)
      shape(timber?wood:steel,7,-5,30,-5,30,3,27,6,9,6,7,3)
      for(let x=10;x<29;x+=4)box(c,x,-4,1.8,8,timber?'#884325':dark)
      box(c,43,-13,4,3,wood)
    }else{
      shape(timber?wood:steel,6,-6,26,-6,24,1,7,3)
      box(c,-14,-20,5,8,steel);box(c,1,-20,5,8,steel)
      metal(-25,-24,39,7);metal(6,-27,10,13);metal(-25,-26,7,11)
      box(c,-8,-28,6,5,steel);box(c,14,-25,2,9,'#94d4ed')
      metal(-4,3,10,7)
    }
  }else{
    const accent=ak?wood:k===19?'#b4b987':steel
    shape(accent,-49,-9,-34,-10,-20,-6,-20,1,-34,3,-47,13,-49,12)
    box(c,-49,-9,3,22,dark)
    shape(steel,-20,0,-10,1,-15,20,-24,18)
    box(c,-12,6,13,3,steel)
    if(k===19){
      shape('#909664',-5,0,15,0,15,22,-4,22)
      box(c,-3,6,16,3,ink)
    }else{
      if(ak)shape(steel,-3,0,6,0,8,13,15,23,7,28,0,16)
      else if(smg)shape(steel,1,0,8,0,9,15,12,24,5,26,2,16)
      else shape(steel,-4,2,7,2,10,23,-1,25)
    }
    metal(14,-7,smg?25:35,5)
    metal(smg?34:42,-9,7,8)
    metal(-25,-13,36,17)
    box(c,-19,-10,18,4,ink);box(c,-17,-10,10,1.8,edge)
    box(c,-4,-1,7,2,wood)
    const length=smg?15:21
    shape(accent,10,-11,10+length,-10,9+length,0,10,2)
    for(let i=13;i<9+length;i+=4)box(c,i,-9,1.8,8,ak?'#825039':dark)
    box(c,smg?27:33,-16,3,10,steel)
    if(k===4||k===15)shape(steel,-23,-13,-18,-22,3,-22,6,-13,2,-13,0,-18,-15,-18,-17,-13)
    else if(k===19)for(let i=-5;i<10;i+=4)box(c,i,-10,3,9,'#e4b85d')
    else metal(-23,-17,6,5)
  }
  c.restore()
}
export function pickup(c,k,x,y,size,tactical=false){
  if(k==null)return
  if(k<0)return dot(c,x,y,size*.36,'#05131cbb','#8fb6c3')
  c.save();c.translate(x,y);c.scale(size,size)
  dot(c,0,0,.49,'#071419e3','#69d9ce',.034)
  c.rotate(-.42);c.scale(.74,.74);weapon(c,tactical?k:[0,3,2,12,8,20,13,7,5,18][k]);c.restore()
}
export function icon(k,tactical=false){
  const el=document.createElement('canvas');el.width=el.height=48
  const c=el.getContext('2d');c.scale(48,48)
  if(tactical){c.translate(.49,.5);c.scale(.91,.91);weapon(c,k)}
  else pickup(c,k,.5,.5,1)
  return el
}
