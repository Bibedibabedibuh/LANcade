// Atlas pixels, drawn once at load time. Use the same four dye keys as
// the roof tiles so the cloth follows the owner in every view.
const cloth=['#181414','#440400','#5c0400','#7c0000','#a40000']
const bronze=['#1c1410','#3c2404','#603810','#886428','#b49054','#cca874','#e8c498']
const iron=['#141414','#282828','#404040','#646464','#909090','#b4b4b4','#d8d8d8']
function pixel(c,x,y,ink){
 c.fillStyle=ink;c.fillRect(x,y,1,1)
}

// Embroidery is drawn in the folds of the fabric, before perspective and
// shading. Broad motifs remain distinct at the normal size of a tower.
const emblems={
 2:['....XX....','X...XX...X','XX..XX..XX','.XX.XX.XX.','..XXXXXX..','..XXXXXX..','.XX.XX.XX.','XX..XX..XX','X...XX...X','....XX....'],
 3:['....XXXXX','...XXXXX.','..XXXXX..','.XXXXX...','XXXXXXXXX','...XXXXX.','...XXXX..','..XXX....','.XX......','XX.......'],
 4:['..XXXXXX..','.XXXXXXXX.','XXXXXXXXXX','X..XXXX..X','X...XX...X','XXX.XX.XXX','.XXX..XXX.','..XXXXXX..','..XX.X.X..'],
 5:['...XXXXX..','.XXXX.....','.XXX......','XXX.......','XXX.......','XXX.......','XXXX......','.XXXX....X','..XXXXXXXX','....XXXX..'],
 7:['...XXXXXX....','..XXXXXXXXX..','..X...XXX.XX.','......XX...XX','.....XX.....X','....XX.......','...XX........','..XX.........','.XX..........','XX...........'],
 8:['....XXX....','..XXXXXXX..','.XXX...XXX.','XX..XXX..XX','XX..XXX..XX','.XXX...XXX.','..XXXXXXX..','....XXX....'],
 11:['X....XXX....X','XX..XXXXX..XX','XXXXXXXXXXXXX','.XXX..X..XXX.','..X...X...X..','..XX..X..XX..','...XXXXXXX...','....X.X.X....','....X.X.X....'],
 12:['....XX....','....XX....','...XXXX...','..XXXXXX..','.XXXXXXXX.','XXX.XXXXXX','XX..XXXXXX','XXX.XXXXXX','.XXXXXXXX.','...XXXX...']
}
function stitch(k,u,v,tone){
 const glyph=emblems[k]
 if(glyph[v]?.[u]!=='X')return
 const yarn=[2,5,7,8,11].includes(k)?iron:bronze
 return yarn[Math.min(6,tone+(k===7||k===11?4:3))]
}

// The hem clears the stairs. The poison tower has a split end tied to
// its woodwork, the well has a broad drape over the front of the rim.
const mounts=[
 [2,67,73,17,22,-4],[3,42,69,18,21,4],[4,43,71,18,20,1],
 [5,67,73,17,22,-4],[8,54,78,19,21,3],[12,45,91,21,16,2]
]
function drape(c,k,x,y,w,h,rise){
 const band=k===2||k===5||k===8?iron:bronze
 const slope=i=>Math.round(rise*i/w)
 for(let i=0;i<w;i++){
  const u=i/(w-1),edge=Math.min(i,w-1-i),tip=1-Math.abs(2*u-1)
  const sag=Math.round(1.5*tip)
  const length=h+Math.round(k===4?-tip*6:k===12?tip*2:tip*5)
  for(let j=0;j<=length;j++){
   const a=x+i+(j>h*.7&&k===4?1:0),b=y+slope(i)+j
   const ridge=Math.cos(u*11-1+j*.085)
   const light=ridge+.32*Math.sin(i+j*.33)-j*.024
   const shade=light>.5?4:light>-.2?3:light>-.88?2:1
   const hem=length-j
   let ink=cloth[j<3?1:shade]
   if(hem===1||hem===2)ink=bronze[shade]
   if(j===0||!edge||!hem)ink=cloth[0]
   if(j>2&&hem>2)ink=stitch(k,i-Math.floor((w-emblems[k][0].length)/2),j-sag-(k===12?3:5),shade)??ink
   if(hem===0)pixel(c,a+1,b+1,'#14141498')
   pixel(c,a,b,ink)
  }
 }
 for(let i=-2;i<w+2;i++){
  const v=y+slope(i)
  const pin=i===-1||i===w,loop=i===2||i===3||i===w-4||i===w-3
  for(let j=pin?-2:-1;j<=(pin?2:1);j++){
   const ink=pin?bronze[4-j]:loop?cloth[3-j]:band[j<0?4:j===0?2:0]
   pixel(c,x+i,v+j,ink)
  }
 }
}
function mast(c,x,y,h,mine){
 // Oak grain and iron bands. The socket sits down inside the foundation.
 const foot=y+h
 for(let j=0;j<h;j++){
  const knot=(j*7)%23<4
  for(let i=0;i<5;i++)pixel(c,x+i-2,y+j,bronze[[0,knot?2:4,3,knot?1:2,0][i]])
 }
 for(let j=0;j<7;j++){
  const r=3+Math.floor(j/3)
  for(let i=-r;i<=r;i++)pixel(c,x+i,foot+j-5,iron[Math.abs(i)===r?0:j===1?5:j===6?1:i<0?4:2])
 }
 for(const v of [y,y+(mine?15:19),foot-8])for(let i=-3;i<=3;i++){
  pixel(c,x+i,v,bronze[i===-1?6:i>1?2:4]);pixel(c,x+i,v+1,bronze[1])
 }
 for(let j=1;j<=y;j++){
  const r=mine?Math.min(j,3,y-j):Math.min(1+Math.floor(j*.65),Math.round((y-j)*.44))
  for(let i=-r;i<=r;i++)pixel(c,x+i,y-j,iron[Math.abs(i)===r?1:i<0?5:i===0?6:3])
 }
}
function flag(c,mine){
 const k=mine?7:11,x=mine?67:54,y=mine?9:14
 mast(c,x,y,mine?28:53,mine)
 // A 33 x 20 forked war flag and a shorter square-cut miner's flag.
 const w=mine?29:33,h=mine?17:20
 for(let i=0;i<w;i++){
  const t=i/w,top=y+Math.round(2*Math.sin(t*8)-t*3)
  const len=h+Math.round(2*Math.sin(t*6))
  for(let j=0;j<len;j++){
   const v=j/len
   const limit=w-1-Math.round(mine?1.8*Math.sin(v*3):9*(1-Math.abs(2*v-1)))
   if(i>limit)continue
   const fold=Math.sin(t*12+.6-v*.8)+.22*Math.cos(i*.9+j*.35)-v*.7
   const shade=fold>.46?4:fold>-.21?3:fold>-.94?2:1
   const edge=Math.min(j,len-1-j,limit-i)
   let ink=cloth[edge===0?0:shade]
   if(edge===1&&j>1)ink=bronze[shade]
   if(edge>1)ink=stitch(k,i-4,j-(mine?4:6),shade)??ink
   pixel(c,x+3+i,top+j,ink)
  }
 }
 for(let i=0;i<2;i++)for(let j=0;j<3;j++){
  const v=y+1+i*(h-4)+j
  pixel(c,x+1,v,bronze[4-j]);pixel(c,x+2,v,bronze[3-j])
 }
}
export function attachStandards(c,row){
 c.save();c.translate(0,row)
 for(const [k,x,y,w,h,slope] of mounts)drape(c,k,k*128+x,y,w,h,slope)
 for(const k of [7,11]){
  c.save();c.translate(k*128,0);flag(c,k===7);c.restore()
 }
 c.restore()
}
