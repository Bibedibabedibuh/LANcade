// Joint-local coordinates: +X along the sights, +Y up, +Z to the right.
// Geometry is shared by carried weapons, pickups, and the equipment viewer.
import {models,utility,weaponScale} from './armament.js'
const dark=0x202733,steel=0x586776,edge=0xa7b2b7,black=0x10141b,brass=0xc18a42
// Grip and magazine share one transform throughout the change.
export function magazineFrame(fork,gun,k,load){
  const frame=fork(gun,0,0,0,0,0,0,weaponScale(k))
  if(k===19)return fork(frame,.58-load*.096,-.06-load*.265,-.178-load*.16,.31*load,.09*load)
  if(k===12)return fork(frame,.68-.18*load,.097+load*.19,-.17*load,-.23*load)
  const pistol=k===0||k===1||k===11
  return fork(frame,(pistol?.39:k===15||k===16?.253:.57)-load*.12,-.114-load*.27,-load*.077,load*.34,pistol?-.24:.12,load*.24)
}
export function weaponMesh(draw,frame,k,magazine=null,kick=0,flash=0,action={pull:0,lock:0}){
  const {box,rod,ball,fork,fire}=draw
  if(k===20){
    rod(frame,.28,0,0,.62,0,0,.095,0x806344)
    for(let i=0;i<5;i++)box(frame,.33+i*.055,0,0,.022,.112,.112,dark)
    box(frame,.61,0,0,.042,.145,.235,black)
    const blade=fork(frame,.834,0,0,0,0,Math.PI/2)
    draw.blade(blade,0,0,0,.463,.167,.04,edge)
    for(let i=0;i<5;i++)box(frame,.666+i*.033,.022,-.067,.014,.028,.026,black)
    box(frame,.738,.024,0,.164,.013,.055,steel)
    box(frame,.83,.03,.032,.29,.02,.055,0xe6f7ff)
    box(frame,.73,.027,-.03,.168,.009,.021,steel)
    return
  }
  if(utility[k]){
    const cen=fork(frame,.55,0,0,0,.3,0)
    if(k===26){
      rod(cen,0,-.045,0,0,.045,0,.43,utility[k])
      rod(cen,0,.04,0,0,.08,0,.29,steel)
      ball(cen,0,.09,0,.06,.04,.06,0xff5726)
    }else{
      rod(cen,0,-.1,0,0,.1,0,.22,utility[k])
      ball(cen,0,.005,0,.24,.31,.24,utility[k])
      rod(cen,0,.115,0,0,.185,0,.116,black)
      rod(cen,0,-.014,0,0,.026,0,.242,k===21?0xffbe38:dark)
      box(cen,-.054,.182,0,.22,.034,.057,edge)
      rod(cen,-.14,.18,0,-.14,.013,0,.033,edge)
      for(const s of [-1,1])rod(cen,0,s*.081-.012,0,0,s*.081+.008,0,.229,dark)
      if(k===8)for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        rod(cen,.112*Math.sin(a),-.076,.112*Math.cos(a),.112*Math.sin(a),.079,.112*Math.cos(a),.016,black)
      }
    }
    return
  }
  const spec=models[k]
  if(!spec)return
  const mag=magazine??magazineFrame(fork,frame,k,0)
  frame=fork(frame,0,0,0,0,0,0,weaponScale(k))
  const [length,girth,tint,bore,type]=spec
  const end=length/100,w=girth/100,pistol=k===0||k===1||k===11
  const pump=type==='pump',optic=type==='optic',smg=k===2||k===12||k===13
  const front=pistol?.695:optic?end-.43:pump?end-.28:end-.23
  const grip=fork(frame,.407,-.087,0,0,-.24,0)
  box(grip,0,-.053,0,.114,.248,.099,black)
  rod(frame,.47,-.15,0,.557,-.1,0,.028,steel)
  rod(frame,.557,-.1,0,.557,-.025,0,.024,steel)
  if(!pistol){
    // butt plate, stock, buffer tube, upper and lower receiver
    const rear=smg?.13:.014
    rod(frame,rear,0,0,.39,0,0,.092,steel)
    const stock=k===14?tint:k===17?0x687a42:k===4?black:dark
    if(k===2||k===13){
      for(const s of [-1,1])rod(frame,rear,-.068,s*.047,.36,.018,s*.047,.029,dark)
    }else{
      draw.stock(frame,rear+.159,-.035,0,.33,.222,w*.92,stock)
      if(k===14||k===3)box(frame,.13,.048,0,.157,.041,w*.76,k===3?0x825232:0x9b4726)
    }
    if(k===4){
      const brace=fork(frame,.115,-.082,0,0,.37)
      box(brace,0,0,0,.206,.067,.137,black)
      box(frame,.259,.047,0,.067,.074,.125,steel)
    }
    box(frame,rear,-.023,0,.054,.21,w,black)
    draw.receiver(frame,.51,0,0,.433,.202,w,dark)
    box(frame,.487,.094,0,.33,.041,w*.76,steel)
    const bolt=(k===5||k===17)?action.pull*.117:k===3?action.pull*.103:kick*.061
    box(frame,.589,.033,w*.5,.186,.073,.023,black)
    box(frame,.617-bolt,.033,w*.5,.124,.05,.028,edge)
    if(k===5||k===17){
      const handle=fork(frame,.451-bolt,.022,.062,0,0,-.98*action.lock)
      rod(handle,0,0,0,-.067,-.056,.137,.031,steel)
      ball(handle,-.067,-.056,.137,.074,.077,.081,black)
    }else box(frame,.451-bolt,.043,w*.57,.051,.041,.067,steel)
    if(!pump&&k!==12){
      for(const side of [-1,1])box(frame,.543,.061,w*.53*side,.051,.017,.025,0xd3c58f)
    }
    if(!pump)draw.receiver(frame,(front+.66)/2,0,0,Math.max(front-.66,.09),.152,w*.94,tint)
    if(k===2){
      // Slim sliding stock, curved stick magazine and front sight ears.
      for(const s of [-1,1]){
        rod(frame,.1,.049,.071*s,.409,.049,.071*s,.034,black)
        box(frame,.847,.069,.043*s,.044,.133,.029,black)
      }
      box(frame,.744,-.035,0,.24,.135,.18,black)
    }else if(k===12){
      // Wide polymer housing below the translucent top magazine.
      box(frame,.48,-.067,0,.566,.131,.219,0x776b50)
      box(frame,.71,-.152,0,.111,.184,.128,black)
    }else if(k===15||k===16){
      box(frame,.229,-.041,0,.431,.237,.194,tint)
      box(frame,.224,.081,0,.344,.024,.114,black)
    }else if(k===13){
      rod(frame,.165,-.081,0,.412,-.061,0,.052,steel)
      box(frame,.514,.122,0,.078,.047,.112,black)
    }
    if(type==='wood'){
      draw.receiver(frame,.844,-.025,0,.376,.147,.175,0x985026)
      box(frame,.864,.062,0,.27,.059,.151,0xd78e50)
      for(const x of [.712,1.016])box(frame,x,.012,0,.024,.193,.18,black)
      rod(frame,.987,.066,0,1.107,.018,0,.041,steel)
      rod(frame,.679,.092,0,.976,.092,0,.045,dark)
      for(const x of [.753,.803,.853,.903])box(frame,x,.063,0,.022,.03,.164,0x61341e)
      for(const x of [.367,.639])box(frame,x,.108,0,.036,.048,.128,black)
      box(frame,1.108,.06,0,.036,.175,.057,dark)
    }
    if(!pump&&type!=='wood')for(let j=.696;j<front-.015;j+=.058)box(frame,j,.073,0,.021,.024,w*.89,k===4?0x505c67:black)
    if(pump){
      rod(frame,.63,-.079,0,end-.087,-.079,0,.066,steel)
      const pumpX=.855-(k===3?action.pull*.149:0)
      draw.receiver(frame,pumpX,-.039,0,.341,.174,.207,k===3?0xb47234:tint)
      for(let j=-2;j<=2;j++)box(frame,pumpX+.053*j,-.036,0,.017,.19,.218,k===3?0x60351f:dark)
      rod(frame,.65,.059,0,end-.088,.059,0,.094,steel)
      box(frame,end-.09,.102,0,.047,.034,.045,0xfa7d35)
    }
  }else{
    box(frame,.533,-.024,0,.366,.099,w-.01,dark)
    const slide=k===0?.73:end
    const back=kick*.079
    draw.receiver(frame,(.325+slide)/2-back,.045,0,slide-.325,.128,w,tint)
    rod(frame,.542,.047,0,slide+.008,.047,0,.077,black)
    rod(frame,slide+.008,.047,0,slide+.015,.047,0,.045,0x06080a)
    box(frame,.524-back,.102,0,.093,.017,w*.61,black)
    box(frame,.532-back,.112,0,.066,.013,w*.41,steel)
    for(let i=0;i<4;i++)box(frame,.379+.028*i-back,.105,0,.013,.012,w*.97,dark)
    box(frame,.347-back,.112,0,.048,.042,w*.89,black)
    box(frame,.527,-.082,0,.097,.027,w*.98,steel)
    if(k===1)box(frame,.687,.112,0,.401,.032,.076,edge)
    box(frame,slide-.035-back,.115,0,.027,.039,.037,black)
  }
  if(!pistol||type==='can'){
    rod(frame,front,0,0,end,0,0,bore/100,steel)
    rod(frame,end-(type==='can'?.24:.076),0,0,end+.009,0,0,type==='can'?.123:bore/100+.024,black)
    rod(frame,end,0,0,end+.02,0,0,bore/100*.73,0x080a0b)
    if(!pistol)box(frame,front,.075,0,.032,.099,.053,dark)
    if(k===2||k===4){
      // Low-profile side light and mount, leaving the barrel tip unchanged.
      box(frame,.789,-.014,-.094,.093,.092,.081,black)
      rod(frame,.701,.018,-.133,.882,.018,-.133,.066,steel)
      rod(frame,.855,.018,-.133,.913,.018,-.133,.081,black)
      rod(frame,.913,.018,-.133,.923,.018,-.133,.053,0xc0cbbb)
    }
    if(k===4){
      rod(frame,front-.05,0,0,front+.037,0,0,.15,black)
      rod(frame,end-.164,0,0,end-.022,0,0,.121,black)
      box(frame,.549,.205,0,.222,.036,.089,0x697780)
      // Rear aperture and stepped barrel collar.
      for(const s of [-1,1])box(frame,.381,.224,.046*s,.069,.059,.025,black)
      rod(frame,1.121,0,0,1.176,0,0,.119,steel)
      rod(frame,.937,.07,0,1.044,.19,0,.031,black)
      rod(frame,1.109,.054,0,1.044,.19,0,.031,black)
      for(const s of [-1,1])box(frame,.844,.015,.076*s,.281,.039,.037,steel)
    }
  }
  if(optic){
    for(const x of [.43,.635])box(frame,x,.132,0,.049,.118,.074,black)
    rod(frame,.294,.206,0,.77,.206,0,.107,steel)
    for(const x of [.302,.412,.625,.726])rod(frame,x,.206,0,x+.056,.206,0,.154,black)
    const lens=k===17?.257:k===16?.151:.193
    rod(frame,.755,.206,0,.919,.206,0,lens,black)
    rod(frame,.889,.206,0,.912,.206,0,lens+.014,steel)
    rod(frame,.919,.206,0,.932,.206,0,lens*.81,0x194350)
    rod(frame,.932,.206,0,.936,.206,0,lens*.61,0x377383)
    ball(frame,.939,.206+lens*.116,-lens*.091,.009,lens*.154,lens*.213,0xb4e4ee)
    for(const x of [.398,.626])box(frame,x,.126,0,.059,.043,.202,black)
    rod(frame,.53,.204,.044,.53,.204,.129,.076,black)
    rod(frame,.53,.204,.129,.53,.204,.141,.064,edge)
    if(k===17){
      box(frame,.178,.065,0,.239,.088,.153,0x536333)
      // Thumbhole stock, cheek pad and bolt-action receiver.
      rod(frame,.203,-.134,.034,.379,-.215,.034,.048,tint)
      box(frame,.196,.118,0,.216,.038,.127,black)
      rod(frame,.313,.057,0,.725,.057,0,.12,0x35402f)
      box(frame,.788,-.046,0,.544,.091,.207,tint)
      rod(frame,.911,0,0,1.19,0,0,.129,tint)
      rod(frame,end-.101,0,0,end+.009,0,0,.157,black)
      for(const s of [-1,1])rod(frame,.897,-.089,s*.082,1.229,-.081,s*.127,.033,steel)
    }
    rod(frame,.52,.233,0,.52,.302,0,.087,black)
    rod(frame,.52,.302,0,.52,.311,0,.073,steel)
    for(const j of [0,1,2])rod(frame,.318+j*.023,.206,0,.33+j*.023,.206,0,.161,steel)
  }else if(type==='handle'||type==='rail'){
    for(const x of [.37,.65])box(frame,x,.127,0,.054,.14,.08,black)
    box(frame,.51,.189,0,.361,.057,.086,steel)
    if(k===12){
      box(mag,0,0,0,.49,.103,.17,0x59462b)
      for(let j=0;j<7;j++)box(mag,-.161+j*.052,.049,0,.028,.018,.142,brass)
    }
  }else if(type==='ring'){
    box(frame,.528,.133,0,.152,.096,.134,black)
    box(frame,.607,.15,0,.021,.06,.092,0x9bc2cf)
  }
  if(type==='belt'){
    box(mag,0,0,0,.32,.282,.192,0x626e43)
    box(mag,0,.124,0,.343,.054,.209,0x333829)
    for(const s of [-1,1])box(mag,s*.1,-.027,-.096,.034,.218,.019,0x343e2c)
    for(let j=0;j<6;j++)rod(mag,-.107+.031*j,.105,-.042,-.107+.031*j,.177,.086,.029,brass)
    for(const s of [-1,1])rod(frame,.9,-.08,s*.087,1.22,-.087,s*.11,.028,edge)
  }
  if(type==='flame')rod(frame,.38,0,-.139,1.03,0,-.139,.137,tint)
  if(type==='tube')rod(frame,.65,0,0,end-.029,0,0,.221,tint)
  if(!pump&&k!==12&&k!==19){
    if(k===14){
      // Three contiguous segments make the magazine curve forward.
      for(let j=0;j<3;j++){
        const segment=fork(mag,.018*j*j,-.061-j*.118,0,0,j*.26)
        box(segment,0,0,0,.147,.153,.108,j===2?black:dark)
        box(segment,0,0,.056,.059,.13,.01,steel)
      }
    }else if(k===2){
      for(let j=0;j<3;j++){
        const segment=fork(mag,.009*j*j,-.05-j*.111,0,0,j*.15)
        box(segment,0,0,0,.087,.134,.076,steel)
      }
    }else{
      box(mag,0,-.088,0,pistol?.095:.14,pistol?.185:.254,pistol?.076:.094,steel)
      if(!pistol)box(mag,.013,-.254,0,.141,.113,.1,black)
    }
  }
  if(flash>0&&!globalThis.LANcadeMotion?.matches){
    const flame=fork(frame,end,0,0,0,0,.58+flash)
    fire(flame,.111,0,0,(pistol?.215:.427)*flash,.096,.096,0xffc745)
    fire(frame,end+.02,0,0,.17,.19*flash,.19*flash,0xfffbca)
    for(const s of [-1,1])fire(flame,.078,0,s*.114*flash,.083,.05,.143*flash,0xff8726)
  }
}
