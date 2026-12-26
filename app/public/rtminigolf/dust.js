// The courtyard itself is playable. Coordinates trace the visible masonry and
// props in dust.png, including the two separate leaves of the double door.
function drum(x,y){
  const vertices=[]
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    vertices.push(x+27*Math.cos(a),y+23*Math.sin(a))
  }
  return [...vertices,x+27,y]
}
export const dust={
  name:'Double Doors · A Site',art:'dust',par:2,
  tee:[235,660],mat:{x:140,y:526,w:190,h:206},cup:[1314,356],angle:-18.5,
  tip:'Versetze den Ball in den Kreideecken. Spiele durch den Türspalt auf das rote A oder lege direkt hinter dem Tor vor.',
  routes:[[620,535],[740,493],[875,455]],water:[],
  edges:[
    // Left wall, stacks of crates, north door, stairs, barrels, south door.
    [6,750,7,570,41,401,53,399,67,259,73,306,160,306,160,300,233,300,235,211,
      701,207,699,391,710,455,741,455,749,467,840,397,842,375,780,420,787,230,
      1341,232,1350,213,1434,213,1449,269,1599,270,1636,479,1649,615,
      1632,688,1627,658,1533,658,1522,749,1529,817,969,817,965,856,787,856,
      780,705,819,735,832,595,738,514,726,523,724,602,708,603,690,842,
      403,842,402,810,95,810,82,750,6,750],
    drum(1502,766),drum(1458,790)
  ]
}
