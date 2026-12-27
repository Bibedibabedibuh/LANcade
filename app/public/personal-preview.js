// Local drawing helpers also used by the game renderers.
import {portraitStyle} from './galopp/portraits.js'
import {kickringPortraits,displayPortrait} from './kickring/portraits.js'
export function sight(c,p,gap=4,color){
  c.save()
  const scale=(p.scale??100)/100
  c.scale(scale,scale)
  c.lineCap='round'
  for(const border of p.outline===false?[false]:[true,false]){
    c.strokeStyle=border?'#08101d':color||['#76ff89','#fff','#36edff','#ffdc4c','#ff78cd'][p.ink||0]
    c.fillStyle=c.strokeStyle
    c.lineWidth=border?4:2
    c.beginPath()
    if(p.sight===1)c.arc(0,0,gap+3,0,Math.PI*2)
    if(!p.sight)for(let i=0;i<4;i++){c.moveTo(gap,0);c.lineTo(gap+7,0);c.rotate(Math.PI/2)}
    c.stroke()
    c.beginPath();c.arc(0,0,(p.sight===2?2:1)+(border?1:0),0,Math.PI*2);c.fill()
  }
  c.restore()
}
export function tileDetail(c,p,x,y,s,id){
  if(!p.block&&!p.symbols)return
  c.save()
  c.translate(x,y)
  if(p.block===1){
    c.strokeStyle='#c7fcff';c.lineWidth=s*.055;c.strokeRect(s*.1,s*.1,s*.8,s*.8)
  }else if(p.block===2){
    c.fillStyle='#06132a44'
    for(let i=0;i<4;i++)for(let j=i%2;j<4;j+=2)c.fillRect(i*s/4,j*s/4,s/4,s/4)
  }
  if(p.symbols){
    c.font='900 '+s*.58+'px sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=s*.12;c.strokeStyle='#070e21';c.fillStyle='#fff'
    const glyph=['●','▲','■','✚','◆','✖','★','♥','⬟','⬣','║','◎'][id%12]
    c.strokeText(glyph,s/2,s*.54);c.fillText(glyph,s/2,s*.54)
  }
  c.restore()
}
export function personalPreview(id,p,node,local,party){
  if(['kickring','galopp','tauziehen','jetpackjumble','hoehenrausch'].includes(id)){
    const art=n=>{
      const i=n-1
      if(!n){
        const profile=node('b','personal-icon',party.name?.slice(0,1).toUpperCase()||'★')
        party.portrait(profile,party.id)
        if(profile.querySelector('img'))profile.lastChild.remove()
        return profile
      }
      const img=node('i','personal-icon')
      if(id==='kickring'){displayPortrait(img,kickringPortraits[i]);img.removeAttribute('title')}
      if(id==='galopp')portraitStyle(img,i)
      if(id==='hoehenrausch')img.style.backgroundImage='url(art/rider'+i+'.webp)'
      if(id==='jetpackjumble'){
        img.style.backgroundImage='url(sprites.png)'
        img.style.backgroundSize='400% 1800%'
        img.style.backgroundPosition=(i%4)*100/3+'% '+Math.floor(i/4)*100/17+'%'
      }
      if(id==='tauziehen'){
        const canvas=node('canvas','personal-icon')
        canvas.width=canvas.height=72
        import('./tauziehen/scene.js').then(m=>m.headPreview(canvas,i))
        return canvas
      }
      return img
    }
    if(id!=='tauziehen')return {art}
    const test=node('button','personal-practice')
    let start,count=0
    const reset=()=>{count=0;test.textContent=local('Zugtest · 5 Sekunden|Pull test · 5 seconds')}
    reset()
    test.onclick=()=>{
      if(!count){
        start=performance.now()
        setTimeout(()=>{test.textContent=count+' '+local('Züge|pulls')+' · '+(count/5).toFixed(1)+'/s  ↻';count=0},5000)
      }
      test.textContent=++count+' · '+local('Weiterziehen!|Keep pulling!')
    }
    return {art,element:test}
  }
  if(!['triggerfriends','brickstorm','panic','jetoni','motocross','rtminigolf','toyboxtnt'].includes(id))return
  const el=node('canvas','personal-preview')
  el.width=600;el.height=168
  if(id==='motocross'){
    el.id='racePreview'
    el.width*=2;el.height*=2
    el.setAttribute('aria-label',local('Rennansicht|Race view'))
    return {element:el}
  }
  const c=el.getContext('2d')
  const accent=party.playerColor(party.id)||'#89ffee'
  let x=300,y=84
  const circle=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  const line=(x,y,a,b,color,w=3)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
  const text=(s,x,y,color='#fff')=>{c.font='bold 26px sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y)}
  function draw(){
    c.fillStyle='#0a1527';c.fillRect(0,0,600,168)
    const grid=p.grid===1?'#6582a6':'#203350'
    if(p.grid!==2){
      for(let j=0;j<600;j+=56)line(j,0,j,168,grid,1)
      for(let j=0;j<168;j+=56)line(0,j,600,j,grid,1)
    }
    if(id==='triggerfriends'){
      for(const u of [140,460])for(const [r,color] of [[37,'#e45745'],[24,'#fcf5e6'],[12,'#dc4136']])circle(u,84,r,color)
      c.save();c.translate(x,y);c.scale(2,2);sight(c,p);c.restore()
    }else if(id==='brickstorm'||id==='panic'){
      const cells=id==='panic'?[[1,2,1],[2,2,2],[3,2,3],[2,1,1],[3,1,4],[4,2,4],[5,2,5],[6,2,6],[7,2,1]]:[[1,2,1],[2,2,1],[3,2,1],[2,1,1],[5,0,2],[6,0,2],[7,0,2],[7,1,2]]
      if(id==='brickstorm'&&p.ghost){c.strokeStyle='#fff9';c.lineWidth=3;for(const u of [5,6,7])c.strokeRect(u*56+4,60,48,48);c.strokeRect(396,116,48,48)}
      for(const [a,b,i] of cells){
        c.fillStyle=['','#2c9bd9','#da5863','#f69f41','#a563ce','#31af8c','#426fe3'][i]
        c.beginPath();c.roundRect(a*56+2,b*56+2,52,52,8);c.fill();tileDetail(c,p,a*56,b*56,56,i)
      }
      if(id==='panic'){c.strokeStyle=['#fff','#89ffee','#ffdf6e'][p.cursor];c.lineWidth=5;c.strokeRect(112,56,112,56)}
    }else if(id==='jetoni'){
      for(let i=0;i<5;i++){
        const u=100+i*100
        if(p.lane&&i===2)text('▼',u,45,accent)
        circle(u,103,43,p.highlight&&i===2?accent:'#db8830')
        circle(u,103,36,'#ffdb68');text(['1','★','◆'][p.token],u,112,'#813f19')
      }
    }else if(id==='rtminigolf'){
      c.save();if(p.line===2)c.setLineDash([12,10])
      line(120,84,504,84,p.line===1?'#ffee66':'white',p.line===1?6:3);c.restore()
      circle(106,84,39,p.ball===2?'#fff':'#415777');circle(106,84,34,accent)
      if(p.ball!==1)circle(95,72,8,'#fffc')
      text(['','○','★'][p.pattern],106,93,'#061025')
      if(p.mark)text('▼',106,39,accent)
      if(p.power)text('75 %',303,65)
    }else{
      const color=['#ffae46','#87ecff','#ed93ff'][p.blast]
      for(const u of [160,220,280,340,400])circle(u,84,32,color)
      circle(280,84,39,'#203050');text(['●','★','ϟ'][p.bomb],280,94)
    }
  }
  if(id==='triggerfriends'){
    el.style.cursor='none'
    el.onpointermove=e=>{
      const r=el.getBoundingClientRect()
      const gain=Number(document.getElementById('sensitivity')?.value||100)/100
      x=Math.max(0,Math.min(600,300+((e.clientX-r.left)*600/r.width-300)*gain))
      y=Math.max(0,Math.min(168,84+((e.clientY-r.top)*168/r.height-84)*gain))
      draw()
    }
    el.onpointerleave=()=>{x=300;y=84;draw()}
  }
  return {element:el,draw}
}
