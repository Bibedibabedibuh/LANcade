const botColors=['#ffad52','#da8aff','#9ae969','#f67488','#ffdf55','#70d6ff','#f998d5','#4be7c4','#aaacff','#ff825f','#cbebfa','#e7e777']
export const markerColor=p=>p.profileColor||botColors[p.slot]
// The road nodes arrive once per leg. Cars use the same interpolated world
// coordinates as the 3D view, including off-road excursions and shortcuts.
export function trackMap(canvas){
  const ctx=canvas.getContext('2d')
  let road,point,start
  function clear(){
    road=null
    canvas.hidden=true
    ctx.clearRect(0,0,480,360)
  }
  clear()
  function load(nodes){
    const paths=[[],[]],xs=[],zs=[]
    for(let i=0;i<nodes.length;i+=4){
      const a=[nodes[i],nodes[i+1]],b=[nodes[i+2],nodes[i+3]]
      if(!a[0]&&!a[1]&&!b[0]&&!b[1])continue
      for(const [j,p] of [a,b].entries()){
        const v=p[0]||p[1]?p:j?a:b
        paths[j].push(v)
        xs.push(v[0]);zs.push(v[1])
      }
    }
    if(xs.length<4)return
    const x=Math.min(...xs),z=Math.min(...zs)
    const w=Math.max(...xs)-x,h=Math.max(...zs)-z
    const scale=Math.min(426/(w||1),306/(h||1))
    point=(px,pz)=>[240+(px-x-w/2)*scale,180-(pz-z-h/2)*scale]
    start=point(...paths[0][0])
    road=new Path2D()
    for(const path of paths){
      road.moveTo(...point(...path[0]))
      for(let i=1;i<path.length;i++)road.lineTo(...point(...path[i]))
      road.closePath()
    }
    canvas.hidden=false
  }
  function draw(poses,players,slot,mirror){
    if(!road)return
    ctx.clearRect(0,0,480,360)
    ctx.save()
    if(mirror){ctx.translate(480,0);ctx.scale(-1,1)}
    ctx.lineJoin='round'
    for(const [width,color] of [[20,'#061323e6'],[10,'#c9e8ff']]){
      ctx.lineWidth=width
      ctx.strokeStyle=color
      ctx.stroke(road)
    }
    ctx.fillStyle='#ffcf54'
    ctx.fillRect(start[0]-10,start[1]-10,20,20)
    // Resolve overlap locally at the start and in tight packs. Keep the
    // focused marker anchored and connect displaced dots to their positions.
    const dots=[]
    for(const p of players){
      if(p.dnf||p.outAt||p.withdrawn)continue
      const k=p.slot*40,[x,y]=point(poses[k+1],poses[k+3])
      dots.push({p,x,y,px:x,py:y,focus:p.slot===slot})
    }
    for(let pass=0;pass<6;pass++){
      for(let i=0;i<dots.length;i++)for(let j=i+1;j<dots.length;j++){
        const a=dots[i],b=dots[j],gap=a.focus||b.focus?27:18
        const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
        if(d>=gap)continue
        const push=(gap-d)/(a.focus||b.focus?1:2)
        const mx=d?dx*push/d:push,my=d?dy*push/d:0
        if(!a.focus){a.x-=mx;a.y-=my}
        if(!b.focus){b.x+=mx;b.y+=my}
      }
    }
    for(const dot of dots){
      dot.x=Math.max(11,Math.min(469,dot.x))
      dot.y=Math.max(11,Math.min(349,dot.y))
      ctx.strokeStyle='#ffffff98'
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.moveTo(dot.px,dot.py)
      ctx.lineTo(dot.x,dot.y)
      ctx.stroke()
    }
    for(const {p,x,y,focus} of dots.sort((a,b)=>a.focus-b.focus)){
      ctx.beginPath()
      ctx.arc(x,y,focus?12:8,0,2*Math.PI)
      ctx.fillStyle=markerColor(p)
      ctx.fill()
      ctx.lineWidth=3
      ctx.strokeStyle='#061323'
      ctx.stroke()
      if(focus){
        ctx.beginPath()
        ctx.arc(x,y,16,0,2*Math.PI)
        ctx.strokeStyle='#fff'
        ctx.stroke()
      }
    }
    canvas.dataset.drivers=dots.length
    ctx.restore()
  }
  return {clear,load,draw}
}
