import {inflateSync} from 'node:zlib'
import {paintShade} from '../../app/public/funtracks/paint.js'
import {launch} from '../../app/games/funtracks/engine.mjs'
import {writeFileSync} from 'node:fs'

// Offline, headless studio view. Car body and the four wheel meshes use a
// common origin. No course geometry or racing HUD enters the thumbnails.
function run(model){
  return new Promise((resolve,reject)=>{
    const chunks=[],pages=[]
    let tick=0,start,accel,poses
    const stop=launch({models:[model],total:1,track:1,difficulty:1,obstacles:false},frame=>{
      tick++
      if(tick<=190){
        chunks.push(frame.meshes)
        pages.push(frame.pages)
        poses=frame.poses
      }
      const speed=frame.cars[0].speed
      if(speed>0&&!start)start=tick
      if(speed>=60&&!accel)accel=(tick-start+1)*28
      if(tick>400){stop();reject(Error('No acceleration reading'));return}
      if(start&&tick-start===35){
        stop()
        console.log('Model, 0-60 ms, speed after 36 ticks:',model,accel,speed)
        const data=Buffer.concat(chunks),encoded=Buffer.concat(pages),atlas=[],meshes=[]
        for(let i=0;i<encoded.length;){
          const n=encoded.readUInt32LE(i+8)
          atlas.push(inflateSync(encoded.subarray(i+12,i+12+n)))
          i+=12+Math.ceil(n/4)*4
        }
        for(let i=0;i<data.length;){
          const n=data.readInt32LE(i)
          meshes.push(new Int32Array(data.buffer,data.byteOffset+i+4,n))
          i+=4+n*4
        }
        const tris=[]
        for(let part=0;part<5;part++){
          const d=meshes[poses.readInt32LE(part*32)]
          if(!d)continue
          let i=2+3*d[0]
          for(let j=0;j<d[1];j++){
            const code=d[i]&255,len=[0,3,3,0,0,0,0,9,9,0,0,4,4,6,0,5,5,11,11,11,5,11,11,11][code]
            if(len===11&&d[i+10]>=0){
              const points=[0,1,2].map(k=>{
                const v=2+d[i+1+k]*3
                return [d[v],-d[v+1],d[v+2],d[i+4+k*2]/256,d[i+5+k*2]/256]
              })
              tris.push({points,page:d[i+10],part,surface:d[i]>>>16})
            }
            i+=len
          }
        }
        resolve(rasterize(tris,atlas,model))
      }
      return ()=>Buffer.alloc(12,4)
    },reject,0)
  })
}

function rasterize(tris,atlas,model){
  const width=960,height=520
  const depth=new Float32Array(width*height).fill(-Infinity),rgba=Buffer.alloc(width*height*8)
  const project=([x,y,z,u,v])=>{
    const d=.6*x+.8*z
    return [-.8*x+.6*z,.48*d-.877*y,.877*d+.48*y,u,v]
  }
  const pts=tris.flatMap(t=>t.points.map(project))
  const bounds=k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]
  const [l,r]=bounds(0),[t,b]=bounds(1),scale=.93*Math.min(width/(r-l),height/(b-t))
  for(const tri of tris){
    const [a,c,d]=tri.points.map(project).map(([x,y,z,u,v])=>[(x-(l+r)/2)*scale+width/2,(y-b)*scale+height*.96,z,u,v])
    const x1=c[0]-a[0],x2=d[0]-a[0],y1=c[1]-a[1],y2=d[1]-a[1],det=x1*y2-x2*y1
    if(Math.abs(det)<.01)continue
    const dz1=(c[2]-a[2])*scale,dz2=(d[2]-a[2])*scale
    const nx=(y1*dz2-y2*dz1)/det,ny=(dz1*x2-dz2*x1)/det
    const sun=Math.max(0,(.55-.42*nx-.72*ny)/Math.hypot(1,nx,ny))
    const spec=tri.part?0:Math.pow(sun,12)*52
    for(let y=Math.floor(Math.min(a[1],c[1],d[1]));y<=Math.max(a[1],c[1],d[1]);y++){
      for(let x=Math.floor(Math.min(a[0],c[0],d[0]));x<=Math.max(a[0],c[0],d[0]);x++){
        const s=((x-a[0])*y2-(y-a[1])*x2)/det,q=((y-a[1])*x1-(x-a[0])*y1)/det
        if(s<0||q<0||s+q>1)continue
        const at=k=>a[k]+s*(c[k]-a[k])+q*(d[k]-a[k])
        const k=y*width+x,z=at(2)
        if(z<depth[k])continue
        const image=atlas[tri.page]
        const color=4*((at(3)&255)+(at(4)&255)*256)
        if(image[color+3]<32)continue
        depth[k]=z
        for(let j=0;j<3;j++)rgba[4*k+j]=Math.min(255,image[color+j]*(.82+sun*.51)+spec+6+j*2)
        rgba[4*k+3]=255
        // Store a transparent greyscale paint layer below the unpainted view.
        const shade=tri.part||tri.surface===37||tri.surface===17&&model!==6?0:paintShade(model,image[color],image[color+1],image[color+2],at(3)&255,at(4)&255)
        const offset=4*(width*height+k)
        rgba[offset]=Math.min(255,255*shade*(.82+sun*.51))
        rgba[offset+1]=Math.min(255,spec+6)
        rgba[offset+3]=shade?255:0
      }
    }
  }
  return rgba.toString('base64')
}

export async function garage(browser,dir){
  const page=await browser.newPage()
  try{
    for(let i=0;i<11;i++){
      const png=await page.evaluate(raw=>{
        const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
        const hi=make(960,1040),out=make(480,520)
        hi.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(raw),c=>c.charCodeAt(0)),960,1040),0,0)
        out.getContext('2d').drawImage(hi,0,0,480,520)
        return out.toDataURL().split(',')[1]
      },await run(i))
      writeFileSync(dir+'car-'+i+'.png',Buffer.from(png,'base64'))
    }
  }finally{await page.close()}
}
