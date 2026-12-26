// Private Jump Prix sprite compiler. One grid unit is one SNES pixel.
// The source skins are double-resolution pixel art. Retain the face clusters
// at their original pitch and draw the two body sizes around a common sole.
// Colour slots: outline, white, shadow, outfit, trim, accent and skin.
const slots='KWG123456789abc'
const styles={
  Peach:{
    colors:'180f21 fffbff a5c5e7 94104a e73173 ff84b5 94340c f78810 ffde31 104aa5 219cff 63efff c65a31 ffad73 ffdead',
    head:[0,10],front:[1,10],shoe:'456',hand:'GWW',
    back:['......KKKKK.....','.....K6W8W6K....','.....K56665K....','...KK5655565KK..','..K5566W666655K.','.K455566666554K.','.K454555555454K.','K54545555545455K','K54544555445445K','.K454455544554K.','..K44K444K44KK..'],
    body:['..K2222K..','.K323932K.','K32389832K','K23229232K','.K122221K.','..K1221K..','.K312213K.','.K321123K.','K33222233K'],
    small:['.K292K.','K32223K','.K112K.','K32223K'],
    hem:['..K32122123K..','.K3322222233K.','K332122322123K','K221223322212K','.KK12222221KK.','...KKKKKKKK...']
  },
  Yoshi:{
    colors:'182110 fffbff bdd6d6 297310 73b500 a5de10 9c2908 de4218 ff8439 735221 d69418 ffda5a 426b19 84c621 adde29',
    head:[2,11],shoe:'456',hand:'123',
    front:['....KK.KK....','...KWWKWWK...','...KWKKKWK...','..K2WKKKW2K..','.K233333332K.','K233K333K332K','K23333333332K','KW222222222WK','.KWW44444WWK.','..KKWWWWWKK..'],
    back:['.....KKK.....','...KK656KK...','..K2356532K..','..K2256522K..','..K2225222K..','..K2256522K..','...K22522K...','...K12521K...','....KKKKK....'],
    body:['..K2WWK..','..K2GWWK.','.K32GWWK.','.K32GWWWK','K332GWWWK','K3222GWWK','K3222GWWK','K2222GGWK','.K1222GK.','..K112K..'],
    small:['..K2WWK.','.K22GWWK','K3222GWK','.K122GK.','..KKKK..']
  },
  Toad:{
    colors:'181021 fffbff 94b5de 183194 315ad6 639cff 940018 e71831 ff5252 9c6300 ffa518 ffde39 c65a31 f79c63 ffce8c',
    head:[0,11],shoe:'456',hand:'abc',
    front:['....KKKKKK....','..KKWW55WWKK..','.KWWW5555WWWK.','.KWW556655WWK.','K5WWW5555WWW5K','K55GWW55WWG55K','.K55GGGGGG55K.','..KKKKKKKKKK..','...KbKccKcbK..','...KabcccbaK..','....KKKKKK....'],
    back:['....KKKKKK....','..KKGGWWGGKK..','.K5WWWWWWWW5K.','K555WW55WW555K','K555W5555W555K','K55GW5555WG55K','.K5GGG55GGG5K.','..KKKKKKKKKK..','...KbbbbbbK...','....KaaaaK....','.....KKKK.....'],
    body:['.K29KK92K.','K329cc923K','K229cc922K','K129bb921K','K129aa921K','.K99bb99K.','.KWWWWWWK.','KGWWWWWWGK','KGGWWWWGGK','.KKGGGGKK.'],
    small:['K29b92K','K19a91K','KWWWWWK','.KGGGK.']
  },
  Wario:{
    colors:'211829 fffbff 7bbdde 421073 8410ce d629ef b56300 ffa500 ffde10 8c0031 ff0873 ffef84 a53929 e76b31 ffb573',
    head:[0,11],front:[0,10],shoe:'123',hand:'GWW',
    back:['...KKKKKKKK...','..K455666654K.','.K45556666554K','.K45555555554K','KccK444444KccK','KbKaaaaaaaaKbK','.KaaKKKKKKaaK.','..KaaccbbaaK..','...KbbbbbbK...','....KKKKKK....'],
    body:['.K65556554K.','K66G6554655K','K65G6555654K','K4525555254K','K4522552254K','K4129229221K','K1122223221K','K1222233321K','.K12222221K.','..KK1111KK..'],
    small:['K65256254K','K52922925K','K12233221K','.KK1111KK.']
  },
  'Donkey Kong':{
    colors:'211810 fffbff e7bd84 733108 ad5208 de8431 941008 d62118 ff5a29 b56b10 efad18 ffde31 b56331 ef9c5a ffd694',
    head:[0,12],front:[0,12],shoe:'abc',hand:'abc',
    back:['......KKKK....','.....K333K....','....K2332K....','..KK223332KK..','.K2233333322K.','KcK22233222KcK','KbK12222221KbK','.KK11222211KK.','..K11111111K..','...K122221K...','....KKKKKK....'],
    body:['.K22225554K.','K32221145aK.','K3221bb55cbK','K222ab55cccK','K221ab55cccK','K221ab59ccbK','K211aa55cbbK','K2211a44bbK.','.K2111aaaK..','..KK1111K...'],
    small:['K322455bK','K22ab55cK','K21ab59bK','.K11a44K.']
  },
  Koopa:{
    colors:'211810 fffbff bdbdce ad6b08 f7ad10 ffde31 397310 73b518 a5de18 940842 ce104a ef3163 946342 d69c6b ffe7b5',
    head:[0,10],front:[0,10],shoe:'456',hand:'123',
    back:['....KKKK....','...K2332K...','..K233332K..','..K233332K..','..K223322K..','..K222222K..','...K1221K...','....K11K....','....KKKK....'],
    body:['..K22K..','.K2acbK.','K22abccK','K2GaaaaK','K2GabccK','K2GaaaaK','K2GabccK','K2GaabbK','.K2aaaK.','..KKKK..'],
    small:['.K2abcK','K2GaaaK','K2abccK','.KaaaK.']
  },
}
// Daisy uses a short auburn hairstyle, orange border and flower brooch.
styles.Daisy={...styles.Peach,
  colors:'211021 fffbff a5c5e7 ce4200 ff9400 ffde29 6b2108 b54200 f78418 005263 10b5ad 84ffde b55221 ff9c63 ffdead',
  head:[0,11],front:[0,11],
  back:['.....K3K3K3K....','.....K3W8W3K....','...KK555555KK...','..K5566666655K..','.K556655555655K.','.K555555555555K.','..K4555445554K..','.K445545545544K.','K55444544544455K','.KK44K4444K44KK.','...KK.KKKK.KK...'],
  hem:['..K32222223K..','.K3322222233K.','K333323323333K','K222232232222K','.K1111111111K.','..KKKKKKKKKK..']
}

// Eliminate the runtime zoom of the six War frames. Compose side, front and
// back views separately. Only the head and its outline come from the skin.
function paletteOf(style){
  return style.colors.split(' ').map(value=>{
    const rgb=value.match(/../g).map(v=>Math.round(parseInt(v,16)*31/255))
    return {rgb,color:'#'+rgb.map(v=>Math.round(v*255/31).toString(16).padStart(2,'0')).join('')}
  })
}
function face(img,style,palette,front){
  const [first,end]=front?style.front:style.head
  const lines=[]
  for(let y=first;y<end;y++){
    let line=''
    for(let x=0;x<16;x++){
      const i=4*((y*2+1)*192+(front?128:0)+x*2+1)
      if(!img.data[i+3]){line+='.';continue}
      const rgb=[0,1,2].map(n=>Math.round(img.data[i+n]*31/255))
      let best=Infinity,slot
      for(const [j,key] of palette.entries()){
        const delta=key.rgb.reduce((v,c,n)=>v+(c-rgb[n])**2,0)
        if(delta<best){best=delta;slot=slots[j]}
      }
      line+=slot
    }
    lines.push(line)
  }
  return lines
}
const shell=['...KKKK...','..KW66WK..','.KW5665WK.','KW544445WK','KW445554WK','KW545554WK','KW544445WK','.KG5555GK.','..KGGGGK..','...KKKK...']
const shoe=['.KKK..','K233K.','K2233K','K1111K','.KKKK.']
const boot=['.KKKK..','K2333K.','K22333K','K12222K','K11111K','.KKKKK.']
const hand=['.KK.','K33K','K23K','.KK.']
const fist=['.KKK.','K333K','K233K','K122K','.KKK.']
const paw=['.KKKK.','K3333K','K2323K','K1212K','.KKKK.']

// Fire suits preserve face and outline colours. Choose the outfit slots
// per skin so the white trim doesn't also bleach eyes, hair or gloves.
const red='731000 ce1000 ff4210',ivory='846b63 dedeb5 ffffff',gold='b53900 ff7300 ffde29'
const suits={
  Peach:{123:ivory,789:red},Yoshi:{123:red,456:gold},
  Toad:{123:red,456:gold},Wario:{123:red,456:ivory},
  'Donkey Kong':{123:'7b1800 bd3910 ff7331',456:ivory},
  Koopa:{456:red,abc:ivory},
  Daisy:{123:ivory,789:red}
}
function buildActor(atlas,img,name,id,flight,fire,moves,walkers){
  if(name==='Koopa Troopa')name='Koopa'
  const style=styles[name],palette=paletteOf(style)
  const fireColors=style.colors.split(' ')
  for(const [keys,values] of Object.entries(suits[name])){
    for(const [i,c] of values.split(' ').entries())fireColors[slots.indexOf(keys[i])]=c
  }
  const firePalette=paletteOf({colors:fireColors.join(' ')})
  const side=face(img,style,palette,false)
  const front=typeof style.front[0]==='string'?style.front:face(img,style,palette,true)
  const daisy=name==='Daisy',peach=name==='Peach'||daisy,yoshi=name==='Yoshi',dk=name==='Donkey Kong'
  const koopa=name==='Koopa',wario=name==='Wario',toad=name==='Toad'
  // Preserve the distinctive trim of hats, hair, glasses and collars.
  if(peach){
    side[0]='......K6K6K6K...'
    side[1]='.....KK6W8W6KK..'
    front[0]='.....K6K6K6K....'
    front[1]='.....K6W8W6K....'
    front[2]='....K5666665K...'
  }
  if(daisy){
    for(const rows of [side,front]){
      rows[0]='......K3K3K3K...';rows[1]='......K3W8W3K...'
      rows[2]='.....K6555556K..'
    }
  }
  if(yoshi){
    side.splice(0,2,'.......KK.K.....','......KWWKWK....')
    side[7]='...K2GWW222221K.'
    side[8]='....K22WGKKKKK..'
  }
  if(dk){front[0]='......KKKK......';front[1]='.....K233KK.....'}
  if(koopa){front[0]='.....KKKKK......';front[1]='....K3W3W3K.....';front[2]='....K3WKW3K.....'}
  function frame(target,size,column,row){
    const grid=Array.from({length:size},()=>Array(size).fill('.'))
    const put=(x,y,c)=>{
      if(x<0||x>=size||y<0||y>=size)throw Error('Pose overflow '+[name,row,column,x,y])
      grid[y][x]=c
    }
    function stamp(rows,cx,y,ramp='123',mirror=false){
      const left=cx-Math.floor(rows[0].length/2)
      for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
        const c=row[i]
        if(c!=='.')put(left+(mirror?row.length-1-i:i),y+j,'123'.includes(c)?ramp[+c-1]:c)
      }
    }
    // Pixel outlines for articulated upper arms, shins and sleeves.
    function limb(x,y,u,v,ramp,r=1){
      const n=Math.max(Math.abs(x-u),Math.abs(y-v),1)
      for(const edge of [1,0])for(let i=0;i<=n;i++){
        const a=Math.round(x+(u-x)*i/n),b=Math.round(y+(v-y)*i/n),w=r+edge
        for(let dx=-w;dx<=w;dx++)for(let dy=-w;dy<=w;dy++){
          if(Math.abs(dx)+Math.abs(dy)>w+Math.floor(w/2))continue
          put(a+dx,b+dy,edge?'K':dx<0?ramp[0]:dy<0?ramp[2]:ramp[1])
        }
      }
    }
    function save(){
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const key=grid[y][x]
        if(key==='.')continue
        const u=column*size+size-1-x,slot=slots.indexOf(key)
        if(target===atlas&&row%2)fire.pixel(u,id*size+y,firePalette[slot].color)
        if(target===moves&&row%3===1)moves.pixel(u,(row+1)*size+y,firePalette[slot].color)
        if(column<21)target.pixel(u,row*size+y,palette[slot].color)
      }
    }
    return {stamp,limb,save}
  }
  const bulk=dk||wario
  const leg=toad?'GWW':peach?'abc':'123'
  const armColor=peach?'123':toad?'abc':wario?'456':'123'
  function details(stamp,cx,top){
    if(yoshi){
      stamp(['.K4K','K56K','.K4K'],cx-5,top+2)
      stamp(['K44K','K55K','.KK.'],cx-5,top+5)
    }
    if(wario)stamp(['K.K..KK','KKKKKKK','.KKKK..'],cx+2,top+7)
    if(daisy)stamp(['.W.','W8W','.W.'],cx-4,top+7)
    else if(peach)stamp(['K9K','K8K','.K.'],cx-3,top+7)
  }
  // Three saddle poses at each size: seated, arm drawn back, reach.
  // Yoshi is painted in front of the rider at the same pivot as Mario.
  function ride(big,phase,stamp,limb){
    const wind=phase===1,reach=phase===2
    const hip=big?24:26,shoulder=big?16:22,tx=wind?10:reach?24:21
    const ty=wind?shoulder-3:reach?shoulder+1:shoulder+4
    const hx=(wind?13:reach?16:15)-(big?0:1),top=big?4:10
    const body=big?style.body:style.small
    const foot=big?boot:shoe
    const knee=reach?20:wind?17:19
    limb(15,hip,knee,hip,leg,big?2:1)
    limb(knee,hip,knee-1,29,leg)
    stamp(foot,knee,32-foot.length,style.shoe)
    if(peach)stamp(['..K4565K.','.K556554K','K455445K.','K54454K..','.K444K...','..KKK....'],10,shoulder-3)
    if(koopa)stamp(shell,11,shoulder-2)
    if(yoshi)stamp(['K....','K3K..','K33KK','K233K','.KKKK'],10,hip-3)
    limb(15,hip-1,hx,top+side.length-2,armColor,big?2:1)
    stamp(body,15,shoulder-2)
    if(peach)stamp(big?style.hem:['.K322223K.','K32122123K','K12222221K','.KKKKKKKK.'],16,hip-2)
    // Bent outside leg and boot, tucked against the saddle.
    limb(13,hip-1,knee-3,hip+1,leg,big?2:1)
    stamp(foot,knee-3,31-foot.length,style.shoe)
    stamp(side,hx,top)
    details(stamp,hx,top)
    if(dk)stamp(['455','495','454','.4.'],18,shoulder)
    if(peach&&big)stamp(['.6.','689','.6.'],18,shoulder+1)
    const elbow=wind?11:reach?17:15
    limb(13,shoulder+1,elbow,shoulder+(wind?1:reach?2:4),armColor,big&&bulk?2:1)
    limb(elbow,shoulder+(wind?1:reach?2:4),tx,ty,armColor)
    stamp(dk?paw:big?fist:hand,tx,ty-2,style.hand)
  }
  // Body pivots for the six SMW cape phases, from flare to vertical
  // dive. Each pose has a distinct shoulder, hip, boot and hand position.
  const poses=[
    [25,16,22,28,21,34,14,36,16,29],
    [26,20,22,31,18,35,12,32,16,33],
    [27,24,21,33,16,35,10,30,18,34],
    [27,25,21,32,16,30,13,26,17,35],
    [26,24,21,30,16,27,13,21,19,34],
    [24,25,20,29,18,25,18,18,19,33]
  ]
  function fly(f,stamp,limb){
    const [hx,top,sx,sy,hip,hy,foot,fy,tx,ty]=poses[f]
    const diving=f>=4
    const turned=rows=>Array.from({length:rows[0].length},(_,i)=>rows.map(r=>r[i]||'.').reverse().join(''))
    // Boots trail the torso and rise above the head as the cape folds.
    limb(hip,hy,foot,fy,leg,2)
    stamp(diving?turned(boot):boot,foot,fy-3,style.shoe)
    if(koopa)stamp(shell,hip-2,hy-8)
    if(peach)stamp(['.K55554K','K655544K','K55544K.','.KKKKK..'],sx-4,sy-7)
    limb(sx,sy,hip,hy,armColor,2)
    stamp(f<2?style.body:turned(style.body),hip+2,hy-(f<2?6:5))
    if(peach)stamp(f<2?style.hem:turned(style.hem),hip-2,hy-(f<2?2:7))
    const head=diving?turned(side):side
    limb(sx,sy,hx,top+head.length-3,armColor,2)
    stamp(head,hx,top)
    if(!diving)details(stamp,hx,top)
    if(dk)stamp(['455','495','454','.4.'],sx+2,sy)
    limb(sx-2,sy,tx,ty,armColor,bulk?2:1)
    stamp(dk?paw:fist,tx,ty-2,style.hand)
  }
  // Overworld: six dedicated 16px frames. Keep the face at its native
  // pitch, alternate the feet and bob the crown by one pixel.
  for(let n=0;n<6;n++){
    const {stamp,save}=frame(walkers,16,n,id)
    const head=[front,side,style.back][n>>1],step=n&1
    stamp(['.KKKKKK.','K223322K','K122221K','.K1111K.'],8,10)
    stamp(['KKKK','K23K','.KK.'],6,13-step,style.shoe)
    stamp(['KKKK','K23K','.KK.'],10,12+step,style.shoe)
    stamp(head,8,Math.max(0,Math.min(step,13-head.length)))
    save()
  }
  // Extra SMW actions. Draw at integer pivots for each size. The fire
  // row reuses the powered geometry with the actor's second palette.
  for(let big=0;big<2;big++)for(let n=0;n<8;n++){
    const {stamp,limb,save}=frame(moves,32,n,3*id+big)
    const foot=big?boot:shoe,glove=dk?paw:big?fist:hand
    const torso=big?style.body:style.small
    if(n<2){ // crouch / slope slide
      const slide=n===1,x=slide?13:16,h=big?12:15
      stamp(foot,x+3,32-foot.length,style.shoe)
      stamp(foot,slide?23:x-2,31-foot.length,style.shoe)
      stamp(torso,x,21)
      if(peach)stamp(style.hem,x,24)
      if(koopa)stamp(shell,x-3,20)
      stamp(side,x,h);details(stamp,x,h)
      stamp(glove,x+(slide?-4:4),24,style.hand)
    }else if(n<5){ // swim, kick and reach
      const y=big?9:13,bx=big?13:15
      limb(bx,22,6,n===3?17:24,leg,1)
      stamp(foot,6,n===3?15:22,style.shoe)
      limb(bx,22,8,n===2?18:26,leg,1)
      stamp(foot,8,n===2?16:24,style.shoe)
      stamp(torso,bx,17)
      if(koopa)stamp(shell,bx-2,12)
      if(peach)stamp(style.hem,bx-2,19)
      stamp(side,20,y);details(stamp,20,y)
      limb(16,21,n===2?25:10,n===4?15:24,armColor)
      stamp(glove,n===2?25:10,n===4?13:22,style.hand)
    }else{ // climbing, alternating hands, net punch
      const top=big?4:11
      for(const sign of [-1,1]){
        const high=sign===(n===5?1:-1)
        const y=high?top+5:top+12
        limb(16+sign*3,top+11,16+sign*7,y,armColor)
        stamp(glove,16+sign*7,y-2,style.hand)
        stamp(foot,16+sign*4,32-foot.length-(high?0:4),style.shoe,sign<0)
      }
      stamp(torso,16,top+10)
      if(peach)stamp(style.hem,16,22)
      if(koopa)stamp(shell,16,top+9)
      stamp(n===7?front:style.back,16,top)
      if(n===7)stamp(fist,18,top+8,style.hand)
    }
    save()
  }
  for(let big=0;big<2;big++)for(let phase=0;phase<3;phase++){
    const {stamp,limb,save}=frame(atlas,32,18+phase,id*2+big)
    ride(big,phase,stamp,limb)
    save()
  }
  for(let phase=0;phase<6;phase++){
    const {stamp,limb,save}=frame(flight,48,phase,id)
    fly(phase,stamp,limb)
    save()
  }
  for(let big=0;big<2;big++)for(let column=0;column<(big?23:18);column++){
    if(column>=18&&column<21)continue
    const throwing=column>=21,back=column===16,straight=column>=15&&!throwing
    const sprint=column>=4&&column<=6,carry=column>=7&&column<=9
    const up=column===11||column===22,fall=column===12,skid=column===13,kick=column===14
    const look=column===3||column===10,hit=column===15
    const step=sprint?column-4:carry?column-7:column===10?1:column<=2?column:0
    const stride=step===1||step===2||up||fall||kick
    const {stamp,limb,save}=frame(atlas,32,column,id*2+big)
    const tall=big?28:20
    const bob=(step===2||!big&&step===1)?1:0
    const head=back?style.back:straight?front:side
    const top=32-tall+bob+(skid?1:0)-(up||look?1:0)
    const lean=straight?0:skid?-2:sprint||fall?2:0
    const x=16+(skid?-1:0)
    const hip=big?23:25,shoulder=big?16:21
    const body=big?style.body:style.small
    const foot=big?boot:shoe
    const spread=stride?5:3
    function legAt(near){
      const sign=near?1:-1
      const dx=straight?sign*spread:skid?(near?5:0):stride?(step===2?-sign:sign)*spread:sign*2
      const lift=straight?(hit&&near?3:0):kick&&near?6:up?(near?2:4):fall?(near?3:0):stride&&dx<0?(sprint?5:3):0
      const footX=x+dx+(straight||stride?0:1),bottom=31-lift
      const kneeX=x+Math.round(dx*.65)+1
      const kneeY=hip+(lift>0?0:2)
      limb(x+sign*2,hip-1,kneeX,kneeY,leg,big?2:1)
      limb(kneeX,kneeY,footX-1,bottom-3,leg,big&&bulk?2:1)
      stamp(foot,footX,bottom-foot.length+1,style.shoe,straight&&sign<0)
    }
    function arm(near){
      const sign=near?-1:1,forward=step===2?near:!near
      let tx=x+sign*(bulk?4:3)+(near?1:0),ty=hip-1
      if(straight){ty=hit?shoulder-2:hip-2;tx=x+sign*(bulk?6:5)}
      else if(throwing){tx=x+(near?9:-6);ty=shoulder+(near?1:4)}
      else if(carry){tx=x+(near?6:7);ty=big?21:25}
      else if(up||look&&column===10){tx=x+(near?-5:6);ty=near?hip-2:top+2}
      else if(fall||hit){tx=x+sign*6;ty=shoulder+1}
      else if(skid||kick){tx=x+(near?-5:6);ty=shoulder+1}
      else if(sprint){tx=x-(near?6:4);ty=shoulder+(step===1?-1:step===2?3:1)}
      else if(stride){tx=x+(forward?5:-5);ty=shoulder+(forward?1:3)}
      else if(dk){ty=27;tx=x+(near?-4:5)}
      else if(!straight&&near){tx=x+(big?1:0);ty=hip-3}
      if(!big&&ty<top+1)ty=top+1
      const elbowX=Math.round((x+tx+sign*3)/2)+(straight?sign:carry||tx>x?-1:0)
      const elbowY=Math.round((shoulder+ty)/2)+(up||sprint?0:2)
      limb(x+sign*3,shoulder+1,elbowX,elbowY,armColor,big&&bulk?2:1)
      limb(elbowX,elbowY,tx,ty,armColor,1)
      const glove=dk?paw:big?fist:hand
      stamp(glove,tx,ty-2,style.hand)
    }
    legAt(false);legAt(true)
    arm(false)
    if(!straight){
      if(yoshi){
        stamp(['K.....','K3K...','K33KK.','K2333K','.K2GWK','..KKK.'],x-6,hip-3)
        stamp(['.KKKK.','K5665K','K4444K','.KGGK.'],x-4,shoulder-1)
      }
      if(peach)stamp(['.K556K','K4565K','K4554K','K5454K','.K44K.'],x-5-(sprint?2:0),shoulder-2)
      if(koopa)stamp(shell,x-4,shoulder-1)
    }
    // The hem, tie and shell have their own contours at each size.
    const cx=x+lean+(straight?0:dk||yoshi||koopa?1:0)
    limb(x,shoulder+1,cx,top+head.length-2,armColor,big?2:1)
    stamp(body,x+(straight?0:1),shoulder-2+bob)
    if(big)stamp(body.slice(-3),x+(straight?0:1),hip-1+bob)
    if(peach)stamp(big?style.hem:['.K322223K.','K32122123K','K12222221K','.KKKKKKKK.'],x-(sprint?2:0),big?22:25)
    if(back&&koopa)stamp(shell,x,shoulder-1)
    if(back&&yoshi)stamp(['.KKKKK.','K56665K','K45554K','KG444GK','.KKKKK.'],x,shoulder+1)
    if(back&&(dk||peach))stamp(['.KKKKKK.','K222232K','K222322K','K111111K','.KKKKKK.'],x,shoulder)
    stamp(head,cx,top)
    if(!straight){
      details(stamp,cx,top)
      if(peach&&big)stamp(['.6.','689','.6.'],x+2,shoulder+1)
      if(toad&&big)stamp(['4..4','4..4','6..6'],x+1,shoulder+1)
    }
    arm(true)
    if(dk&&!back)stamp(big?['455','45.','455','495','454','.4.']:['45','49','.4'],x+2,shoulder+1)
    if(koopa&&!straight&&big){
      const collar=['GGWW','WWGG']
      stamp(collar,x+2,shoulder-1)
    }
    save()
  }
}
module.exports=buildActor
