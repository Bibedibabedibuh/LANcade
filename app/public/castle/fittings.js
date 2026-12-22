// Ornament silhouettes for the completed buildings. Rows are authored on
// the sprite grid so the stonework stays crisp even in the small HUD icons.
const ink={
 '#':'#141414',d:'#282828',s:'#404040',m:'#787878',l:'#a8a8a8',w:'#e0e0e0',
 b:'#3c2404',o:'#603810',r:'#886428',g:'#b49054',y:'#cca874',h:'#e8c498',
 B:'#143448',C:'#205c80',D:'#3898bc',E:'#6cc0dc',F:'#b0e8f4',W:'#e0fcfc',
 a:'#183400',v:'#347004',u:'#6ca018',j:'#a8c434',k:'#dcf87c',t:'#f4f4b4'
}
function stamp(c,x,y,rows){
 for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
  const p=row[i]
  if(p!=='.'){
   c.fillStyle=ink[p]
   c.fillRect(x+i,y+j,1,1)
  }
 }
}
const frost=[
 '...............B','..............BFB','..............BWEB','.............BFWDB',
 '............BFFWECB','...........BFFFWEDB','..........BFFEFWEDCB',
 '.........BFEEEFWEEDB','.....B..BFEEDDFWDEDCB','....BEB.BEEDDDFFDDDCB....B',
 '....BFFBDEEDDCFFDCDCCB..BFB','....BEEFBDDDCCEFCCCDCB.BFFB',
 '....BDEEFBBDCCEFCCCCCBBFEB','.....BDEEFBDCCEFCCDCBBFECB',
 '.....BDDEEFBDDFFCDDCBEECCB','......BCDDEFBDEFCDCBFEDCB',
 '......BCCDEEFBEFDDCFEDDCB','.......BCDDEFBFFDCFEDDCCB',
 '.......BCCDEEFWFCEEDCCBB','........BCDEEFWEFEDDCCB',
 '.........BCCDEFFEDDCCB','.........BBCCDEEDDCCB','..........BBCCEDDCCBB',
 '...........BBCCDCCBB','............BBCCCBB','.............BBBBB'
]
const crescent=[
 'b...............................b',
 'bhb...........................byb',
 'bygb.........................bgob',
 '.bhyb.......................byrob',
 '.bygrb.....................bygro#',
 '..bygrb...................bygro#',
 '..bhygob.................bygroo#',
 '...byygrob.............bygroob#',
 '....bhyygrob.........byggroob#',
 '.....byhyyggroooboooyyggroob#',
 '......bbyyhhyygggggygggroob#',
 '........bbrgghhhyyyggrrob##',
 '..........bbboorryrrobb##',
 '.............bbbbb###'
]
// Matched copper contacts rooted in the two stone pillars.
const coil=[
 '.....#b#','....#gyob','....bhygb','....bygrb','.....bgb',
 '...#bgygrb#','...byhygrrb','...#obrrob#','....#mld#',
 '...byyyggob','...#orrrob#','....#lms#',
 '...byyyggob','...#orrrob#','....#lms#',
 '..#boggygrob','..byhhyyggro#','..#brooorrbb#',
 '..dsmlmmlmsd#','.dsmlmsmlmssd#','dsmmlmssmmssdd#',
 'dmsmmsddssmsdd#','dsmsdd#ddssd##'
]
const arc=[
 '................ggyh','............ggghhy',
 '.......ggyyyhtyyg','..gggyyhhttyrg','yyhttthyyg',
 '.gggyyhhyggg','.....ggyyhhyyyyg','..........gyhhhy',
 '........gyyhhyg','.....ggyhhygg','..gyyhhyro','gyhhhgg',
 'yygg'
]
const poison=[
 '...........ajka','...........aua','....aj...........a',
 '....uu..........aka','................ava','..........ak',
 '...bboorrrajaorrrroobb','..byhggjjuujjuuvvvrggob',
 '.bygjjjkkkjjjuuuuvvvagoo#','.ogjukjjjjuuvvuuuvvaagrb#',
 '.brooouujjuuvvavvvvooob#','..bhygrooooooooooorrgro#',
 '..dbyhhyyggggggggggrobd#','..dsdobbrrrgggggroobdsd#',
 '..dmsllmsddddddddssmsdd#','..dsmmlmssmmmmmmsssmsdd#',
 '...dsmmsddssmmsddssmdd#','...dssdsddddssddddddd##',
 '....dddsdddddddddddd##','.....dssdoogyygroodd#',
 '......#dssssmmsddd##','.......###########'
]
const watch=[
 '.............bbbbbbbb',
 '..........bbbrggyyggrbb',
 '........bbgyhhhyyggggrrob',
 '.......byhhyygrroooooorrobb',
 '.....bbyygroobbbbbbbbooogrob',
 '....bhyrobbddssmmllmsddbbgrrb',
 '...byyobdsmlwFFFFFFFlmmsdbogrb',
 '..byrobsmwWWFjkkkkjjFFwlmdobgrb',
 '.bygbdswWWFjkkkkkjjuujFWlmdbgrb',
 '.bgbdmwWWFjkkjjaajuuuvkFWlmdogrb',
 'bybdmwWWFkjtka####uvvaukFwlldogrb',
 'brodlWWWFkjka######vaaajFWlmdobrb',
 'brodmwWWFkjta######vaaujFWlmdobrb',
 'brodsmwWFjjua######vaaujFlmmdobrb',
 'bgbddmlwFkjuva####vvaaukFlmsdobrb',
 'oggbdmslwFkjuvvvaavvaujFlmsdborgb',
 '.bgrbdmsllFkjjuuvvvujjFlmsdborgb',
 '..bgrbdsmmllFjkkjjjkFllmsdborgb',
 '...byrobddssmmllFFllmssddbogrb',
 '....byygrobbddddssddddbborggb',
 '......bhyggroooooooooorrggob',
 '.......bbyhhyyyggggggggrbb',
 '..........bbbrrrgggrrbbb',
 '.............bbbbbbbb'
]
export function crownTowers(c,y){
 // The two wizard towers share the same foundation. Frost grows out
 // of its blue reservoir, a metal crescent cups the arcane orb.
 stamp(c,2*128+51,y+11,frost)
 stamp(c,5*128+50,y+30,crescent)
 stamp(c,5*128+68,y+19,['...w','...w','..wWw','wwWWWww','..wWw','...w','...w'])
 stamp(c,3*128+36,y+11,coil)
 stamp(c,3*128+58,y+10,coil)
 stamp(c,3*128+45,y+16,arc)
 // Wooden saddle beneath the kettle, with two straps down the thatch.
 const kettle=4*128+52
 for(let j=0;j<20;j++){
  const d=Math.round(j*.68)
  stamp(c,kettle-d+4,y+37+j,['brgo#'])
  stamp(c,kettle+d+17,y+37+j,['brro#'])
 }
 stamp(c,kettle-2,y+38,[
  '###borrrrrgggggggggrrrroo###','..#obggyyhhhhhhyygggroob#',
  '....#brrroooobbboorrrbb#','.......##############'
 ])
 stamp(c,kettle,y+20,poison)
 // A copper yoke connects the eye directly to the parapet.
 for(const side of [-1,1]){
  c.save();c.translate(8*128+65,y+42);c.scale(side,1)
  stamp(c,9,0,['..........bb','.........byb','.........bgb','........byrb','.......bygrb','......bygrrb','.....bygrrob','....bygrro#','...bygroob#','..bygroob#','.bygrroob#','byhyyggrob','borrrooobb','dsmllmmssd','dsmlmssdd#','dssmssddd#'])
  c.restore()
 }
 stamp(c,8*128+49,y+28,watch)
 stamp(c,8*128+63,y+35,['..aa','.a##a','.a##a','a####a','a####a','a####a','a####a','.a##a','.a##a','..aa'])
 stamp(c,8*128+62,y+36,['WWF','WW'])
 // A few glints of ore in the exposed seam and the cart.
 const nugget=['..oo.','.byyg','byhgr','bgrro','.bbb.']
 for(const [x,j] of [[53,42],[57,39],[50,45],[55,101],[59,99],[63,101]])stamp(c,7*128+x,y+j,nugget)
}
