// Index-plane keys shared by the eleven cars, wheels and their sprites.
// These must keep the original paint mask, including exact neutral greys.
const vehicles=new Set([120591259,323188989,2635496425,453129857,4002963399,159350310])
const stone=new Set(['cliff','verge','reef','rock','bank','ice','sand'])
export function retroMaterials(track,paint){
  const pages=[]
  let count=0,replaced=0
  return {
    register(key,role,page){
      const scene=!vehicles.has(key)
      pages.push(scene)
      if(!scene)return
      paint?.(page,key,role,track)
      count++
    },
    terrain(f,role){
      if(pages[f[10]])replaced++
      const surface=f[0]>>>16
      return role==='canopy'&&surface===78||
        (surface===90||surface===110||surface===80)&&
        (stone.has(role)||track===4&&role==='trail')
    },
    // Use the original texture coordinates on the new raised triangles.
    // The three perimeter edges stay exactly aligned with adjacent sectors.
    facets(out,pts,peak,f,offset,rand){
      const uv=[0,1,2].map(j=>[f[4+j*2]/65536,f[5+j*2]/65536])
      uv.push([(uv[0][0]+uv[1][0]+uv[2][0])/3,(uv[0][1]+uv[1][1]+uv[2][1])/3])
      for(let j=0;j<3;j++){
        const shade=.91+rand()*.18
        rand() // keep the same deterministic prop placement as Turbo Rally
        for(const n of [j,(j+1)%3,3])out.push(...(n===3?peak:pts[n]),...uv[n],f[10]+offset,0,0,f[0]>>>16,72,0,shade)
      }
    },
    get count(){return count},
    get replaced(){return replaced}
  }
}
