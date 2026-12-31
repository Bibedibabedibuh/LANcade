// Long, shared profiles packed into atlas slots 24–26 and 46–47.
// The four-pixel gutters keep adjacent strips out of the first mip levels.
export const trim={rail:64,cap:67,duct:68,light:69,drain:70}
const bands=[
  [0,384,384,42],[0,426,384,44],[0,470,384,42],
  [768,640,256,32],[768,672,256,32],[768,704,256,32],[768,736,256,32]
]
const coords=bands.map(([x,y,w,h])=>{
  const l=(x+4.5)/1024,r=(x+w-4.5)/1024,t=1-(y+4.5)/1024,b=1-(y+h-4.5)/1024
  // Each pair of vertices is a cross section. U runs along the race line.
  return [l,b,l,t,r,t,r,b]
})
export const trimUV=id=>coords[id-trim.rail]

export function paintTrims(c){
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const dark='#151b28',glint='#fff7e2a8'
  function chamfer(x,y,w,h,col){
    c.fillStyle=col;c.beginPath()
    c.moveTo(x,y+4);c.lineTo(x+4,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-4)
    c.lineTo(x+w-4,y+h);c.lineTo(x,y+h);c.fill()
  }
  function slats(x,y,n,step,h){
    for(let i=0;i<n;i++,x+=step){
      rect(x,y,step-2,h,dark);rect(x,y+h-1,step-2,1,'#bcc4cd')
    }
  }
  bands.forEach(([x,y,w,h],i)=>{
    const width=w-8,height=h-8
    c.save();c.translate(x+4,y+4);c.beginPath();c.rect(0,0,width,height);c.clip()
    rect(0,0,width,height,dark)
    if(i<3){
      const base=['#c2c7c5','#8c6956','#49516a'][i]
      const stripe=['#ca3523','#ffad35','#d33733'][i]
      const light=['#87f1ff','#ffd384','#c7adff'][i]
      for(let u=0;u<width;u+=94){
        chamfer(u+1,2,92,height-7,base)
        rect(u+5,2,88,1,glint);rect(u+1,height-8,86,3,'#15132688')
        if(i===0){
          rect(u+1,15,92,7,stripe);rect(u+1,23,92,2,'#ede7d7')
          chamfer(u+48,5,39,9,'#354658');rect(u+55,8,28,3,light)
        }else if(i===1){
          chamfer(u+5,5,84,21,'#30252a')
          for(let k=0;k<4;k++){
            c.save();c.translate(u+19+k*18,7);c.transform(1,0,-.55,1,0,0)
            rect(0,0,9,17,stripe);c.restore()
          }
          rect(u+54,27,29,2,light)
        }else{
          chamfer(u+4,5,86,20,'#252638')
          slats(u+11,8,7,5,14);rect(u+50,9,34,8,stripe)
          rect(u+50,19,21,2,light)
        }
        for(const v of [5,86]){rect(u+v,25,2,3,dark);rect(u+v,28,2,1,glint)}
      }
    }else{
      for(let u=0;u<width;u+=62){
        if(i===3){
          chamfer(u+1,1,60,22,'#acb8c2')
          rect(u+1,6,60,10,'#e3e3da');rect(u+1,17,60,3,'#818690')
          for(const v of [7,52])rect(u+v,10,3,3,'#4c515f')
        }else if(i===4){
          for(let v=1;v<24;v+=8){
            rect(u,v,62,7,'#818a9b');rect(u,v+1,62,2,'#ece8de');rect(u,v+5,62,2,'#4c5060')
          }
          rect(u,0,6,24,dark);rect(u+1,0,3,24,'#aaaeb9')
        }else if(i===5){
          chamfer(u+2,1,58,22,'#8fa2bb');rect(u+4,5,54,14,'white')
          rect(u+6,10,50,5,'#fffcef')
        }else{
          rect(u,1,62,22,'#7c8799');slats(u+2,4,10,6,17)
        }
      }
    }
    if(i<5)for(let u=10;u<width;u+=62){
      rect(u,0,2,height,'#161c2e94');rect(u+2,1,1,height-2,glint)
      for(const y of [3,height-6]){
        rect(u+5,y,4,4,dark);rect(u+6,y,2,2,glint)
      }
    }
    const shade=c.createLinearGradient(0,0,0,height)
    shade.addColorStop(0,'#00082044');shade.addColorStop(.24,'#fff4d310')
    shade.addColorStop(.55,'#1b142000');shade.addColorStop(1,'#00031688')
    rect(0,0,width,height,shade)
    c.restore()
    for(const side of [0,1]){
      c.drawImage(c.canvas,x+4+side*(width-1),y+4,1,height,x+side*(w-4),y+4,4,height)
    }
    for(const side of [0,1]){
      c.drawImage(c.canvas,x,y+4+side*(height-1),w,1,x,y+side*(h-4),w,4)
    }
  })
}
