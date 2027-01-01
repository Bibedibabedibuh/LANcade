// Authored one-shots. Render each into a reusable stereo sample, so even a
// full teardown of the ship only needs one source during a race.
export const sampleRate=24000
// Each approach peaks at the predicted crossing, with a short pass-by tail.
export const warningTicks=74
export const warningLevels={traffic:.27,convoy:.24,drone:.18,collapse:.26,
  rotor:.23,wave:.23,cargo:.19,girder:.22,laser:.17,hydraulic:.17}
export function signature(g){
  if(g.hazard)return g.hazard
  switch(g.k){
    case 3:case 5:return 'cargo'
    case 4:return 'drone'
    case 8:return 'laser'
    case 10:case 11:case 12:case 13:return 'hydraulic'
    case 14:case 15:case 17:return 'rotor'
  }
}
export const detonations=['cityCrash','forgeCrash','plasmaCrash']
export const crashLevels={strikesteel:.57,strikealloy:.55,strikecarbon:.6,strikeglass:.42,
  strikeconcrete:.61,strikecircuit:.52,strikehydraulic:.57,strikeplasma:.55,
  hexBreak:.38,brush:.36,debrisFly:.31,passing:.25}
export const lengths={freefall:.54,scrape:.32,cityCrash:1.88,forgeCrash:1.64,plasmaCrash:1.76,pickup:1.04,overdrive:1.25,warp:.94,boost:1.03,brake:.81,hit:.72,blast:1.96,
  jump:.52,jumpGap:.59,land:.44,landGap:.64,landHard:.52,low:.41,up:.36,shield:1.06,activate:.63,perfect:1.23}
for(const key of Object.keys(warningLevels))lengths[key]=1.57
for(const key of Object.keys(crashLevels))lengths[key]=key==='passing'?.32:.69
const {sin,PI}=Math,tau=2*PI
export function synthesize(kind){
  const n=Math.ceil(lengths[kind]*sampleRate)
  if(!n)throw Error('Unknown VECTOR FALL sound '+kind)
  const dry=new Float32Array(n)
  let seed=341+n
  // Exponential frequency sweeps with a separately controlled attack,
  // body and decay. Noise runs through a swept state-variable bandpass.
  function layer(wave,delay,life,level,start,end,attack=.004,hold=.04,fall=2){
    let phase=0,lo=0,band=0
    const base=Math.round(delay*sampleRate),size=Math.round(life*sampleRate)
    const stop=Math.min(n-base,size),a=attack*sampleRate,h=(attack+hold)*sampleRate
    const scale=(end/start)**(1/size)
    let step=start*tau/sampleRate
    const noise=wave==='air'||wave==='grit'||wave==='ring'
    const damp=wave==='ring'?.21:wave==='grit'?.62:1.18
    for(let i=0;i<stop;i++,step*=scale){
      const tail=Math.max(0,(i-h)/(size-h))
      const env=i<a?i/a:(1-tail)**fall
      let v
      if(noise){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        const w=seed/2147483648-1
        // Two half steps keep the integrator stable at the bright end.
        const k=step*.5
        lo+=k*band;band+=k*(w-lo-damp*band)
        lo+=k*band;band+=k*(w-lo-damp*band)
        v=band*Math.sqrt(damp/(.02+step))
      }else{
        phase+=step
        v=sin(phase)
        if(wave==='drive')v+=.46*sin(phase*2.013)+.22*sin(phase*3.03)
        if(wave==='steel')v=sin(phase+2.7*sin(phase*1.41))
      }
      dry[i+base]+=v*level*env
    }
  }
  function punch(level,hz=180){
    layer('drive',0,.23,level,hz,52,.003,.009)
    layer('grit',0,.079,level*.72,5100,520,.001,.005)
  }
  if(kind.startsWith('strike')){
    // The impact has a common chassis thud, then the struck material rings out.
    punch(.61,209)
    layer('drive',.011,.48,.52,91,42,.009,.022)
    switch(kind.slice(6)){
      case 'steel':
        layer('steel',.003,.39,.45,393,186)
        layer('ring',.019,.49,.39,1710,539)
        layer('steel',.105,.32,.23,712,373)
        break
      case 'alloy':
        layer('ring',0,.23,.43,4160,978)
        for(const hz of [682,1197,1680])layer('sine',.02,.52,.19,hz,hz*.92)
        break
      case 'carbon':
        for(let i=0;i<7;i++)layer('grit',i*i*.005,.067,.78-i*.075,3460-i*243,391,.001,.006)
        layer('air',.03,.37,.45,817,157)
        break
      case 'glass':
        for(let i=0;i<12;i++)layer('sine',i*i*.002,.24,.31,2080+i*231,1950+i*234,.001,.005)
        break
      case 'concrete':
        layer('air',0,.53,.78,293,61,.005,.052)
        for(let i=0;i<9;i++)layer('grit',i*i*.005,.085,.44,970+i*97,176,.002,.01)
        break
      case 'circuit':
        for(let i=0;i<6;i++)layer('steel',i*.047,.049,.4,1130+i*102,309,.001,.005)
        layer('ring',.039,.26,.43,4610,387)
        break
      case 'hydraulic':
        layer('steel',.015,.25,.36,315,102)
        layer('air',.052,.56,.67,4200,1490,.012,.09)
        layer('ring',.14,.36,.23,1770,153)
        break
      case 'plasma':
        layer('drive',0,.44,.47,657,68,.002,.017)
        layer('ring',.031,.54,.56,191,3710,.025,.02)
        break
    }
  }else if(kind==='hexBreak'){
    layer('sine',0,.22,.62,471,1810)
    layer('ring',.075,.23,.61,3750,865)
    for(let i=0;i<9;i++)layer('sine',.092+i*.019,.24,.24,4010-i*217,3190-i*181,.002,.009)
  }else if(kind==='brush'){
    layer('grit',0,.32,.84,2830,580)
    layer('steel',0,.33,.32,704,328)
  }else if(kind==='debrisFly'){
    for(let i=0;i<6;i++){
      layer('ring',i*.072,.16,.47,2740-i*237,614,.001,.007)
      layer('steel',i*.072,.097,.25,483+i*57,181)
    }
  }else if(kind==='passing'){
    layer('air',0,.3,.76,2900,218,.019,.012)
    layer('drive',0,.19,.32,299,73)
  }else if(kind==='traffic'){
    layer('drive',0,1.29,.49,121,383,1.13,.052)
    layer('steel',.13,1.16,.22,218,429,.99,.06)
    layer('grit',.23,1.12,.43,522,2900,.92,.026)
    layer('drive',1.208,.33,.41,378,92,.021,.015)
    layer('air',1.16,.385,.64,3300,229,.061,.014)
  }else if(kind==='convoy'){
    layer('drive',0,1.52,.62,56,71,.52,.62)
    layer('drive',0,1.49,.33,112,147,.95,.18)
    layer('air',.08,1.47,.38,145,307,.91,.2)
    for(let i=0;i<6;i++)layer('steel',.16+i*.185,.2,.17,131,83,.022,.024)
  }else if(kind==='drone'){
    for(let i=0;i<5;i++){
      const t=.096+i*.225
      layer('ring',t,.24,.31,1020+i*114,2440,.043,.033)
      layer('steel',t+.046,.19,.16,458,728+i*23,.016,.06)
    }
    layer('drive',.32,1.13,.21,184,309,.67,.13)
  }else if(kind==='collapse'){
    layer('air',0,1.53,.61,93,164,.74,.36)
    layer('drive',.09,1.41,.4,66,33,.52,.41)
    for(let i=0;i<14;i++){
      const t=.1+.072*i+.035*sin(11*i)
      layer('grit',t,.14,.53,3700-i*119,225,.002,.003)
      layer('steel',t,.26,.23,178+i*8,57,.005,.02)
    }
  }else if(kind==='rotor'){
    for(let i=0;i<4;i++){
      const t=.052+i*.309
      layer('air',t,.3,.43,357,2010,.13,.024)
      layer('drive',t+.046,.213,.31,306,81,.082,.009)
      layer('steel',t+.154,.124,.23,479,136,.006,.02)
    }
  }else if(kind==='wave'){
    layer('sine',0,1.33,.4,79,397,1.12,.028)
    layer('steel',.12,1.21,.23,172,654,.96,.04)
    layer('ring',.14,1.22,.44,361,4370,.97,.061)
    layer('drive',1.185,.36,.53,201,48,.032,.01)
    layer('grit',1.181,.27,.54,3530,279,.035,.01)
  }else if(kind==='cargo'){
    layer('drive',0,1.47,.37,149,82,.41,.69)
    layer('ring',.23,1.2,.26,1650,402,.53,.26)
    layer('steel',.56,.74,.22,162,94,.28,.16)
  }else if(kind==='girder'){
    layer('steel',.12,1.13,.32,447,108,.32,.49)
    layer('grit',.19,1.02,.37,3410,537,.32,.46)
    for(const f of [172,397,823])layer('sine',.834,.68,.26,f,f*.94,.002,.027)
    layer('steel',.826,.43,.57,219,64)
  }else if(kind==='laser'){
    layer('drive',0,1.4,.21,359,621,.49,.5)
    layer('ring',.1,1.3,.24,1347,2700,.77,.27)
    for(let i=0;i<3;i++)layer('sine',.11+i*.37,.26,.26,1832,874,.015,.04)
  }else if(kind==='hydraulic'){
    layer('grit',0,1.12,.4,630,2170,.29,.45)
    layer('drive',.07,1.13,.32,82,138,.44,.38)
    layer('steel',.88,.5,.49,313,72,.009,.023)
  }else if(kind==='shield'){
    // Charge from the low coil into a sustained, stable field.
    layer('drive',0,.66,.42,83,319,.14,.26)
    layer('ring',0,.65,.36,295,3900,.32,.045)
    layer('sine',.018,.66,.31,178,1012,.16,.28)
    layer('sine',.047,.62,.18,274,1515,.17,.22)
    layer('air',.14,.42,.28,610,5300,.22,.03)
    layer('grit',.487,.078,.28,1360,3900,.002,.003)
    for(const f of [844,1266,1688]){
      layer('sine',.486,.56,.2,f*.982,f,.012,.073,1.65)
    }
    layer('drive',.49,.51,.26,207,211,.019,.082)
  }else if(kind==='perfect'){
    // Compact original podium sting. The accent lands early so the next
    // obstacle warning has the road to itself.
    for(const [at,f] of [[0,392],[.112,494],[.212,587]]){
      layer('drive',at,.21,.31,f*.99,f,.008,.046)
      layer('sine',at,.25,.19,f*2,f*2,.011,.036)
      layer('grit',at,.073,.22,2850,740,.002,.007)
    }
    for(const f of [196,392,494,587,784]){
      layer('drive',.345,.84,f===196?.36:.18,f*.99,f,.012,.125,1.65)
      layer('sine',.352,.72,.083,f*2.005,f*2.005,.014,.078)
    }
    layer('air',.253,.67,.33,7250,2500,.095,.028)
    layer('drive',.343,.38,.48,135,56,.004,.016)
    layer('sine',.45,.64,.105,2349,2349,.01,.05)
  }else if(kind==='pickup'){
    punch(.4,263)
    layer('ring',0,.31,.51,350,3800,.025,.045)
    layer('drive',.012,.27,.26,174,710,.008,.072)
    layer('sine',.075,.37,.19,410,1240,.043,.033)
    layer('ring',.04,.61,.41,490,4700,.12,.018)
    layer('grit',.085,.51,.27,1300,211,.041,.087)
    layer('drive',.11,.45,.28,207,75,.045,.02)
    layer('ring',.14,.42,.3,3100,660,.008,.04)
    layer('sine',.17,n/sampleRate-.18,.17,1590,1760,.006,.035,3)
    layer('sine',.17,.52,.13,1580,1728)
  }else if(kind==='overdrive'){
    punch(.62)
    layer('drive',0,1.18,.39,65,278,.07,.17)
    layer('sine',.04,.89,.16,201,1010,.09,.08)
    layer('air',.03,1.15,.62,440,5300,.14,.12)
    layer('ring',.14,.88,.18,1030,2450,.16,.03)
  }else if(kind==='warp'){
    layer('air',0,.19,.85,270,5630,.024,.04)
    layer('ring',0,.19,.32,630,2780,.017,.024)
    layer('drive',.115,.62,.51,186,45,.007,.08)
    layer('air',.115,.79,.69,4320,194,.013,.11)
    layer('sine',.12,.53,.27,490,82,.009,.12)
  }else if(kind==='boost'){
    punch(.69)
    layer('drive',.01,.71,.32,74,222,.05,.22)
    layer('air',0,.69,.89,280,4900,.085,.12,1.6)
    layer('grit',.09,.84,.59,1840,158,.078,.09,1.6)
    layer('ring',.015,.65,.31,400,3200,.051,.035)
    layer('sine',.068,.66,.15,195,1190,.07,.07,2.4)
    layer('air',.28,.72,.61,940,93,.13,.04)
    layer('air',.23,.71,.47,4500,160,.065,.09)
  }else if(kind==='brake'){
    punch(.46,270)
    layer('air',0,.63,.54,4300,230,.009,.08)
    layer('steel',0,.46,.24,690,88,.018,.02)
    layer('drive',.035,.64,.46,276,51,.01,.095)
    layer('ring',.05,.44,.28,2130,490,.008,.02)
    layer('grit',.23,.52,.43,480,88)
  }else if(kind==='freefall'){
    layer('drive',0,.37,.58,165,41,.012,.024)
    layer('sine',0,.19,.32,380,970,.014,.006)
    layer('ring',.045,.38,.27,866,123,.019,.016)
    layer('air',.01,.5,.53,410,2620,.27,.09)
    for(let i=0;i<5;i++){
      layer('grit',.065+i*.056,.056,.25,3160,241,.002,.003)
      layer('steel',.082+i*.056,.083,.15,375-i*42,133,.004,.008)
    }
  }else if(kind==='scrape'){
    layer('steel',0,.29,.47,1487,314,.003,.054)
    layer('grit',0,.31,.52,3850,653,.014,.063)
  }else if(detonations.includes(kind)){
    // Contact, engines, main reactor and secondary detonations line up
    // with the animation even when the audio callback spans two frames.
    const sector=detonations.indexOf(kind)
    punch(.62,251)
    layer('steel',.004,.34,.47,375,129,.002,.023)
    layer('grit',.042,.24,.31,5270,1170,.002,.018)
    layer('drive',.08,.32,.6,263,74,.004,.012)
    layer('air',.08,.46,.66,1420,103,.004,.023)
    layer('sine',.14,.91,.94,54,34,.009,.071)
    layer('drive',.14,.62,.65,109,61,.005,.033)
    layer('grit',.142,.72,.74,2940,187,.004,.039)
    layer('air',.15,1.08,.82,550,63,.026,.13)
    for(const t of [.45,.536]){
      layer('drive',t,.34,.44,181,48)
      layer('grit',t,.32,.47,1370,180)
    }
    for(let i=0;i<12;i++)layer('ring',.24+i*.063,.135,.18-i*.011,4200-i*112,637,.002,.004)
    if(!sector){
      for(const t of [.34,.57,.84,1.07]){
        layer('drive',t,.69,.32/t**.32,158,51,.042,.016)
        layer('air',t,.71,.36,840,120,.067,.017)
      }
    }else if(sector===1){
      layer('air',.125,1.41,.7,3430,316,.031,.13)
      for(let i=0;i<7;i++)layer('drive',.33+i*.096,.21,.23,74,173,.012,.006)
    }else{
      layer('ring',.024,.62,.26,4420,317,.01,.021)
      layer('sine',.122,.85,.39,956,61,.004,.01)
      layer('steel',.18,1.45,.31,273,122,.048,.12)
    }
  }else if(kind==='blast'||kind==='hit'){
    const big=kind==='blast',span=big?1.46:.63
    punch(.86,big?152:227)
    layer('grit',.003,span,big?.84:.96,big?3950:4750,68,.002,.023,3.8)
    layer('air',.018,span,.96,560,60,.014,.025,1.85)
    layer('drive',.013,span*.78,.62,119,38,.006,.062,2.7)
    layer('steel',.003,.26,.41,495,109,.003,.012)
    layer('ring',.042,span*.81,.38,1760,214,.016,.047)
    if(big){
      layer('air',.12,1.31,.86,1270,92,.021,.103,2.8)
      layer('drive',.112,.87,.62,86,34,.007,.08)
      layer('grit',.32,1.14,.59,454,70,.01,.045)
      layer('air',.46,.98,.46,980,83,.045,.02)
      layer('grit',.294,.7,.54,880,99,.015,.048,2.8)
      layer('air',.22,1.61,.71,238,53,.083,.05,1.73)
      layer('grit',.61,1.23,.43,214,78,.123,.082,1.83)
    }
    for(let i=0;i<(big?11:5);i++){
      const delay=.035+(big?.87:.33)*(i/11)**1.37
      const f=1150+(i*1877)%3900
      layer('ring',delay,.105+i*.008,.39-i*.021,f,f*.35,.001,.002)
      layer('steel',delay,.094+i*.011,(big?.102:.17)-i*.009,f*.47,big?f*.41:390+i*27,.001,.001)
    }
  }else if(kind==='land'||kind==='landGap'||kind==='landHard'){
    // Five bands in one cached voice. The mechanical partials carry the
    // impact on small speakers, with a much faster attack on forced dives.
    const heavy=kind==='landGap',hard=kind==='landHard'
    layer('sine',0,heavy?.56:.35,heavy?.82:.55,65,41,.014,.026)
    layer('drive',.006,.34,.48,146,82,.018,.042)
    layer('steel',.012,hard?.32:.23,hard?.52:.19,357,161,hard?.002:.014,.008)
    layer('air',.004,heavy?.48:.31,.45,2100,514,.017,.024)
    layer('ring',.061,.24,hard?.24:.13,4820,2130,.009,.012)
  }else if(kind==='jump'||kind==='jumpGap'){
    const gap=kind==='jumpGap'
    layer('drive',0,.21,gap?.72:.51,124,51,.006,.009)
    layer('air',0,.28,.59,410,3360,.041,.023)
    layer('sine',.009,.25,.36,151,gap?612:477,.037,.023)
    layer('ring',.035,.25,.29,620,2860,.038,.007)
    layer('drive',.085,.33,.23,376,685,.032,.011)
  }else if(kind==='activate'){
    // Relay click followed by two upward steps into a bright ready tone.
    layer('grit',0,.06,.36,1350,4280,.001,.004)
    layer('drive',0,.19,.38,221,446,.008,.044)
    layer('ring',.017,.28,.3,700,3900,.032,.037)
    layer('sine',.064,.176,.28,480,925,.009,.038)
    layer('drive',.129,.43,.33,632,660,.01,.068)
    layer('sine',.136,.48,.21,1280,1320,.013,.028)
    layer('sine',.147,.46,.18,1938,1980,.011,.018)
  }else{
    const down=kind==='low'
    layer('ring',0,.24,.46,down?2810:730,down?530:2590,.008,.02)
    layer('steel',0,.21,.23,down?238:124,down?91:204,.007,.026)
    layer('grit',.094,.12,.58,3600,317,.002,.003)
    layer('drive',.096,.25,.52,down?145:83,down?61:154,.002,.021)
    layer('grit',.145,.171,.35,1510,172,.001,.012)
  }
  // Diffuse early reflections, mono-compatible bass and soft saturation.
  const left=new Float32Array(n),right=new Float32Array(n)
  const gain=kind==='blast'||kind==='hit'?.90:kind in warningLevels?1.47:1.15
  for(let i=0;i<n;i++){
    const fade=Math.min(1,(n-i)/1100),body=dry[i]+(dry[i-1821]||0)*.13
    const l=(left[i-2179]||0)*.19+(right[i-3121]||0)*.17
    const r=(right[i-2467]||0)*.19+(left[i-3503]||0)*.17
    left[i]=fade*Math.tanh(gain*(body+.21*(dry[i-577]||0)+.13*(dry[i-2713]||0))+l)
    right[i]=fade*Math.tanh(gain*(body+.21*(dry[i-883]||0)+.13*(dry[i-3331]||0))+r)
  }
  if(kind==='blast'||detonations.includes(kind))pressureWave(left,right,kind==='blast'?0:.14)
  return [left,right]
}

// Keep the pressure component centred. The stereo debris above stays wide.
// A fast front, delayed detonation and filtered turbulent tail, with upper
// partials that survive small speakers and mono downmixing.
function pressureWave(left,right,delay){
  let phase=0,after=0,seed=713,rumble=0,drift=0
  const start=Math.round(delay*sampleRate)
  for(let i=start;i<left.length;i++){
    const t=(i-start)/sampleRate,u=Math.max(0,t-.164)
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    rumble+=.024*(seed/2147483648-1-rumble)
    drift+=.009*(rumble-drift)
    const turbulence=rumble-drift
    phase+=tau*(46+104*Math.exp(-t*28)+10*Math.exp(-t*3)+9*turbulence)/sampleRate
    after+=tau*(39+61*Math.exp(-u*17)+12*turbulence)/sampleRate
    const front=Math.min(1,t*185)*Math.exp(-t*3.16)
    const back=Math.min(1,u*66)*Math.exp(-u*2.25)
    const weight=Math.min(1,(left.length-i)/3200)
    const shock=front*(1.36*sin(phase)+.55*sin(phase*2)+.34*sin(phase*3.02))
      +back*(1.08*sin(after)+.42*sin(after*3)+.26*sin(after*4.02))
      +turbulence*(front*1.25+back*4.7)
    left[i]=weight*Math.tanh(.94*left[i]+shock)
    right[i]=weight*Math.tanh(.94*right[i]+shock)
  }
}
