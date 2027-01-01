import {terrainFor} from './terrain.js'

// Reserve a dry margin for the timber apron. Only use cells surrounded by
// water, so no glint can travel across a bank, a ford edge or a bridge.
export function openWater(map){
 const {stride,codes}=terrainFor(map),rows=[]
 const wet=new Uint8Array(codes.length)
 for(let row=0;row<map.H/32;row++){
  const cells=[]
  for(let col=0;col<map.W/32;col++){
   const k=row*stride+col
   if(codes[k]>2||codes[k+1]>2||codes[k+stride]>2||codes[k+stride+1]>2)continue
   const x=col*32+16,y=row*32+16
   if(map.bridges.some(b=>Math.abs(b.x-x)<b.halfWidth+32&&Math.abs(b.y-y)<b.halfLength+16))continue
   wet[k]=1
   cells.push({x,y,phase:((Math.imul(k,2654435761)>>>0)/4294967296)*6.283})
  }
  rows.push(cells)
 }
 return {
  contains(x,y){
   if(x<0||y<0||x>=map.W||y>=map.H)return false
   return !!wet[Math.floor(y/32)*stride+Math.floor(x/32)]
  },
  draw(c,v,now){
   const time=v.reduced.matches?0:now*.001
   const last=Math.min(rows.length,Math.ceil((v.top+v.h)/32))
   c.save()
   c.globalCompositeOperation='lighter'
   c.fillStyle='#82d5ee'
   for(let j=Math.max(0,Math.floor(v.top/32));j<last;j++)for(const p of rows[j]){
    if(p.x<v.left-16||p.x>v.left+v.w+16)continue
    const flow=time*(.92+.48*Math.sin(p.y*.067)+.23*Math.cos(p.x*.024))
   const a=p.phase+flow*1.74+p.y*.014
    const pulse=.5+.5*Math.sin(a)
    const x=p.x+Math.round(9*Math.sin(flow+p.phase)+3*Math.cos(a*.94)),y=p.y+Math.round(Math.cos(p.phase*2)*10)
    c.globalAlpha=.07+.25*pulse*pulse
    c.fillRect(x-6,y,7+Math.round(pulse*8),1)
    c.fillRect(x-8,y+1,4,1)
    if(pulse>.6){
     c.globalAlpha=(pulse-.6)*.46
     c.fillRect(x+2,y+3,4,1)
     c.fillRect(x+6,y-2,3,1)
    }
   }
   c.restore()
  }
 }
}

// Use the existing raindrop's landing coordinates and lifetime. The marks
// are short pixel arcs instead of an independent layer of random splashes.
export function rainRing(c,p,age){
 const r=Math.max(1,Math.round((age-.84)*44*p.k)),h=Math.ceil(r*.4)
 const x=Math.round(p.x),y=Math.round(p.y)
 c.fillStyle='#a5eaff'
 c.fillRect(x-r,y,2,1);c.fillRect(x+r-1,y,2,1)
 c.fillRect(x-(r>>1),y-h,r,1);c.fillRect(x-(r>>1),y+h,r,1)
}
