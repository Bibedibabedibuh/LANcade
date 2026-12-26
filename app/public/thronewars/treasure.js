// The bottom of the front face sits just below the ground anchor. The same
// 52 px tile also supplies the silhouette for the Castle Carnage shadow pass.
export const chestSprite=new Image()
chestSprite.src=new URL('./arsenal/treasure.png',import.meta.url)
await chestSprite.decode()
export const chestSize=chestSprite.naturalWidth
export const chestFoot=43

// The same light illuminates the terrain and spills onto nearby actors.
export function chestLight({x,y},time,night){
  const pulse=Math.sin(time*.0031)*.08+Math.sin(time*.0073)*.025
  return {x,y,r:64+11*night+35*pulse,color:'#ffb619',power:.62+.21*night+pulse}
}

export function drawChest(c,x,y,width,pending,ms,marker=false){
  c.save()
  c.translate(x,y)
  c.scale(width/chestSize,width/chestSize)
  c.imageSmoothingEnabled=false
  if(marker){
    c.fillStyle='#130d09db'
    c.strokeStyle=pending?'#ffebae':'#ffce56'
    c.lineWidth=3
    c.beginPath();c.arc(0,-17,30,0,Math.PI*2);c.fill();c.stroke()
  }
  if(pending)c.globalAlpha=.5
  c.drawImage(chestSprite,-chestSize/2,-chestFoot)
  c.globalAlpha=1
  if(pending){
    c.font='900 34px Georgia';c.textAlign='center'
    c.lineWidth=5;c.strokeStyle='#27180c';c.fillStyle='#fff3ab'
    c.strokeText('?',0,-6);c.fillText('?',0,-6)
  }else if(!marker&&ms){
    // Short, staggered glints on the clasp, rim and lid rivet.
    for(const [a,b,delay] of [[-8,-20,0],[16,-26,620],[-11,-36,1700]]){
      const phase=(ms+delay)%2700
      if(phase>=440)continue
      const length=Math.round(5*Math.sin(Math.PI*phase/440))
      c.fillStyle='#fff9cd'
      c.fillRect(a,b-length,1,2*length+1)
      c.fillRect(a-length,b,2*length+1,1)
    }
  }
  c.restore()
}
