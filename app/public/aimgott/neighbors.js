// Transparent, side-on gunner for the adjacent firing lanes. The yard mirrors
// the opposite row, so the uniform uses a shoulder stripe instead of lettering.
export function neighbor(side,gun,variant=0) {
  const canvas=document.createElement('canvas')
  canvas.width=436;canvas.height=932
  const c=canvas.getContext('2d')
  c.translate(52,0)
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
  // Stagger the boots in depth. The dark contact patches anchor both soles.
  for(const [x,y,rx,ry,alpha] of [[146,895,188,30,.23],[255,883,86,13,.4],[48,909,93,15,.5]]){
    c.beginPath();c.ellipse(x,y,rx,ry,-.06,0,Math.PI*2)
    c.fillStyle='rgba(12,16,24,'+alpha+')';c.fill()
  }
  function boot(x,y){
    c.save();c.translate(x,y)
    shape('M-34 -107L32 -103L38 -60L56 -42Q102 -36 104 -16L101 -5L-33 -2L-39 -21L-32 -54Z',
      shade(-32,-76,63,-12,metal,rubber,dark),dark,5)
    shape('M-38 -18L17 -14L55 -18L105 -21L104 -5L90 1H43L35 -4H10L7 1H-36Z','#101822')
    shape('M-35 -96L30 -99L36 -77L-32 -72Z',rubber)
    line('M-27 -68L-23 -33L-3 -21M10 -86L33 -88M16 -73L36 -75M21 -60L40 -63M29 -48L45 -53M66 -32L88 -29',metal,5)
    line('M-28 -99L23 -101M36 -44L50 -47M76 -33L89 -30',glint,2)
    c.restore()
  }
  boot(214,883)
  // Far leg, flexed forward at the knee.
  shape('M86 411L193 401L218 474L281 618L268 665L256 740L259 782L246 799L250 814L168 810L162 786L170 752L167 702L174 660L111 552L80 485Z',
    shade(255,571,151,603,mid,lo,dark),dark,5)
  shape('M188 593L260 580L284 607L278 654L248 675L200 657Z',rubber)
  shape('M236 604L270 595L280 611L273 645L245 654L229 628Z',metal)
  line('M246 613L271 608M244 626L269 620',dark,5)
  line('M196 519L221 552L207 553M242 678L221 722L246 711M178 768L220 781',mid,7)
  line('M216 488L250 567M262 683L249 738',hi,4)
  boot(4,909)
  // Near leg, thigh pocket and articulated knee pad.
  shape('M30 404L166 410L160 468L132 530L119 604L113 641L101 677L83 697L73 745L43 800L49 819L32 837L-37 825L-40 803L-30 791L-20 720L3 665L6 606L-1 561L12 460Z',
    shade(0,565,125,592,hi,mid,lo,dark),dark,5)
  shape('M6 480L139 491L135 517L3 506ZM0 567L124 578L120 599L4 592Z',rubber)
  shape('M10 484L95 490L80 580L3 572Z',lo)
  shape('M8 484L98 489L92 518L47 526L4 509Z',mid)
  line('M15 491L87 496M18 534L15 562L34 568M-2 698L-13 762',hi,4)
  line('M49 501L47 529M13 617L76 633M27 700L71 710L43 731M-18 777L37 791M-24 805L38 812',lo,8)
  shape('M5 615L96 606L121 620L104 681L75 703L-1 681L-4 655L56 668L63 640L1 636Z',rubber)
  shape('M55 624L106 608L123 625L113 676L82 698L48 681L42 654Z',shade(43,616,95,686,metal,rubber,dark),dark,5)
  line('M60 631L102 618M65 649L106 638M63 665L101 656',metal,5)
  line('M54 641L60 629L101 617',glint,3)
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
  shape('M24 434L201 424L197 457L23 469Z',rubber)
  shape('M151 429L190 427L188 454L152 456Z',metal)
  line('M161 438L181 437M31 445L135 440',dark,6)
  return canvas
}
