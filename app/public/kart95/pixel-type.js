// Five columns per glyph, low bit at the top. Each glyph is painted on
// the same integer grid as the game's 8- and 16-pixel HUD tiles.
const columns={
 A:'7e0909097e',B:'7f49494936',C:'3e41414122',D:'7f4141221c',E:'7f49494941',F:'7f09090901',
 G:'3e4149497a',H:'7f0808087f',I:'00417f4100',J:'2040403f00',K:'7f08142241',L:'7f40404040',
 M:'7f020c027f',N:'7f0204087f',O:'3e4141413e',P:'7f09090906',Q:'3e4151215e',R:'7f09192946',
 S:'2649494932',T:'01017f0101',U:'3f4040403f',V:'1f2040201f',W:'7f2018207f',X:'6314081463',
 Y:'0304780403',Z:'6151494543',0:'3e5149453e',1:'00427f4000',2:'6251494946',3:'2241494936',
 4:'1814127f10',5:'2745454539',6:'3e49494932',7:'0171090503',8:'3649494936',9:'264949493e',
 '.':'0060600000',':':'0036360000','·':'0008080000','/':'6010080403','!':'00005f0000',
 '+':'08083e0808','-':'0808080808','?':'0201510906','×':'2214081422',"'":'0000030000',
 'Ä':'7c1312137c','Ö':'3c4342433c','Ü':'3c4140413c','_':'4040404040',
 '←':'081c2a0808','→':'08082a1c08','↑':'04027f0204','↓':'10207f2010',
 '⌫':'1c3e2a362a','↵':'081c2a080f',',':'0040200000','<':'0814224100','#':'147f147f14',
 '^':'0402010204','´':'0004020100'
}
const masks=Object.fromEntries(Object.entries(columns).map(([k,v])=>[k,v.match(/../g).map(s=>parseInt(s,16))]))
function drawText(c,label,x,y,color='#fff',maxWidth=Infinity){
  const text=String(label).toUpperCase(),glyphs=Array.from(text)
  c.save();c.translate(Math.round(x),Math.round(y))
  c.fillStyle=color
  if(glyphs.some(ch=>!masks[ch]&&ch.trim())){
    c.font='bold 10px monospace';c.textBaseline='top'
    c.fillText(label,0,-2,Math.min(maxWidth,glyphs.length*6))
  }else{
    if(glyphs.length*6>maxWidth)c.scale(maxWidth/(glyphs.length*6),1)
    for(const [i,ch] of glyphs.entries())if(masks[ch]){
      for(let j=0;j<5;j++)for(let row=0;row<7;row++)if(masks[ch][j]&(1<<row))c.fillRect(i*6+j,row,1,1)
    }
  }
  c.restore()
}

// Cache nameplates and recurring readouts. A twelve-kart grid otherwise
// needs several thousand fillRect calls just for lettering on each frame.
const labels=new Map()
export function pixelText(c,label,x,y,color='#fff',maxWidth=Infinity){
  const width=Math.min(Math.ceil(maxWidth),Array.from(String(label).toUpperCase()).length*6)
  if(!(width>0))return
  const key=color+'|'+width+'|'+label
  let tile=labels.get(key)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=width;tile.height=10
    drawText(tile.getContext('2d'),label,0,1,color,width)
    if(labels.size>=192)labels.delete(labels.keys().next().value)
    labels.set(key,tile)
  }
  c.drawImage(tile,Math.round(x),Math.round(y)-1)
}
