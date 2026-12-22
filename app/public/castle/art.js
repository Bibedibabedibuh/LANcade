import {packs} from './art/packs.js'
import {cleanAtlas} from './shadows.js'
export const biome=land=>[0,1,3,2,2,3][land]
export const art={}
const combatPacks=packs.filter(row=>['Welle','Effekt'].includes(row[4])).map(([id])=>'packs/'+id)
const portraits=['portrait','patch/portrait-s_port','patch/portrait-l_port','patch/portrait-x_port']
export function setPortraitTheme(land){
 const name=portraits[biome(land)]
 document.documentElement.style.setProperty('--portraits','url("art/'+name+'.png")')
 art.portrait=name==='portrait'?art.forestPortraits:art[name]
}
// A lowered iron grate covers only the magic surface inside the stone arch.
function portcullis(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=160
 const c=canvas.getContext('2d')
 for(let y=41;y<=75;y++){
  const left=Math.max(43+Math.floor((y-55)*.46),Math.floor(118-y*1.35))
  const right=Math.min(72,Math.ceil(65+(y-41)*.55),Math.ceil(77-(y-60)*1.45))
  for(let x=left;x<=right;x++){
   const bar=(x-Math.floor(y*.33)+50)%5,brace=(y+Math.floor(x*.61))%11
   c.fillStyle=brace===0?'#59534a':brace===1?'#201c1a':bar===0?'#454341':bar===1?'#292524':'#0e0b0b'
   c.fillRect(x,y,1,1)
  }
 }
 document.documentElement.style.setProperty('--gate-grate','url('+canvas.toDataURL()+')')
 return canvas
}
export const ready=typeof Image==='undefined'?Promise.resolve():Promise.all(['rock','s_rock','x_rock','symbols','crests','commands','warrior','axe','goods-hd','actors','forts','structures','weapons','effects','forest','iceland','swamp','xswamp','faces',...portraits,...combatPacks].map(async name=>{
 const img=new Image()
 img.src=new URL('./art/'+name+'.png',import.meta.url)
 await img.decode()
 art[name]=name==='structures'||name==='forts'||name.endsWith('rock')?cleanAtlas(img):img
 if(name==='forts')art.grate=portcullis()
})).then(()=>{
 art.forestPortraits=art.portrait
 // Use the windowed, unmounted cannon tower in the map and every preview.
 const bare=art.structures.getContext('2d')
 for(let i=0;i<4;i++){
  bare.clearRect(128,256*i,128,128)
  bare.drawImage(art.structures,128,(8+i)*128,128,128,128,256*i,128,128)
 }
 // Add a column for the Spellbringer. Its crystal uses the native pixel grid.
 const atlas=document.createElement('canvas'),source=art.structures
 atlas.width=17*128;atlas.height=source.height
 const c=atlas.getContext('2d')
 c.drawImage(source,0,0)
 const colors={x:'#140e23',s:'#2e2759',b:'#6149bb',v:'#ad75f9',a:'#70f4ff',w:'#fdfaff',g:'#dfab46',d:'#684020',r:'#a40000'}
 const jewel=[
  '.......x.......','......xwx......','.....xwava.....','..x.xwaavbx.x..',
  '.xgxwawavvbxgx.','.xgxawavvbbsdx.','.xdxavvvbbsxdx.',
  '..xgxavbbsxgx..','..xdgxvbsxgdx..','...xdgxvxgdx...','....xggxggx....','....xrrrrrx....','...xdgggggdx...']
 for(let y=0;y<1024;y+=256){
  c.drawImage(source,12*128,y,128,256,2048,y,128,256)
  for(const [j,row] of jewel.entries())for(const [i,p] of [...row].entries()){
   if(p==='.')continue
   c.fillStyle=colors[p];c.fillRect(2082+i*4,y+2+j*4,4,4)
  }
 }
 art.structures=atlas
})
// Only cache the tiles in use. A full structure atlas per player would cost
// 12 MiB even when that player has only built a single tower.
const dyedTiles=new WeakMap()
export function playerTile(img,x,y,w,h,tint){
 if(!img||!/^#[a-f0-9]{6}$/i.test(tint))return null
 let tiles=dyedTiles.get(img)
 if(!tiles)dyedTiles.set(img,tiles=new Map())
 const key=[x,y,w,h,tint].join('/')
 if(tiles.has(key))return tiles.get(key)
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 const c=cv.getContext('2d'),color=tint.slice(1).match(/../g).map(s=>parseInt(s,16))
 c.drawImage(img,x,y,w,h,0,0,w,h)
 const pixels=c.getImageData(0,0,w,h),d=pixels.data
 for(let i=0;i<d.length;i+=4){
  const r=d[i],g=d[i+1],b=d[i+2]
  // Four player shades shared by buildings and weapons, plus the rally flag.
  const signal=img===art.actors?r>54&&r>g*4&&b<12:
   b===0&&(g===4&&(r===68||r===92)||g===0&&(r===124||r===164)||
    img===art.structures&&x===11*128&&(r===108&&g===4||r===201&&g===12))
  if(signal)for(let k=0;k<3;k++)d[i+k]=color[k]*r/196
 }
 c.putImageData(pixels,0,0)
 // Elemental towers and the mine have no team-coloured trim. Keep their
 // magic colours intact and hang a small pennant at the entrance.
 if(img===art.structures&&[2,3,4,5,7,8,12].includes(x/128)){
  const cloth=['.dd.....dd.','dgggggggggd','dhtttttttsd','dhtttttttsd','dhtttttttsd','dhtttttttsd','dhtttttttsd','dhtttdtttsd','dhtsd.ddtsd','dhsd...dsd.','ddd.....dd.']
  const inks={d:'#23151b',g:'#ddb359',h:tint,t:tint,s:tint}
  for(const [j,line] of cloth.entries())for(const [i,p] of [...line].entries()){
   if(p==='.')continue
   const a=53+i*2,b=75+j*2
   c.fillStyle=inks[p];c.fillRect(a,b,2,2)
   if(p==='s'||p==='h'){c.fillStyle=p==='s'?'#0007':'#fff5';c.fillRect(a,b,2,2)}
  }
 }
 if(tiles.size>=(img===art.actors?16:256))tiles.delete(tiles.keys().next().value)
 tiles.set(key,cv)
 return cv
}
export function stronghold(c,theme,i,x,y,w,tint){
 const tile=playerTile(art.forts,i*160,theme*160,160,160,tint)
 c.drawImage(tile||art.forts,tile?0:i*160,tile?0:theme*160,160,160,Math.round(x-w/2),Math.round(y-w/2),w,w)
}
export function structure(c,img,theme,k,x,y,w,scaffold=false,unmounted=false,tint){
 const row=unmounted?8+theme:2*theme+Number(scaffold)
 const tile=playerTile(img,k*128,row*128,128,128,tint)
 c.drawImage(tile||img,tile?0:k*128,tile?0:row*128,128,128,Math.round(x-w/2),Math.round(y-w*.8),w,w)
}
export function effect(c,key,frame,x,y,w,flip=false){
 c.save();c.translate(Math.round(x),Math.round(y))
 if([5,8,9,19].includes(key))c.globalCompositeOperation='lighter'
 if(flip)c.scale(-1,1)
 c.drawImage(art.effects,frame*72,key*72,72,72,-w/2,-w/2,w,w)
 c.restore()
}
