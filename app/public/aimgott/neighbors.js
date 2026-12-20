// Transparent, side-on gunner for the adjacent firing lanes. The yard mirrors
// the opposite row, so the uniform uses a shoulder stripe instead of lettering.
export function neighbor(side,gun,variant=0) {
  const canvas=document.createElement('canvas')
  canvas.width=380;canvas.height=440
  const c=canvas.getContext('2d')
  const ct=side!=='t', pistol=gun==='pistol', scope=gun==='awp', ak=gun==='ak'
  const [hi,mid,lo,trim]=ct?['#8ea8be','#425f79','#283a51','#5dc9ed']:['#e1c493','#ae8455','#68492f','#ffb54d']
  const dark='#17202a', rubber='#222831', metal='#59636d', glint='#b9c9d1'
  function shade(x,y,u,v,...colors) {
    const g=c.createLinearGradient(x,y,u,v)
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
    return g
  }
  function shape(d,color,border=dark,width=3) {
    const p=new Path2D(d)
    if(color){c.fillStyle=color;c.fill(p)}
    if(border){c.lineWidth=width;c.strokeStyle=border;c.stroke(p)}
  }
  const line=(d,color,size)=>shape(d,null,color,size)
  c.lineJoin=c.lineCap='round'
  // Shoulder, neck and far sleeve.
  shape('M33 440L51 218L101 150L150 121L194 187L224 229L261 178L278 193L228 298L195 288L206 440Z',lo)
  shape('M68 115L148 85L196 142L174 189L104 194L78 140Z',rubber)
  // Cloth helmet, rail and tinted visor.
  shape('M158 77L209 91L216 130L207 134L201 155L179 160L147 137Z','#2e353b')
  shape('M160 88L218 97L211 119L179 120Z',shade(175,96,206,117,'#0c1820','#325767','#101d26'))
  line('M180 96L214 100',glint,3)
  shape('M56 128C41 83 63 22 119 13Q192 3 214 69L222 90L191 91L169 83L126 112L104 148Z',
    shade(93,20,114,128,hi,mid,lo))
  line('M65 64Q87 13 145 20L179 33',hi,5)
  shape('M111 16Q176 26 181 69L196 71Q187 23 144 15Z',lo,null)
  shape('M54 84L144 73L183 60L214 72L218 85L171 78L141 99L58 105Z',rubber)
  line('M63 91L127 84M176 68L207 74',metal,5)
  line('M79 122L99 126',trim,7)
  shape('M145 73L166 84L165 131L155 148L127 142L118 115L127 84Z',shade(118,84,160,119,metal,rubber,dark))
  shape('M135 91L155 96L155 128L134 135L126 111Z',mid,rubber)
  line('M133 103L137 123',hi,3)
  line('M155 129L176 149L203 149',dark,6)
  // Stock, receiver and sights.
  if(pistol){
    shape('M243 142H320L326 148V166H277L264 202L245 191L249 164H239Z',rubber)
    line('M246 147H320',metal,6)
    line('M248 141V137M313 141V137',dark,6)
    line('M253 151L250 158M261 151L258 158M269 151L266 158',glint,2)
  }else{
    line('M255 157H371',dark,10)
    line('M350 157H370',rubber,16)
    shape('M146 170L194 142H311L317 165L252 175L260 224L236 228L222 178L152 211Z',
      scope?'#586046':rubber)
    shape('M249 144H309L313 162L247 164Z',ak?'#b77440':scope?'#879061':metal)
    line('M164 167L199 147H241',metal,5)
    for(let i=0;i<5;i++)line('M'+(259+i*10)+' 149v7',dark,4)
    if(scope){
      line('M189 125H282',dark,24)
      line('M186 125H207M264 125H285M229 121H238',rubber,34)
      line('M217 126V143M250 126V143',dark,12)
      line('M189 115H204M264 115H279',metal,4)
    }else{
      line('M215 142V134H227L234 142M310 154L326 131V155',dark,6)
      if(ak)line('M302 146L329 147L334 157',rubber,7)
    }
  }
  // Support hand and padded sleeve.
  shape('M235 205L244 164L253 156L272 160L281 180L269 205Z',rubber)
  line('M251 167L269 171M248 176L269 181M247 185L266 191',metal,3)
  shape('M129 187Q166 162 188 197L216 235L242 188L277 208L253 269L218 310L162 282L121 236Z',
    shade(198,180,161,271,hi,mid,lo))
  shape('M234 195L239 184L280 204L274 217Z',lo)
  line('M221 237L210 261L234 253M191 225L195 246L179 238',lo,6)
  line('M223 232L238 206',hi,4)
  // Plate carrier, side strap and stitched webbing.
  shape('M22 440L40 305L24 247Q29 192 88 164L140 167L180 255L182 332L197 440Z',
    shade(30,194,163,320,mid,lo,dark))
  shape('M36 217L70 179L104 180L72 231M132 171L155 174L169 235L144 238Z',rubber)
  shape('M34 238L59 214L135 206L161 244L163 369L48 384Z',shade(39,224,145,364,mid,lo),dark,5)
  line('M48 241L65 224L132 218',hi,3)
  shape('M56 247L133 239L138 269L59 277Z',rubber)
  for(let i=0;i<1+variant%3;i++)line('M'+(70+16*i)+' 255l7 10',trim,6)
  for(let i=0;i<4;i++){
    const y=297+18*i
    line('M50 '+y+'l100 -11',dark,13)
    line('M50 '+(y-3)+'l100 -11',mid,6)
  }
  shape('M26 381L188 359L194 386L23 410Z',rubber)
  shape('M47 383L91 377L97 440H50ZM106 375L148 370L159 440H113Z',lo)
  line('M51 395L87 390M112 386L145 381',mid,7)
  return canvas
}
