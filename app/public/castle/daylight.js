// Four regular waves per cycle. The server tick stops with the match and
// stays identical when switching teams. This is independent of the mana curse.
const cycle=2000
// Tick, RGB multipliers, light added to the shadows.
const sky=[
 [0,255,255,255,0,0,0],
 [430,255,255,255,0,0,0],
 [720,255,186,148,34,11,2],
 [920,172,140,188,19,7,30],
 [1150,118,144,211,4,10,37],
 [1420,118,144,211,4,10,37],
 [1630,194,163,208,27,15,32],
 [1790,255,220,180,28,15,5],
 [cycle,255,255,255,0,0,0]
]
export function daylight(tick){
 const time=Math.max(0,tick||0)%cycle
 let i=1
 while(sky[i][0]<time)i++
 const a=sky[i-1],b=sky[i],t=(time-a[0])/(b[0]-a[0])
 const blend=t*t*(3-2*t)
 return a.slice(1).map((v,j)=>Math.round(v+(b[j+1]-v)*blend))
}
export function illuminate(c,tick){
 const [r,g,b,x,y,z]=daylight(tick)
 if(g===255)return
 const {width,height}=c.canvas
 c.save()
 c.resetTransform()
 c.globalCompositeOperation='multiply'
 c.fillStyle='rgb('+r+','+g+','+b+')'
 c.fillRect(0,0,width,height)
 c.globalCompositeOperation='screen'
 c.fillStyle='rgb('+x+','+y+','+z+')'
 c.fillRect(0,0,width,height)
 c.restore()
}
