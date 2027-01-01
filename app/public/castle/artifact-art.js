// Hand-drawn masks with a shared burnished rim, gold mounts and jewel highlights.
const masks=[
 ['..xxx...xxx','x##++x.x#++x','x#++++x++++x','x++++++++++x','x++++++++++x','.x++++++++x','..x++++++x','...x++++x','....x++x','.....xx'],
 ['.....#g','#....gg....#','gg...gg...gg','gg..gggg..gg','ggggg++ggggg','.ggg+#++ggg','.gggg++gggg','.##########','.bbbbbbbbbb'],
 ['.....##','....#++#','...#++++#','....x++++#','.....x++++#','....gbx++++#','...gb..x++x','..gb....xx','.gb','gb'],
 ['....gggg','..gg++++gg','.g##+#x+++g','g##++xx+++#g','.g#++xx++#g','..gg++++gg','....gggg'],
 ['.........##','........#+x','.......#+x','......#+x','.#...#+x','..g.#+x...+','..bg+x...++','..gbg.....x','.gb..g','#b....b'],
 ['.##########','.gg++++++gg','..g#+++++g','..g#gggggb','...gggggb','....bggb','.....gb','.....gb','...gggggg','..#ggggggb'],
 ['........ggg','......gg++g','.....g+++#g','....g+++#+.g','...g+++#++g','..g.+g#++g','..g++#ggg','.g++#++g','...#gg','..#'],
 ['....gggg','..gg.++.gg','.g..+..+..g','g.++++++++.g','g..++##++..g','g..++##++..g','g.++++++++.g','.g..+..+..g','..gg.++.gg','....gggg'],
 ['....####','..##gggggb','.gggb#gbggb','g#gbg..gbggb','g#gb.++.bggb','gggb.++.bggb','bggbg..gbggb','.bggbggbggb','..bggggggb','....bbbb'],
 ['.##########','..g++++++g','..g#gggg+g','...g#++bg','....ggbb','.....gg','....g+gb','...g++ggb','..g+gggggb','.gggggggggg']
]
const jewels=['#ff3547','#ba69ff','#a9c5e1','#52edff','#ff3c46','#65efa8','#ff7127','#dc7fff','#ffd35a','#6fe2ff']
const tiles=new Map()
export function artifactTile(i){
 if(tiles.has(i))return tiles.get(i)
 const cv=document.createElement('canvas')
 cv.width=44;cv.height=36
 const c=cv.getContext('2d');c.scale(2,2)
 const fill=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const palette={g:'#ffbd39',b:'#a15022','#':'#fffbcc',x:'#78202b','+':jewels[i]}
 fill('#a8571e',0,0,22,18);fill('#ffe081',0,0,21,17);fill('#150c15',1,1,20,16)
 for(const x of [0,20])for(const y of [0,16])fill('#fffac3',x,y,2,2)
 const mask=masks[i]
 for(const [j,row] of mask.entries())for(const [k,s] of [...row].entries()){
  if(!palette[s])continue
  const x=k+5,y=j+Math.floor((18-mask.length)/2)
  fill('#040006',x+1,y+1)
  fill(palette[s],x,y)
  if(s==='+')fill('#fffac659',x,y,.5,.5)
  if(s!=='#')fill('rgba(23,0,20,'+Math.max(0,(k+j-7)*.034)+')',x,y)
 }
 tiles.set(i,cv)
 return cv
}
