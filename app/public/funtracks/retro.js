// Index-plane keys shared by the eleven cars, wheels and their sprites.
// These must keep the original paint mask, including exact neutral greys.
const vehicles=new Set([120591259,323188989,2635496425,453129857,4002963399,159350310])
const stone=new Set(['cliff','verge','reef','rock','bank','ice','sand'])
const water=new Set(['ocean','lagoon','water','stream','bay'])
const leaves=new Set(['fir','canopy','grass','palms'])
const road=new Set(['trail','road','side'])
const clamp=x=>Math.min(255,Math.max(0,x+.5))|0

// Each block lies inside one 64px atlas tile. Repaint the two facets of
// the block separately. High contrast lettering keeps its original edges.
function redraw(page,key,role,track){
  const rock=stone.has(role),sea=water.has(role),green=leaves.has(role),lane=road.has(role)
  const city=role==='city',wood=role==='bridge'||role==='post'
  const snow=track===4,asphalt=lane&&(track===2||track===6)
  const size=role==='canopy'?12:rock||sea?8:lane||green||wood?5:3
  const strength=rock?.89:green?.88:sea?.6:lane?.72:.48
  const width=wood?8:size,height=sea||wood?2:size
  let seed=key^track
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return (seed>>>16)/65536
  }
  const sums=new Float32Array(8)
  // Skew successive rows and stagger the diagonals. Clip each sample to
  // its source tile so a road never borrows pixels from a nearby sign.
  const indices=new Int32Array(width*height)
  const sides=new Uint8Array(indices.length)
  for(let tile=0;tile<16;tile++)for(let y=0;y<64;y+=height){
    const shift=city||wood?0:Math.floor(noise()*width)
    for(let x=-shift;x<64+height;x+=width){
      const reversed=noise()<.5
      sums.fill(0)
      const relief=(noise()-.5)*(rock?20:green?22:lane?7:6)
      const glint=(noise()-.5)*(rock?18:green?14:sea?16:6)
      let n=0
      for(let v=0;v<height&&y+v<64;v++)for(let u=0;u<width;u++){
        const col=x+u-(city||wood||sea?0:Math.floor(v*.45))
        if(col<0||col>=64)continue
        const i=4*(((tile>>2)*64+y+v)*256+(tile&3)*64+col)
        if(!page[i+3])continue
        const k=(reversed?width-1-u:u)*height<v*width?0:4
        indices[n]=i
        sides[n++]=k
        sums[k]+=page[i];sums[k+1]+=page[i+1];sums[k+2]+=page[i+2];sums[k+3]++
      }
      if(!n)continue
      for(let k=0;k<=4;k+=4)if(sums[k+3])for(let c=0;c<3;c++)sums[k+c]/=sums[k+3]
      for(let j=0;j<n;j++){
        const i=indices[j],k=sides[j],u=(i>>2)&63,v=((i>>10)&63)-y
        const r=page[i],g=page[i+1],b=page[i+2],l=(r+2*g+b)*.25
        const delta=Math.max(Math.abs(r-sums[k]),Math.abs(g-sums[k+1]),Math.abs(b-sums[k+2]))
        const weight=strength*Math.max(0,1-delta/(rock?190:green?160:lane?114:70))
        const grain=noise()
        const light=Math.min(1,l/38,(255-l)/36)
        let shade=relief+(k?glint:-glint)
        if(sea)shade+=v===0&&glint>5?12:-2
        else if(wood)shade+=v?6:-6
        else if(lane)shade+=(grain-.5)*12+(grain>.969?13:grain<.04?-10:0)
        else if(green)shade+=u%width===v&&glint>1?12:-2
        else if(rock)shade+=v===0&&relief<0?-5:1
        else if(city)shade+=v?-3:3
        if(snow&&l>145&&grain>.982)shade+=22
        // Retain pale lane markings, soften baked black tyre bands, and lift
        // shaded vegetation without pushing it into the bright arcade palette.
        if(asphalt&&track===2&&l<180&&Math.abs(r-b)<16)shade+=(96-l)*.48
        if(lane&&track===0&&r>g*1.14&&g>b*1.12)shade+=(88-l)*.51
        const lift=light*(shade+(city?3:sea?4:lane?11:8))
        const cool=track===6?Math.min(1,l/20,Math.max(0,(142-l)/75)):0
        const chroma=light*((rock||green)?.09:.045)
        page[i]=clamp(r+(sums[k]-r)*weight+lift+(r-l)*chroma)
        page[i+1]=clamp(g+(sums[k+1]-g)*weight+lift+(g-l)*chroma+cool*6)
        page[i+2]=clamp(b+(sums[k+2]-b)*weight+lift+(b-l)*chroma+cool*22+(asphalt?6*light:0))
      }
    }
  }
}

export function retroMaterials(track){
  const pages=[]
  let count=0,replaced=0
  return {
    register(key,role,page){
      // The decoded page is private to this race. Also process unnamed and
      // late-streamed scenery without assigning it a guessed material.
      const scene=!vehicles.has(key)
      pages.push(scene)
      if(!scene)return
      redraw(page,key,role,track)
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
