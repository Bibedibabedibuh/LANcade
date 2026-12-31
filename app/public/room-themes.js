// Original game-room scores. One chord per bar, two eight-bar phrases.
// The tune uses scale degrees 1234567 and abcde in the next octave.
// An eighth note is one cell, "-" sustains, "." rests. The accompaniment
// plays a triad (x) or one of its notes, bass uses root/fifth/octave.
// Drum positions are sixteenths in hexadecimal, starting at zero.
export const roomThemes={
  bugbusters:{
    name:'Petri Pop',gain:0.85,bpm:112,root:60,scale:'lydian',voices:['glass','pluck','rubber'],
    harmony:'1256125112336251',bass:'r..of.o.',comp:'.2.31.2.',drums:['06a','4c','279e'],
    line:'3.54.2.3 6-4.2... 52.75.2. 3--.1.6. .354.2.3 6.42.6.4 7.5.2.32 1--..... '+
         '5.a7.5.3 4.62.4.6 7--53.5. .373.52. 6.a.6.31 42.64.2. 5752..32 1---....'
  },
  cableclash:{
    name:'Crossed Wires',gain:0.64,bpm:124,root:57,scale:'dorian',voices:['pulse','spark','synth'],
    harmony:'1174415711364475',bass:'r.r.of.r',comp:'.1.2.3.2',drums:['08b','4c','26ae'],
    line:'1.35.45. .3..6-5. 24.7..42 4---6... 6.4a.76. .31.2.35 2--.754. 7....5.3 '+
         'a--.5.6. .35a..7. 735.3-.. 6.4..2.6 4.a.646. 1-..6.4. 7.42.4.. 5--.2...'
  },
  dagebaem:{
    name:'Corner Bell',gain:0.63,bpm:94,root:53,scale:'phrygian',voices:['grit','brass','sub'],
    harmony:'1121142116542211',bass:'r-.rr..f',comp:'x..x..x.',drums:['0368a','4c','268be'],
    line:'1-.5..31 1...2.31 42.62... 1---.... .55.31.3 4..6.4.. 2.4-2... 1...15.. '+
         'a--.5.31 6.4-2.4. 57..53.. .46.4-.. 2.64.2.. .4.2..42 1--.5.31 1.......'
  },
  galopp:{
    name:'Morgenritt',gain:0.88,bpm:120,root:62,scale:'major',voices:['reed','banjo','wood'],
    harmony:'1415625164142545',bass:'r..f..',comp:'.23.32',drums:['06','89','247a'],
    line:'135.53 46a64. 35a.53 2--.32 6a6.31 46.14. 275.32 1---.. '+
         'a6.3.6 a--64. 53.135 64.16. 246.42 57b75. 6-4.32 5--...'
  },
  hoehenrausch:{
    name:'Updraft',gain:1.08,bpm:98,root:63,scale:'major',voices:['chime','air','round'],
    harmony:'1625432516432651',bass:'r-..f.',comp:'1.23.4',drums:['0','8','25a'],
    line:'3..5.a 6--.3. 4..6.b 7--... 6.a.4. 5.3..7 246.b. 5---.. '+
         'a..c.b a--.6. 4.6.a. 7.5..3 4.2.6. a-6.3. 2.53.2 1----.'
  },
  jetpackjumble:{
    name:'Skyway 88',gain:0.58,bpm:116,root:57,scale:'minor',voices:['saw','air','synth'],
    harmony:'1637164537514367',bass:'r.or.rof',comp:'x---..3.',drums:['048c','4c','26ae'],
    line:'5--.3.51 6--.1-3. .735.75. 4---2... 3.5.a-75 6-.31-.. 46.a..64 5---.... '+
         '7.53..57 b-7.4... 5.b.75.. a---.53. 6a.64-.. 7.5-3.57 a-6.3-.. 4.27....'
  },
  jumpprix:{
    name:'Flag Dash',gain:0.9,bpm:132,root:60,scale:'major',voices:['chip','pluck','round'],
    harmony:'1465125163454215',bass:'r.fo.r.f',comp:'.x..x..2',drums:['08a','4c','269e'],
    line:'3.151.3. 64..1.46 a-6.31.. 2.57..5. 3.151.35 4.2.6-4. 75..2.32 1--..... '+
         '6.3a.6.. 7-5.37.. 46.a.64. 5.272... a.64..14 62.4.2.. 35.a..53 2---.75.'
  },
  kickring:{
    name:'Curva Norte',gain:0.82,bpm:108,root:58,scale:'mixolydian',voices:['brass','marimba','rubber'],
    harmony:'1145715122456715',bass:'r..fo.f.',comp:'.x.3..x2',drums:['038b','46c','0279de'],
    line:'5..3.55. a-5..3.. 6.4a..64 2---..25 7.4..2.4 5.3.1... .5752-.. 1---.... '+
         '2.46..2. .6.42... 4..6.a6. 7-5...2. 6.a..6.3 74.2..47 5..3.51. 2---....'
  },
  motocross:{
    name:'Clutch Dust',gain:0.65,bpm:128,root:52,scale:'dorian',voices:['grit','drive','pick'],
    harmony:'1171441537417745',bass:'r.rfroff',comp:'x..x.x..',drums:['068b','4c','02468ace'],
    line:'1.35..43 1-1..35. 74.2.47. 5--.31.. 4.16..4. a6.41... .135..43 5--..... '+
         '3.5.7-53 4..72.4. 6.a.6.4. 53.1..31 7.24.2.. 4-2..47. 6..4.a64 5---..53'
  },
  panic:{
    name:'Chain Prism',gain:0.64,bpm:138,root:61,scale:'major',voices:['spark','chip','synth'],
    harmony:'4265145163452645',bass:'r.o.r.fo',comp:'12.32.43',drums:['048c','4c','269ae'],
    line:'6.4a.6.a b-6.42.. .31a.6.3 57..b-75 3.a5..31 46..a.64 7-5..232 1--..... '+
         'a6.3.6.a 7.3.5-7. a.64..1. 25.7.b.. 62.46-b. a.36.3.. 4.a.64.. 5---2.3.'
  },
  kronenkrawall:{
    name:'Crown March',gain:.76,bpm:106,root:50,scale:'mixolydian',voices:['horn','nylon','reed'],
    harmony:'1451714514624711',bass:'r.f.r.of',comp:'.1.2.3.2',drums:['08','4c','26ae'],
    line:'3.5.6-53 4..216.4 57.2.a75 3---1.23 7.5.426. 31.5.a.6 4..64.21 57--2... '+
         'a-53..15 6.a.4.61 3.65a.31 2---3.52 4.1.6.54 7.4.2..7 3.25.321 1---....'
  },
  vectorfall:{
    name:'Clearance',gain:.68,bpm:126,root:54,scale:'phrygian',voices:['synth','pulse','chip'],
    harmony:'1126142311261521',bass:'r.r.of.r',comp:'.1..3.2.',drums:['038b','4c','269ae'],
    line:'1.5.2-.. 3.21..5. 67.5..31 2---..3. 1.5..62. 31.7.5.. 3..56.23 1--..5.. '+
      'a..5.2.3 7-5.31.. 2.67.35. 2--.3.2. 1.53..71 3..7.5.6 5-23.2.. 1---..2.'
  },
  rohrkrepierer:{
    name:'Rangefinder',gain:0.78,bpm:90,root:55,scale:'minor',voices:['horn','reed','pick'],
    harmony:'1151645143176251',bass:'r-.f.r.f',comp:'..x...x.',drums:['08','47cdef','26a'],
    line:'1--.315. .3.1..31 25.72... 1---.... 3-6.361. 4--.61.. 5.2.57.5 1---.... '+
         '4.6.a--6 7.5.3... 53.1..31 2-4.7... 6-3.1.36 4..26-4. 5---.532 1---....'
  },
  rtminigolf:{
    name:'Island Green',gain:1.3,bpm:86,root:60,scale:'major',voices:['marimba','nylon','wood'],
    harmony:'1425365143156245',bass:'r--..f..',comp:'1.32..x.',drums:['08','c','36b'],
    line:'..3.5-31 6--..4.. 2..4.6.. 57..2... 3.57..3. .6.3.1.. 2.5.32.. 1---.... '+
         '6..a.64. 53.7.... ..5.3.1. 2--.75.. 6.3.1... .42..64. a-6.4... 5---....'
  },
  tauziehen:{
    name:'Hau ruck',gain:0.75,bpm:102,root:55,scale:'dorian',voices:['reed','banjo','pick'],
    harmony:'1171445173412541',bass:'r..r.f',comp:'x.3x.2',drums:['067','4a','25b'],
    line:'1.35-3 1--.1. 247.42 3--1.. 4.16-4 a.64.. 57.532 1---.. '+
         '7.4.72 3.57.. 6-a64. 5.3.1. 246.42 5--.25 4.614. 1--...'
  },
  toyboxtnt:{
    name:'Wind-up Workshop',gain:1.1,bpm:106,root:62,scale:'mixolydian',voices:['box','pluck','wood'],
    harmony:'1571465117246351',bass:'r.f.o.f.',comp:'..x...x.',drums:['08','4c','2aef'],
    line:'3.151..3 27.5..2. 4..72.4. 5-31.... 1.64.a.6 3.6..31. 5..27.52 1....... '+
         '5.3.a..5 4.72..4. 6-4.26.. 4..1.64. 3.1.6.31 75.3..5. 25..7232 1---....'
  },
  triggerfriends:{
    name:'Midnight Patrol',gain:0.68,bpm:103,root:54,scale:'minor',voices:['saw','glass','sub'],
    harmony:'1146174513667425',bass:'r..o.rf.',comp:'.3..2.1.',drums:['0378a','4bc','259be'],
    line:'1--.5.31 .3..1-.. 46.1..64 3---.... .51.3.5. 7.42..74 6--.41.. 5---.... '+
         'a-5.3..1 3.7.5... 6..a.3.. .63.1-.. 4.27.42. 1.6..4.. 24..6-4. 5---..2.'
  }
}
