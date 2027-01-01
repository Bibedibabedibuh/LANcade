import {W} from './rules.js'
// Original 5 x 7 glyphs. Each number is one row, most significant bit first.
// Keep the strokes hard-edged at fractional zoom by snapping both endpoints.
const font={
  '…':[0,0,0,0,0,0,21],
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  Ä:[10,0,14,17,31,17,17],Ö:[10,0,14,17,17,17,14],Ü:[10,0,17,17,17,17,14],
  a:[0,0,14,1,15,17,15],b:[16,16,30,17,17,17,30],c:[0,0,15,16,16,16,15],
  d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,15],f:[6,9,8,30,8,8,8],
  g:[0,0,15,17,17,15,1,14],h:[16,16,30,17,17,17,17],i:[4,0,12,4,4,4,14],
  j:[2,0,6,2,2,2,18,12],k:[16,16,18,20,24,20,18],l:[12,4,4,4,4,4,14],
  m:[0,0,26,21,21,21,17],n:[0,0,30,17,17,17,17],o:[0,0,14,17,17,17,14],
  p:[0,0,30,17,17,30,16,16],q:[0,0,15,17,17,15,1,1],r:[0,0,22,25,16,16,16],
  s:[0,0,15,16,14,1,30],t:[8,8,30,8,8,9,6],u:[0,0,17,17,17,17,15],
  v:[0,0,17,17,17,10,4],w:[0,0,17,17,21,21,10],x:[0,0,17,10,4,10,17],
  y:[0,0,17,17,17,15,1,14],z:[0,0,31,2,4,8,31],
  ä:[10,0,14,1,15,17,15],ö:[10,0,14,17,17,17,14],ü:[10,0,17,17,17,17,15],
  ß:[12,18,18,20,18,18,22],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],
  ' ':[],'.':[0,0,0,0,0,6,6],',':[0,0,0,0,0,6,4,8],':':[0,6,6,0,6,6],
  '#':[10,10,31,10,31,10,10],'%':[25,25,2,4,8,19,19],'/':[1,1,2,4,8,16,16],
  '-':[0,0,0,31],'–':[0,0,0,31],'+':[0,4,4,31,4,4],'×':[0,17,10,4,10,17],
  '·':[0,0,0,4],'›':[0,8,12,14,12,8],'→':[0,4,2,31,2,4],'<':[1,2,4,8,4,2,1],
  '←':[0,4,8,31,8,4],'↑':[4,14,21,4,4,4,4],'↓':[4,4,4,4,21,14,4],
  '↵':[0,1,5,9,31,8,4],'⌫':[0,15,21,18,21,15],'−':[0,0,0,31],
  '÷':[0,4,0,31,0,4],'▼':[0,0,31,14,4],'▲':[0,0,4,14,31],
  '★':[4,4,31,14,14,27,17],'!':[4,4,4,4,4,0,4],'?':[14,17,1,2,4,0,4],
  '_':[0,0,0,0,0,0,31],'(':[2,4,8,8,8,4,2],')':[8,4,2,2,2,4,8]
}
// Chunkier numerals for the score and rank.
const display={
  0:[62,99,99,103,107,115,99,99,62],1:[12,28,60,12,12,12,12,12,63],
  2:[62,99,3,7,14,28,56,112,127],3:[126,3,3,6,30,3,3,99,62],
  4:[6,14,30,54,102,127,6,6,6],5:[127,96,96,126,3,3,3,99,62],
  6:[30,48,96,126,99,99,99,99,62],7:[127,99,3,6,12,24,24,24,24],
  8:[62,99,99,54,62,99,99,99,62],9:[62,99,99,99,63,3,3,6,60],
  '#':[0,54,54,127,54,127,54,54,0]
}
// A second pixel master at 10×14 (14×18 for the large score). Resolve
// corners from the four neighbouring strokes once, before snapping to
// physical pixels. Preserve isolated dots and thin punctuation.
const detailed=new Map()
function refine(g,w){
  if(detailed.has(g))return detailed.get(g)
  const result=[]
  const on=(x,y)=>x>=0&&x<w&&!!(g[y]&(1<<(w-1-x)))
  for(let y=0;y<g.length;y++){
    const row=[0,0]
    for(let x=0;x<w;x++){
      const m=on(x,y),u=on(x,y-1),d=on(x,y+1),l=on(x-1,y),r=on(x+1,y)
      const edge=u!==d&&l!==r
      const pixel=(a,b)=>Number(edge&&a===b?a:m)
      row[0]=(row[0]<<2)|(pixel(u,l)<<1)|pixel(u,r)
      row[1]=(row[1]<<2)|(pixel(d,l)<<1)|pixel(d,r)
    }
    result.push(...row)
  }
  detailed.set(g,result)
  return result
}
// Optical corrections for numerals, diagonals and tight joins.
const digits=[
  [252,510,903,771,771,779,795,819,867,835,771,903,510,252],
  [24,56,120,248,216,24,24,24,24,24,24,24,510,510],
  [252,510,903,771,3,7,14,28,56,112,224,448,1023,1023],
  [1022,1023,7,14,28,56,62,31,7,3,771,903,510,252],
  [12,28,60,124,236,460,908,780,1023,1023,12,12,12,12],
  [1023,1023,768,768,768,1020,1022,7,3,3,771,903,510,252],
  [124,254,448,896,768,892,1022,903,771,771,771,903,510,252],
  [1023,1023,771,7,14,28,56,112,224,192,192,192,192,192],
  [252,510,903,771,771,390,252,510,903,771,771,903,510,252],
  [252,510,903,771,771,771,903,511,251,3,7,14,508,248]
]
digits.forEach((g,i)=>detailed.set(font[i],g))
const runs=new Map()
function spans(rows,width){
  if(!runs.has(rows)){
    const parts=[],last=new Map()
    rows.forEach((value,j)=>{
      for(let i=0;i<width;){
        if(!(value&(1<<(width-1-i)))){i++;continue}
        const start=i++
        while(i<width&&(value&(1<<(width-1-i))))i++
        // Join identical runs on adjacent rows before snapping their outer edges.
        const key=start*(width+1)+i,prev=last.get(key)
        if(prev&&prev[3]===j)prev[3]++
        else{
          const part=[start,i,j,j+1]
          parts.push(part)
          last.set(key,part)
        }
      }
    })
    runs.set(rows,parts)
  }
  return runs.get(rows)
}
const round=Math.round
export const fieldScale=c=>c.fieldWidth?c.fieldWidth/W:c.canvas.width/640
// Map the flight area and the instrument panel separately. Snap once at the
// output resolution so text stays crisp even at fractional display scales.
export function hudBox(c,x,y,w,h,col){
  const panel=c.fieldWidth&&x>=W
  const sx=panel?(c.canvas.width-c.fieldWidth)/(640-W):fieldScale(c)
  const sy=(panel&&c.panelHeight||c.canvas.height)/(c.logicalHeight??360)
  const start=panel?c.fieldWidth+(x-W)*sx:x*sx
  const l=round(start),t=round(y*sy)
  c.fillStyle=col
  c.fillRect(l,t,(w===640?c.canvas.width:round(start+w*sx))-l,round((y+h)*sy)-t)
}
export function label(c,value,x,y,color='#edf5ff',size=10,align='left',maxAdvance=Infinity){
  const panel=c.fieldWidth&&x>=W
  const sx=panel?(c.canvas.width-c.fieldWidth)/(640-W):fieldScale(c)
  const sy=(panel&&c.panelHeight||c.canvas.height)/(c.logicalHeight??360)
  const anchor=panel?c.fieldWidth+(x-W)*sx:x*sx
  const chars=Array.from(String(value))
  if(!chars.length)return
  const big=size>=18&&chars.every(ch=>display[ch])
  const baseCols=big?7:5,baseRows=big?9:7
  const fontScale=c.logicalHeight?Math.min(sx,sy*1.45):panel?Math.min(sx,sy*1.14):sx
  const advance=round(Math.min(maxAdvance*sx,size*(big?.63:.626)*fontScale)*chars.length)/chars.length
  const height=Math.max(baseRows,round(size*(big?.81:.765)*Math.min(sy*1.14,Math.max(sy,fontScale))))
  const hd=height>=baseRows*2&&advance>=baseCols*2+1
  const cols=baseCols*(hd?2:1),rows=baseRows*(hd?2:1)
  const start=round(anchor-advance*chars.length*(align==='center'?.5:align==='right'?1:0))
  const top=round(y*sy)-height
  c.fillStyle=color
  for(let i=0;i<chars.length;i++){
    const ch=chars[i],g=big?display[ch]:font[ch]
    const left=start+round(advance*i)
    if(!g){
      // Preserve names in scripts outside the Latin game font.
      c.font='bold '+height+'px sans-serif'
      c.fillText(ch,left,top+height,advance)
      continue
    }
    const width=Math.max(cols,round((i+1)*advance)-round(i*advance)-Math.max(1,round(advance/(baseCols+1))))
    for(const [a,b,j,end] of spans(hd?refine(g,baseCols):g,cols)){
      const l=round(a*width/cols),t=round(j*height/rows)
      c.fillRect(left+l,top+t,round(b*width/cols)-l,round(end*height/rows)-t)
    }
  }
}
