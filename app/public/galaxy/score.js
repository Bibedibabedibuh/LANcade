// Original chip score. One character per eighth note, hex semitones above
// the chord root. Dashes sustain the previous note, dots leave space.
export const score=[
  {name:'Orbital Assault',key:45,bpm:142,voice:'square',bass:'triangle',
    chords:[0,0,-5,-5,-2,3,-5,-2],rhythm:'K.hhS.h.K.KhS.hh',low:'0.7.0.7c0.750.7.',
    phrases:['0.47b-97c-b-749-','c-eb7-4.9-b-74--','7-9b.c9.7-42.47-','c--b9-7.4-247---']},
  {name:'Crimson Canyon',key:40,bpm:157,voice:'sawtooth',bass:'square',
    chords:[0,0,3,5,0,-2,-5,-2],rhythm:'K.K.S.hhK..KS.Kh',low:'00.07.00a.07.030',
    phrases:['0.30.57-a-730.3.','7.7a.c7.53-5.3--','0-03.57.8-7a753.','a-caf-c.7-5-30--']},
  {name:'Neon Abyss',key:43,bpm:108,voice:'sine',bass:'triangle',
    chords:[0,-2,-5,-5,3,-2,0,0],rhythm:'K..h..S..hK.S..h',low:'0---..7.3--.5.7.',
    phrases:['c---.a7-..35a---','7--.5-3-..0-3-5-','a--.c-a.7-5...3-','5---7-3-0-------']},
  {name:'Iron Cathedral',key:38,bpm:149,voice:'square',bass:'sawtooth',
    chords:[0,1,0,6,0,1,3,1],rhythm:'KK..S.K.KK.hS.K.',low:'0.001.006.001.03',
    phrases:['0.0.7-.60.0.8-76','1-1.6-7.0...3.1.','c.7.6.108.7.6.31','0--.10..6.3.1-0-']},
  {name:'Frozen Horizon',key:47,bpm:121,voice:'triangle',bass:'sine',
    chords:[0,-4,-7,-2,0,-4,-2,-2],rhythm:'K.h.S..h..hKS.h.',low:'0---7-9.0-7.4-7.',
    phrases:['c--b.79-e--b.74-','9---7-4.2--49---','b-e.b-97.47.b--9','7--4.2--0-------']},
  {name:'Toxic Genesis',key:41,bpm:133,voice:'triangle',bass:'square',
    chords:[0,5,0,3,0,-2,5,3],rhythm:'K.hKS..h.Kh.S.Kh',low:'0..737.0.5.03.7.',
    phrases:['.03.57.6.73.a-7.','5.35.70..3.53-0.','.ca7.6.5a-73.50.','7-5.637..5.30---']},
  {name:'Solar Inferno',key:42,bpm:172,voice:'sawtooth',bass:'triangle',
    chords:[0,3,5,7,0,3,-2,-5],rhythm:'KKh.S.hKK.hKS.hK',low:'0070c0700070a075',
    phrases:['037ac-a7cfa7.530','7a7c.a75.37ac-a7','ca75a73.7a7ca75.','037a.cafc-a-70--']},
  {name:'Bio Infestation',key:37,bpm:126,voice:'sine',bass:'sawtooth',
    chords:[0,1,0,-2,3,1,6,1],rhythm:'KK.h..S.KK.h.S..',low:'00..1..600..3.1.',
    phrases:['0-1.6---.31.0-1.','..7-8-6.1--.3-1.','6-8.c-7.6.3.1---','031.0--.1.6.0---']},
  {name:'The Armada',key:44,bpm:152,voice:'square',bass:'triangle',
    chords:[0,0,-5,0,3,5,7,7],rhythm:'K.h.S.SKKh.hS.SS',low:'0-07.0.70-07.c.7',
    phrases:['0-07.7-a7-3.5-7-','c-c.a-7.3-57a---','3-35.7-7c-a.7-5-','7.37.a7.c-------']},
  {name:'Event Horizon',key:39,bpm:146,voice:'triangle',bass:'square',
    chords:[0,6,1,-2,0,6,3,1],rhythm:'K..hSK..h.K.S.hh',low:'0.1.60.10..631.0',
    phrases:['c.1-867.3.1-c.76','0.37.a.16--.31--','a.31c.68.731.6--','c---86--31--0---']}
]
const hz=n=>440*2**((n-69)/12)
const forms=[0,1,0,2,1,2,3,1,2,0,3,2,0,1,2,3]
function note(row,n,key,t,vol,voice,at,play){
  const v=parseInt(row[n],16)
  if(!Number.isFinite(v))return
  let hold=1
  while(row[n+hold]==='-')hold++
  play(hz(key+v),t*(hold+.38),vol,voice,at)
}
export function playStep(play,id,step,at,boss=false){
  const song=score[id],n=step%16,bar=Math.floor(step/16)%16
  const root=song.key+song.chords[bar%8]
  const t=30/(song.bpm+(boss?18:0))
  const melody=song.phrases[forms[bar]]
  const soft=song.voice==='sine'||song.voice==='triangle'
  note(melody,n,root+24,t,soft?.092:.055,song.voice,at,play)
  if(soft||bar>=8)note(melody,n,root+24,t,.022,'triangle',at+t*1.5,play)
  note(song.low,n,root,t,song.bass==='triangle'||song.bass==='sine'?.15:.062,song.bass,at,play)
  if(boss||bar%4===2||bar>=12){
    const arp=[0,7,12,7,0,7,15,12]
    play(hz(root+12+arp[n%8]),t*.91,boss?.053:.033,boss?'sawtooth':'triangle',at)
  }
  const beat=song.rhythm[n]
  if(beat==='K'||boss&&n%4===0)play(147,.18,.23,'sine',at,38)
  if(beat==='S'||bar%4===3&&n>13)play(330,.12,.08,'sawtooth',at,59)
  if(beat==='h'||boss&&n%2)play(6300,.033,.018,'square',at,2670)
  return t
}
