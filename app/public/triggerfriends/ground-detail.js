// Bake wear, trim and navigation cues into the existing map texture once.
// Coordinates for authored details refer to the unscaled 56 x 28 plans.
export function finishGround(m,p,tile,pool){
  const a=m.W/56,b=m.H/28
  const hard=['Warehouse','Reactor','Freight','Airlift'].includes(m.name)
  const office=m.name==='Headquarters',sand=m.name==='Sandstorm'
  let seed=m.name.charCodeAt(0)*536+m.W
  function unit(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  p.save()
  function rect(col,x,y,w,d){p.fillStyle=col;p.fillRect(x*a,y*b,w*a,d*b)}
  function rim(x,y,w,d,col){
    p.strokeStyle=col;p.lineWidth=.065;p.strokeRect(x*a,y*b,w*a,d*b)
  }
  function grate(x,y){
    rect('#201e1e9e',x-.09,y-.06,1.08,.61)
    rect('#878272',x,y,.9,.49)
    for(let i=0;i<9;i++)rect('#26272a',x+.046+i*.094,y+.035,.056,.42)
  }
  function tracks(x,y,len,angle){
    p.save();p.translate(x*a,y*b);p.rotate(angle)
    for(const s of [-1,1]){
      p.fillStyle='#25211d22';p.fillRect(0,s*.71,len*a,.18)
      for(let j=0;j<len*a;j+=.14){
        p.fillStyle=unit()>.38?'#0c090918':'#0c09090b'
        p.fillRect(j,s*.71,.074,.2)
      }
    }
    p.restore()
  }
  function runner(x,y,w,d){
    rect('#662c20ce',x,y,w,d)
    for(const pad of [.07,.19,.28])rim(x+pad,y+pad,w-pad*2,d-pad*2,'#e1ba76ba')
    for(let X=x+.65;X<x+w-.4;X+=.68)for(let Y=y+.53;Y<y+d-.35;Y+=.59){
      p.save();p.translate(X*a,Y*b);p.rotate(.785)
      p.fillStyle='#221d29aa';p.fillRect(-.24,-.24,.48,.48)
      p.fillStyle='#f0cb8abc';p.fillRect(-.12,-.12,.24,.24);p.restore()
    }
  }
  if(sand){
    // Worn promenades and a pale apron distinguish the two bomb sites.
    for(const [x,y,w,d] of [[5,8,11,2.1],[19,10,7,2],[36,6.6,4,1.4],[37.1,8,2.8,3.8],[29,17.4,8.5,2.6],[40,20,7,1.22]]){
      tile(10,x*a,y*b,w*a,d*b,2.65)
      rect('#f7b3714d',x,y,w,d)
      rim(x,y,w,d,'#673f2980')
    }
    for(const [x,y,w,d] of [[41,3,8,6],[41,21,8,4]]){
      rect('#ffe5b636',x,y,w,d)
      for(const inset of [.06,.21])rim(x+inset,y+inset,w-inset*2,d-inset*2,'#8344259c')
      for(let j=.36;j<w-.26;j+=.48)rect('#84432493',x+j,y+.06,.18,.15)
    }
    for(const [x,y] of [[15,10.5],[24,12],[39,13],[44,10.5],[35,20],[47,18]])grate(x,y)
    tracks(30,11.1,13,.18);tracks(4,15,12,-.08)
  }else if(office){
    for(const y of [3,18]){
      const x=42
      for(const inset of [.13,.23])rim(x+inset,y+inset,10-inset*2,7-inset*2,'#4b30234a')
      runner(43,y+2.55,7.6,3.4)
      // Cold glass reflections along the outer wall.
      for(let j=0;j<5;j++)rect('#d8efff27',49.8,y+.52+j*1.24,2.1,1.09)
    }
    for(const y of [11.4,16.5]){
      rect('#b9c9d333',8,y,33,.12);rect('#0d1e3580',8,y+.13,33,.06)
    }
    for(let i=0;i<6;i++)rect('#e2c37791',.22,2.4+i*4.5,4,.081)
    for(const [x,y] of [[8,13],[19.4,10],[19.4,19],[40,12],[40,15]])rect('#132034ba',x,y,1.5,1.6)
  }else if(hard){
    const cabin=m.name==='Airlift'
    for(const y of [6.9,13.4,21.5]){
      tracks(1,y,cabin?20:19,.05)
      if(!cabin)tracks(30,y+1,19,-.063)
    }
    for(const x of [6,21,36,49])for(const y of [8.4,18.3]){
      if(!cabin||x<22)grate(x,y)
    }
    if(m.name==='Warehouse'){
      for(const x of [24,33,40,47])for(const y of [4.6,13.6,19.5]){
        rim(x,y,3.5,2.7,'#f3d9a573')
        for(let i=0;i<4;i++)rect('#f6cb638f',x+i*.24,y+.12,.11,.21)
      }
    }
  }else if(m.name==='Homestead'){
    runner(42,12,6,2.6);runner(36,6,4,3.5)
  }else if(m.name==='Bellavista'||m.name==='Mercato'){
    for(const x of [7,19,32,42])for(const y of [9.5,18.7])grate(x,y)
  }
  // Scaled material changes at choke points. All artwork is baked once.
  function stencil(word,x,y,size,ink){
    p.save();p.translate(x*a,y*b);p.scale(.85,1);p.font='900 '+size+'px Arial'
    p.textAlign='center';p.fillStyle=ink;p.fillText(word,0,0)
    p.restore()
  }
  function inlay(x,y,w,d,color){
    for(const inset of [0,.16])rim(x+inset,y+inset,w-inset*2,d-inset*2,color)
    for(let n=.24;n<w-.1;n+=.36)for(const v of [y+.052,y+d-.114])rect(color,x+n,v,.185,.062)
  }
  function warning(x,y,w){
    p.save();p.translate(x*a,y*b);p.transform(a,0,-.63,b,0,0)
    p.fillStyle='#353329c0';p.fillRect(0,0,w,.23)
    for(let i=0;i<w-.15;i+=.42){p.fillStyle='#edb353d9';p.fillRect(i,0,.2,.23)}
    p.restore()
  }
  switch(m.name){
    case 'Sandstorm':
      // Mosaic border and shallow windblown sand drifts.
      for(const [x,y,w] of [[36.8,7.51,3.2],[41,9.3,3],[41,19.5,6.8],[16,12,4]]){
        for(let j=0;j<w-.15;j+=.17)rect(j%.34<.17?'#144d59a6':'#f1d29eae',x+j,y,.155,.14)
      }
      for(const [x,y] of [[35,10],[44,10],[39,18],[26,5],[14,12],[31,22],[51,17]]){
        pool(x*a,y*b,3.6,'#e8ac63a6')
        for(let i=0;i<80;i++)rect(i%2?'#91502955':'#f3d9b392',x+unit()*3-1.5,y+unit()*1.7-.85,.033,.03)
      }
      break
    case 'Bellavista':
      for(const [x,y,w,h] of [[38,1,16,7],[39,18,14,8],[24,13.2,7,2.4]]){
        inlay(x,y,w,h,'#fae2ad9e')
        for(let j=.6;j<w-.3;j+=1.28)rect('#66351962',x+j,y+.42,.15,h-.84)
      }
      break
    case 'Reactor':
      for(const y of [6.8,18.3]){
        rect('#3753688a',36,y,2,3.7)
        for(const x of [36,38])rect('#9fd3e7ae',x,y,.054,3.7)
        warning(36.15,y+3.45,1.8)
      }
      stencil('R – 02',44.3,13,1.08,'#e4f2eead')
      break
    case 'Lost Temple':
      for(const [x,y] of [[43,6],[43,22],[28,14]]){
        p.save();p.translate(x*a,y*b);p.rotate(Math.PI*.25)
        for(const r of [2.4,2.55,2.9]){
          p.strokeStyle='#644d2696';p.lineWidth=.088;p.strokeRect(-r,-r,r*2,r*2)
        }
        p.restore()
        for(let j=0;j<21;j++)pool(x*a+3.7*Math.cos(j*2.39),y*b+3.7*Math.sin(j*2.39),.72,'#78852baa')
      }
      break
    case 'Freight':
      for(const [x,y] of [[25.2,5],[36.3,10],[40,15],[26,20]]){
        for(let i=0;i<6;i++)rect('#766353f5',x+i*.43,y-.91,.405,1.82)
        warning(x+.12,y-1.21,2.46);warning(x+.12,y+1,2.46)
      }
      break
    case 'Warehouse':
      for(const [x,y] of [[27,6],[34,12],[40,19]]){
        warning(x,y,4.6)
        for(const v of [y-.22,y+.41])rect('#fff4c995',x,v,4.5,.06)
      }
      stencil('BAY  04',35.7,14.74,1.02,'#f1e8c590')
      break
    case 'Headquarters':
      for(const [x,y,text] of [[42,11.3,'NORTH  /  01'],[42,15.2,'SOUTH  /  02'],[23,10.3,'RECEPTION']]){
        rect('#142238af',x,y,5.6,1.22)
        rim(x+.08,y+.065,5.44,1.09,'#b3c9ce65')
        stencil(text,x+2.8,y+.78,.59,'#ccd8dfb0')
      }
      break
    case 'Mercato':
      for(const y of [4,13,22])for(const x of [24,29.2]){
        for(let j=0;j<5;j++)rect(j%2?'#993e2d69':'#faf1d575',x+j*.37,y,.33,3.37)
        inlay(x,y,1.82,3.37,'#5734219c')
      }
      break
    case 'Airlift':
      for(const y of [13.1,14.82]){
        rect('#13223d99',23.5,y,25.5,.08)
        for(let j=24;j<49;j+=.53)rect('#fff8bbca',j,y,.12,.064)
      }
      for(const [i,x] of [28,33,38,43,49].entries()){
        for(const y of [12.73,15.56])stencil('0'+(i+1),x,y,.43,'#e2edffbe')
      }
      break
    case 'Homestead':
      for(const [x,y,w,d] of [[33,11,2,6],[35,19,4.8,4.7],[45,9,5,2]]){
        tile(13,x*a,y*b,w*a,d*b,2)
        inlay(x,y,w,d,'#e6b975a5')
      }
      break
  }
  for(const [x,y,w,d] of m.beams.slice(-m.features.length)){
    p.shadowColor='#080a1099';p.shadowBlur=15;p.fillStyle='#160f0ba8'
    p.fillRect(x-w/2,y-d/2,w,d)
    p.shadowBlur=0
  }
  // Edge shadow, embedded dirt and chipped surfaces. Keep paths clear.
  for(const [x,y,w,d] of m.beams.slice(0,m.wallCount)){
    const r=office?.34:hard?.59:.88
    for(const s of [-1,1])for(const vertical of [true,false]){
      const X=x+(vertical?s*w/2:-w/2),Y=y+(vertical?-d/2:s*d/2)
      const dx=vertical?s*r:0,dy=vertical?0:s*r
      const g=p.createLinearGradient(X,Y,X+dx,Y+dy)
      g.addColorStop(0,'#1d151378');g.addColorStop(.21,'#2118123b');g.addColorStop(1,'#21191100')
      p.fillStyle=g;p.fillRect(X,Y,vertical?dx:w,vertical?d:dy)
      if(office)continue
      for(let j=0;j<(vertical?d:w)*7;j++){
        const along=unit(),out=unit()**2
        const u=X+(vertical?out*dx:w*along),v=Y+(vertical?d*along:out*dy)
        p.fillStyle=unit()<.45?'#ffebc244':'#180e0c52'
        p.fillRect(u,v,.03+unit()*.14,.028+unit()*.063)
      }
    }
  }
  for(const [x,y,w] of m.doors){
    p.fillStyle=hard?'#252d33':'#2318127a';p.fillRect(x-w/2,y-.19,w,.38)
    p.fillStyle=hard?'#e4ad43':'#f1cc8b99'
    for(let j=-w/2+.1;j<w/2-.1;j+=.26)p.fillRect(x+j,y-.14,.13,.28)
  }
  if(!office){
    const green=m.name==='Lost Temple'||m.name==='Homestead'
    for(let i=0;i<135;i++){
      const x=unit()*m.W,y=unit()*m.H
      if(m.name==='Airlift'&&x>23*a&&y>8*b&&y<20*b)continue
      pool(x,y,1+unit()*3,green?'#3548164a':i%2?'#3220142a':'#ffe6b720')
      p.beginPath();p.moveTo(x,y)
      for(let j=0;j<7;j++)p.lineTo(x+j*.16,y+unit()*.3+j*.082)
      p.lineWidth=.023+unit()*.025;p.strokeStyle='#281e185e';p.stroke()
    }
  }
  p.restore()
}
