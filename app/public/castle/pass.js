// One independent arena per castle. Coordinates use 32 px terrain squares.
export const cols=52,rows=112
export const point=(x,y)=>({x:x*32,y:y*32})
export function passMap(land){
 const stride=cols+1
 const relief=new Uint8Array(stride*(rows+1)),canopy=new Set()
 const ascent=[point(26,102),point(26,95),point(26,84)]
 const lanes=[-1,1].map(side=>[
  [16,5],[16,21],[15,26],[16,33],[16,41],[14,44],[5,44],[1.5,48],
  [1.5,63],[5,66],[14,66],[17,70],[17,91],[15,97],[10,101],[5,102]
 ].map(([dx,y])=>point(26+dx*side,y)))
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const i=y*stride+x,u=Math.abs(x-26)
  const rim=Math.min(x,cols-x,y,rows-y)
  const noise=Math.sin(u*.72+y*.22)+Math.sin(y*.57-u*.28)
  const spine=y<39&&u<10+noise+Math.min(0,(36-y)*1.6)
  const ledge=y>49&&y<61&&u>6+noise
  const keep=y>=73&&y<=94&&u<=Math.min(10,6+(94-y)*.65)
  const ramp=u<=3&&y>=93&&y<=95
  const ford=y>=54&&y<=56&&u<=5
  const trees=rim<2||rim<4&&noise>0||spine&&noise>.7||ledge&&noise>.8
  if(trees)canopy.add(i)
  const height=keep?3:spine||ledge?4:2
  relief[i]=height|(ramp?8:0)|(ford?16:0)|((noise<-.95?6:4)<<5)
 }
 const shrine={...point(26,42.5),radius:146,rate:.02}
 // One shared footprint for the rendered deck and the half-tile walking grid.
 const bridge={x:26*32,y:55*32,halfWidth:80,halfLength:80}
 function blocked(x,y){
  // Sample the same half-tile on either side, also at exact tile corners.
  x=Math.min(x,cols*2-x)
  if(Math.abs(y*16-bridge.y)<=48&&Math.abs(x*16-bridge.x)<=176&&Math.abs(x*16-bridge.x)>=bridge.halfWidth)return true
  if(Math.abs(x*16-shrine.x)<=32&&Math.abs(y*16-shrine.y)<=32)return true
  if(x<=0||y<=0||x>=cols*2||y>=rows*2)return true
  const k=Math.floor(y/2)*stride+Math.floor(x/2)
  for(const i of [k,k+1,k+stride,k+stride+1]){
   if(canopy.has(i))return true
   if((relief[i]&7)!==(relief[k]&7)&&!(relief[k]&8))return true
  }
  return false
 }
 return {land,W:cols*32,H:rows*32,relief,canopy,blocked,shrine,bridge,bridges:[bridge],end:ascent.at(-1),
  paths:lanes.map(l=>l.concat(ascent)),roads:[...lanes.map(l=>l.concat(ascent[0])),ascent],
  directions:['Nordwest','Nordost'],perAlly:.58,
  guide:'Zwei Nordpässe führen zur Brücke. Der Schrein davor heilt nahe Helden. Nur Flieger können das Wasser abseits der Brücke überqueren. Beide Gruppen kommen über die Südrampe zur Burg.'}
}
