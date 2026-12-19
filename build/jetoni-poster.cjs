// Optional lobby artwork build. Uses Jetoni Wars' original star token renderer
// and an inked portrait based on the in-game Don Jetoni sprite in mafia.js.
// Run with node build/jetoni-poster.cjs [path to Jetoni Wars source folder].
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const pub=path.resolve(__dirname,'../app/public')
const game=path.resolve(process.argv[2]||path.join(pub,'jetoni'))

function render(){
  const target=document.getElementById('cover'),c=target.getContext('2d')
  c.scale(2,2)
  c.lineJoin='round'; c.lineCap='round'
  let seed=20261218
  const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const ink='#120c29',cyan='#79faff',pink='#ff42bc',cream='#fff0c8'
  function fill(color){c.fillStyle=color}
  function path(d,f,s,w=2){
    let p=d instanceof Path2D?d:new Path2D(d)
    if(f){fill(f);c.fill(p)}
    if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}
    return p
  }
  function grad(g,colors){colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
  const lin=(x,y,a,b,...colors)=>grad(c.createLinearGradient(x,y,a,b),colors)
  const rad=(x,y,s,...colors)=>grad(c.createRadialGradient(x,y,0,x,y,s),colors)
  function light(x,y,s,color){
    fill(rad(x,y,s,color,color.slice(0,7)+'00'))
    c.fillRect(x-s,y-s,2*s,2*s)
  }
  function dot(x,y,s,color){
    fill(color); c.beginPath(); c.arc(x,y,s,0,Math.PI*2); c.fill()
  }
  function flare(x,y,s,color='#fff3a6',angle=0){
    c.save();c.translate(x,y);c.rotate(angle)
    c.globalCompositeOperation='lighter'
    light(0,0,s,color.slice(0,7)+'92')
    c.scale(s/40,s/40)
    path('M0 -46 Q2 -5 5 -4 L31 0 Q4 2 4 5 L0 46 Q-2 5 -5 4 L-31 0 Q-4 -2 -4 -5 Z','#fffffb')
    c.restore()
  }

  // Counter-light and diagonal casino streaks.
  fill(rad(478,210,630,'#fffebe','#a154ed','#4617a1','#160d4c'))
  c.fillRect(0,0,960,494)
  c.save();c.translate(487,239)
  for(let i=0;i<240;i++){
    c.rotate(.02618)
    c.save()
    c.globalAlpha=rnd()*.4
    c.scale(.44+rnd()*.85,rnd()**2*.68)
    path('M100 0 L880 -10 L930 22Z',i%3?'#da48ff':'#40169d')
    c.restore()
  }
  c.restore()
  c.save();c.translate(475,250);c.rotate(-.53)
  for(let i=0;i<210;i++){
    let x=rnd()*1450-725,y=rnd()*1040-520,w=100+rnd()*520
    let color=['#8935ff','#59bcff','#ff3ed9','#9000e3','#4ceaff','#e692ff'][i%6]
    c.globalAlpha=.08+rnd()*.68
    fill(lin(x,y,x+w,y,color+'00',color,color+'00'))
    c.fillRect(x,y,w,.5+rnd()**4*16)
  }
  c.restore()
  for(let i=0;i<45;i++)for(let j=0;j<90;j++){
    const x=j*11+(i%2?5:0),y=i*11
    const a=1-Math.abs(x*.46+y-530)/300
    if(a>0)dot(x,y,a*3.2,'#17073259')
  }
  c.save();c.globalCompositeOperation='lighter'
  light(693,220,271,'#ff154ca6')
  light(310,153,290,'#0c8cfe96')
  c.shadowBlur=22;c.shadowColor='#fb109d'
  const bolt1='M-10 185 L104 132 L71 168 L224 81 L185 126 L401 -11 L208 160 L234 125 L45 215 L72 171Z'
  const bolt2='M668 405 L790 270 L779 293 L934 132 L899 195 L980 116 L969 144 L852 267 L894 194 L751 350 L757 328Z'
  path(bolt1,'#ff86ca','#ff71a7',3);path(bolt2,'#ffa0d6','#ff59a1',3)
  for(let j=0;j<140;j++){
    const x=rnd()*960,y=rnd()*494,size=rnd()**2*5+1
    c.save();c.translate(x,y);c.rotate(-rnd())
    c.globalAlpha=.2+rnd()*.8
    fill(['#ffd54a','#f95bcc','#92edff'][j%3])
    c.fillRect(0,0,size*1.6,size*.76)
    c.restore()
  }
  c.restore()
  ;[[32,268,22],[126,47,37],[300,116,24],[699,28,21],[845,196,26],[897,54,23],[75,387,34]].forEach(a=>flare(...a))
  // Draw the same star-stamped metal tokens as the game, at poster resolution.
  const coins=[0,1,2].map(n=>metalCoin(n))
  function coin(x,y,w,h,angle,kind=0){
    c.save();c.translate(x,y);c.rotate(angle)
    c.shadowBlur=24;c.shadowColor='#ff8400b0'
    c.drawImage(coins[kind],-w*.5,-h*.5,w,h)
    c.restore()
  }
  coin(12,9,180,139,-.78,1)
  coin(228,61,125,83,.92)
  coin(886,98,195,153,-.89)
  coin(984,216,110,118,.57,1)
  coin(47,344,84,59,-.34,2)
  flare(195,28,23);flare(840,46,34)
  c.save();c.translate(515,2)
  // Suit and tie.
  const suit=lin(-220,285,45,489,'#6350d7','#312767','#120d30','#201948')
  path('M-417 535 Q-370 407 -307 379 L-115 301 L103 275 L285 344 Q352 365 423 526Z',suit,ink,12)
  path('M-412 534 Q-370 413 -306 379 L-115 301 L-110 326 L-306 403 Q-363 438 -412 534Z',cyan)
  path('M100 275 L285 344 Q352 365 423 526 L310 391 L114 317Z',pink)
  path('M-362 490 L-290 421 L-196 390 L-275 426 L-260 512Z','#181038')
  path('M263 512 L247 383 L323 401 L339 440 L293 410 L334 520Z','#49225f')
  path('M-130 315 L123 300 L68 526 L-64 541Z',lin(0,380,0,510,'#736399','#ffffe9'),ink,9)
  path('M-227 369 L-121 297 L-35 508 L-228 439 L-177 412Z',lin(-211,356,-64,451,'#6052a1','#393173','#110e2a'),ink,9)
  path('M-222 369 L-124 305 L-117 320 L-195 366 L-149 406Z','#b6c8ff')
  path('M246 378 L122 297 L33 514 L241 430 L195 404Z',lin(155,319,87,492,'#7c4c9f','#342355','#170b31'),ink,9)
  path('M129 313 L223 374 L179 402 L238 378 L131 305Z','#ed8ad9')
  path('M-9 425 L19 425 L51 532 L-35 531Z','#fd174f',ink,9)
  path('M-39 393 L5 377 L51 392 L15 444 L-12 441Z','#bd123e',ink,8)
  path('M-33 389 L36 397 L13 413 L-5 426Z','#ff3664')
  path('M-119 320 L3 386 L-62 451 L-124 338Z M114 304 L3 386 L60 447 L124 329Z','#fffbea',ink,8)
  path('M-112 341 L-8 383 L-62 416Z M114 318 L13 384 L65 413Z','#b5a2da')
  path('M142 429 L166 387 L179 403 L206 384 L216 401 L180 426Z','#fa225c',ink,5)
  // Portrait. Warm key light from the left token, magenta bounce from the right.
  c.save();c.rotate(-.092)
  const skin=lin(-131,150,132,311,'#ffe891','#ffbc65','#de6248','#9a2557')
  function ear(side){
    c.save();c.scale(side,1)
    path('M124 202 C169 163 191 210 157 260 Q138 290 117 264Z',skin,ink,10)
    path('M145 218 Q167 198 158 235 Q155 246 135 258 L149 233Z','#952a46')
    c.restore()
  }
  ear(-1);ear(1)
  path('M-149 145 Q-153 198 -137 237 Q-138 279 -122 303 C-100 354 -40 394 16 389 Q94 385 131 315 Q153 263 144 217 L132 135Z',skin,ink,11)
  path('M-119 233 Q-139 301 -73 342 Q-45 371 9 382 Q-74 378 -117 314 Q-136 286 -131 237Z','#fff5a2')
  path('M137 212 Q142 231 127 262 Q81 279 99 278 Q109 276 120 284 Q89 338 67 341 Q-2 374 -76 342 Q13 430 111 342 Q160 289 137 212Z','#a22a46')
  path('M111 325 Q89 361 44 375 Q104 357 123 319 L142 267Z','#ff7397')
  path('M-145 152 L141 149 L140 223 L130 247 L116 218 L106 233 L97 184 L-99 198 L-118 227 L-123 214 L-132 255 L-147 214Z','#261237')
  path('M-143 184 L-139 213 L-128 235 L-126 204 L-114 214 L-112 187Z','#b5c3ec')
  path('M132 175 L131 219 L120 210 L107 184Z','#8973b0')
  path('M-105 201 L96 177 L83 257 L48 286 L-61 288 L-104 245Z','#be4443')
  path('M-113 252 Q-78 233 -48 259 L-99 282 L-84 270 L-119 278Z','#ffc56a')
  path('M55 244 L118 240 L124 257 L109 253 L69 276Z','#ff9753')
  // Cigar and smile.
  path('M-59 304 C-11 317 67 288 89 280 Q76 333 31 339 Q-16 347 -59 304Z','#561338',ink,6)
  path('M-48 303 Q28 312 79 286 Q49 328 0 323 Q-21 322 -48 303Z','#fff4ba')
  path('M-6 347 Q25 343 33 338 Q23 357 -6 347Z','#8a223c')
  path('M64 300 L220 263 L229 294 L71 319 Q59 316 64 300Z',lin(171,272,179,308,'#ffd164','#de7523','#87311d','#482334'),ink,7)
  path('M124 284 L134 283 L141 310 L132 310Z M138 280 L154 276 L162 304 L145 308Z','#ffe14a',ink,3)
  path('M152 280 L163 276 L170 303 L161 305Z','#f02a46',ink,3)
  path('M206 266 L220 262 Q237 258 238 285 L230 294 L213 297Z','#ff7530',ink,4)
  path('M216 269 L228 264 L235 283 L220 291Z','#fff597')
  c.save();c.globalCompositeOperation='lighter'
  light(228,278,41,'#ff6e1d');c.restore()
  path('M233 262 C321 206 205 201 276 147 C222 203 374 211 233 262Z M278 171 Q334 194 316 215 Q355 193 278 171Z','#fbc6ffbd')
  // Moustache.
  path('M7 268 Q-32 245 -63 274 Q-102 312 -109 278 Q-111 321 -53 314 C-24 312 0 294 7 284 Q37 299 71 295 Q103 292 116 257 Q88 286 56 258 Q28 251 7 268Z','#171027',ink,5)
  path('M-90 302 Q-68 308 -50 289 Q-27 268 1 270 Q-35 261 -54 284 Q-69 299 -90 302Z M15 270 Q42 264 51 272 Q70 284 92 278 Q72 288 48 277Z','#5a4468')
  path('M-27 246 Q-45 269 -11 275 Q-1 286 15 275 Q47 275 25 245 L11 214 L-9 219Z','#f79453',ink,5)
  path('M-11 222 L-24 263 L-10 266 L2 262 L-2 250 L7 229Z','#ffe48d')
  path('M22 254 Q36 266 10 269 L-3 276 L15 274 Q39 274 22 254Z','#cf4443')
  path('M-18 263 L-9 266 M19 264 L16 267',null,ink,3)
  // Shaded cyan lenses.
  path('M-144 187 L-122 210 M0 220 Q-1 206 20 215 M115 201 L153 177',null,ink,14)
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    const shape='M12 209 Q58 189 132 190 L125 221 Q112 257 48 246 Q18 241 12 209Z'
    path(shape,lin(0,182,0,254,'#007598','#0e244d','#0d0a22','#28104d'),ink,12)
    c.save();c.clip(new Path2D(shape))
    c.scale(s,1)
    path('M-130 257 L-75 177 H-37 L-93 256Z M-84 254 L-26 174 H-13 L-71 254Z M40 246 L70 186 L93 184 L52 246Z M58 246 L99 183 L109 183 L65 247Z',lin(0,190,0,244,'#b3ffff','#23d8ff','#18538700'))
    path('M-119 223 Q-95 234 -75 234 L-94 232 L-115 228Z M48 242 L102 232 L78 239Z',cyan)
    c.restore()
    path('M20 212 Q78 192 127 194',null,cyan,3)
    path('M30 225 Q52 252 96 242',null,'#514573',2.5)
    c.restore()
  }

  // Fedora.
  path('M-240 165 Q-185 116 -141 124 Q-14 145 122 95 Q214 88 251 114 L226 161 Q164 198 139 190 Q65 191 -6 201 Q-93 184 -202 188Z','#180f2d',ink,10)
  path('M-181 164 L-153 53 Q-147 20 -95 17 C-41 13 23 43 70 15 Q135 -4 146 45 L174 140 Q98 179 -181 164Z',lin(-155,75,126,60,'#7679c2','#414780','#29234c','#120e23','#36204f'),ink,10)
  path('M-160 116 L-144 48 Q-139 23 -73 23 Q-1 38 38 31 Q-25 51 -76 42 Q-116 32 -160 116Z','#918ff1')
  path('M-155 71 L-145 39 Q-133 24 -92 23 L-108 28 Q-134 33 -155 71Z',cyan)
  path('M-132 107 Q-117 51 -96 54 L-28 68 L-97 69Z','#241e48')
  path('M43 32 Q114 -4 133 36 L159 103 L129 74 L113 48 Q88 26 43 32Z','#a13f93')
  path('M96 16 Q120 11 133 36 L144 69 L123 36Z',pink)
  path('M-173 108 Q-26 135 157 91 L167 137 L-177 166Z',lin(-170,111,164,92,'#ffb44d','#ff375a','#ef154a','#930b47','#650934','#f53274'),ink,7)
  path('M-164 113 Q-86 130 39 115 Q-37 137 -165 122Z','#ff9e7d')
  path('M-242 134 C-151 193 -11 138 172 114 Q241 104 259 123 Q229 167 129 168 C28 161 -123 206 -211 181 Q-244 169 -242 134Z',lin(-237,150,243,125,'#645cbe','#627ccb','#363362','#191736','#17102d','#492359'),ink,9)
  path('M-239 143 Q-168 179 -34 147 C-145 180 43 140 115 148 Q2 150 -83 166 Q-222 196 -239 143Z','#9589df')
  path('M-219 152 Q-136 171 -55 154 Q-152 177 -219 152Z','#8cecff')
  path('M178 118 Q233 110 252 124 L237 122 Q218 116 178 118Z',pink)
  flare(-107,205,27,'#1cfbff',.23)
  flare(226,278,15,'#ff5d21',-.22)
  c.restore();c.restore()

  // Coins in the foreground.
  coin(185,245,268,292,-.65,1)
  coin(863,379,307,281,.65)
  coin(341,385,119,89,.71)
  coin(680,451,112,139,-.78,1)
  coin(205,500,219,179,.69,2)
  flare(116,164,38,'#ffb43f',.27)
  flare(862,272,39,'#ffdd63',-.24)
  flare(265,286,23,'#fff789')
  flare(757,369,20)
  ;[[337,292],[663,72],[56,414],[52,227],[828,251],[74,94],[815,49],[906,190],[323,83],[344,254],[92,146],[699,354]].forEach(([x,y])=>flare(x,y,rnd()*12+6))
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    await page.setContent('<canvas id="cover" width="1920" height="988"></canvas>')
    const sprites=fs.readFileSync(path.join(game,'sprites.js'),'utf8')
    // Render token paths at higher resolution than needed during play.
    await page.addScriptTag({content:sprites.replace("c.width=w;c.height=h;g=c.getContext('2d');","c.width=w*5;c.height=h*5;g=c.getContext('2d');g.scale(5,5);")})
    await page.evaluate(render)
    const image=await page.evaluate(()=>{
      const cn=document.createElement('canvas');cn.width=960;cn.height=494
      const ctx=cn.getContext('2d');ctx.drawImage(document.getElementById('cover'),0,0,960,494)
      return cn.toDataURL('image/webp',.94)
    })
    fs.writeFileSync(path.join(pub,'jetoniArt.webp'),Buffer.from(image.split(',')[1],'base64'))
  }finally{await browser.close()}
})()

