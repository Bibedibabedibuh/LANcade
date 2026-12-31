// Compact map-specific silhouettes. Every model sits on its own solid
// footprint and uses the existing static material batches.
export function buildLandmarks(m,{box,cyl,decal,plant,hoop}){
  const iron=0x30363c,zinc=0x96a3a6,ivory=0xefe3c9,wood=0xb47c49
  const sides=[-1,1]
  m.features.forEach((key,i)=>{
    const [x,y,w,d]=m.beams[m.beams.length-m.features.length+i]
    const l=x-w/2,f=y+d/2
    box(x,y,.01,w,d,.14,iron)
    switch(key){
      case 'bales':{
        // Stacked woven goods with canvas binding and dyed trim.
        const n=Math.max(2,Math.round(w/.98))
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n,h=j%2?1.27:1.75
          box(u,y,.14,w/n-.035,d-.04,h,j%2?0xdfb07d:0xf8d29a,'weave')
          for(const s of sides){
            box(u+s*w/n*.29,y,.135,.056,d,h+.049,0x62372c)
            box(u,y,h*.54+s*.08,w/n-.01,d-.016,.077,i?0x2d6871:0x9b4435)
          }
          box(u,y,h+.157,w/n*.44,d*.59,.039,j%2?0x387275:0xac4c2b,'weave')
          for(const s of [-1,1])box(u,y+s*d*.202,h+.2,w/n*.37,.044,.023,ivory)
          box(u,y,h+.201,w/n*.23,w/n*.23,.032,0xf5c17a,'carving',.785)
          for(const s of sides){
            box(u+s*w/n*.29,y+d*.31,h+.185,.123,.19,.035,0xcca55d)
            box(u+s*w/n*.29,y+d*.31,h+.223,.059,.093,.01,iron)
          }
        }
        break
      }
      case 'planter':
        box(x,y,.14,w,d,1.04,ivory,10)
        box(x,y,1.18,w+.03,d+.03,.17,0xe1b789,0)
        box(x,y,1.35,w-.22,d-.22,.035,0x52351c)
        for(let j=-1;j<=1;j++){
          const u=x+j*w*.305,v=y+j*d*.295
          decal(u,v,1.42+.04*j,1.46,1.46,18)
          for(let n=0;n<6;n++)cyl(u+.32*Math.sin(n),v+.27*Math.cos(n),1.51,.16,.16,.059,n%2?0xfcc074:0xc5482c,'bloom')
        }
        break
      case 'wine':{
        box(x,y,.15,w,d,1.02,0xc4986f,'slats')
        const n=Math.max(2,Math.floor(w/.96)),r=Math.min(w/n,d)*.93
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          cyl(u,y,1.16,r,r,.71,j%2?0xe4bc97:0xf5dfb6,'slats')
          for(const z of [1.23,1.78])cyl(u,y,z,r+.035,r+.035,.08,0x655341,'sheet')
          cyl(u,y,1.874,r*.89,r*.89,.024,0xffebc8,'cooperage',Math.PI/2+.24*Math.sin(j*2.7+i))
          hoop(u,y,1.902,r*.96,0x423e37)
          cyl(u+r*.31,y,1.903,.113,.113,.036,0x693123)
        }
        break
      }
      case 'power':{
        const wide=w>d,n=Math.max(2,Math.round(Math.max(w,d)/1.3))
        box(x,y,.15,w,d,1.65,0xa7b8b8,4)
        box(x,y,.4,w+.03,d+.03,.2,0xec9735)
        for(let j=0;j<n;j++){
          const offset=(j+.5)/n-.5,u=x+(wide?w*offset:0),v=y+(wide?0:d*offset)
          const r=Math.min(wide?w/n:d/n,wide?d:w)*.8
          cyl(u,v,1.807,r,r,.07,0xf2f9ff,'fan')
          for(let k=0;k<3;k++)box(u,v,1.89+k*.012,r*.91,.027,.011,iron,-1,k*Math.PI/3)
          cyl(u,v,1.93,r*.24,r*.24,.051,0xe4ac4b,'sheet')
          for(const s of sides)box(u+r*.53*s,v,1.806,.048,r,.065,0x73cdd9,-3)
        }
        break
      }
      case 'idol':{
        const size=Math.min(w,d)
        for(let j=0;j<3;j++)box(x,y,.15+j*.24,w-j*.19,d-j*.19,.237,0xb4bb84,8)
        box(x,y,.86,w*.61,d*.61,.94,0xcccba1,8)
        box(x,y,1.78,w*.76,d*.76,.22,0x98a169,8)
        box(x,y,2.01,size*.47,size*.47,.075,0xf9dc98,'carving',.785)
        box(x,y,2.09,size*.31,size*.31,.076,0xfff0ce,'carving')
        cyl(x,y,2.17,size*.19,size*.19,.074,0x8be4c1,'basin')
        hoop(x,y,2.249,size*.19,0xfad477)
        for(const s of sides)decal(x+s*w*.23,y+s*d*.28,2.025,size*.65,size*.65,18)
        break
      }
      case 'cargo':{
        const tint=m.name==='Freight'?0x9b4732:0x416978
        box(x,y,.15,w,d,1.48,tint,4)
        for(let j=.1;j<w;j+=.26)box(l+j,y,.19,.055,d+.02,1.48,tint,'sheet')
        for(const s of sides){
          box(x,y+s*d*.45,1.65,w,.08,.062,zinc)
          box(x+s*w*.37,y,.14,.12,d+.06,1.6,0xf2aa41,'weave')
        }
        // A small shipping slip and raised twist locks leave the ribs visible.
        const label=x+w*.2
        box(label,y,1.682,Math.min(w*.23,1.2),d*.32,.035,0xffffff,'freight')
        for(const side of sides){
          box(x+w*.37*side,y+d*.17,1.75,.22,.33,.06,zinc,'sheet')
          box(x+w*.37*side,y+d*.17,1.814,.139,.174,.011,iron)
          for(const end of sides){
            const u=x+side*(w/2-.157),v=y+end*(d/2-.161)
            box(u,v,1.677,.295,.277,.097,zinc)
            box(u,v,1.775,.139,.091,.012,iron)
          }
        }
        for(let j=0;j<3;j++)box(x-w*.23,y+(j-1)*.142,1.68,w*(j===1?.146:.104),.075,.031,0xe6cc94)
        break
      }
      case 'files':{
        const n=Math.max(2,Math.round(w/.82))
        box(x,y,.15,w,d,1.29,0xbfcbd0,'sheet')
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          for(let t=0;t<3;t++){
            box(u,f,.19+t*.41,w/n-.053,.029,.383,0x6a8297,'sheet')
            box(u,f+.022,.36+t*.41,.24,.05,.074,ivory)
          }
          if(j===0)plant(u,y,1.44)
          else for(let t=0;t<3;t++){
            box(u+(t-1)*.172,y,1.44,.15,.57,.45,[0x884735,0x346281,0xddae6b][(t+j)%3],'weave')
            box(u+(t-1)*.172,y+.12,1.894,.115,.13,.01,ivory)
          }
          if(j===1||j===n-1)box(u,y-d*.25,1.45,.54,.67,.023,ivory,'invoice',.24*Math.sin(j*2))
        }
        break
      }
      case 'fruit':{
        box(x,y,.15,w,d,.93,wood,13)
        const n=Math.max(2,Math.round(w/1.1))
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          box(u,y,1.08,w/n-.02,d,.21,0xffdfad,'slats')
          box(u,y,1.29,w/n-.12,d-.14,.035,0x945f39,'slats')
          const r=Math.min(w/n*.259,d*.18)
          for(let h=0;h<3;h++)for(let v=0;v<5;v++){
            const phase=v*13+h*7+j
            const X=u+(h-1)*w/n*.28+.028*Math.sin(phase),Y=y+(v-2)*d*.177+.034*Math.cos(phase)
            const tint=[0xffad27,0xe33d22,0x98c84b][j%3]
            cyl(X,Y,1.32,r,r,.11+.028*Math.sin(phase),tint,'citrus',phase)
          }
        }
        break
      }
      case 'cases':{
        box(x,y,.15,w,d,.61,zinc,4)
        const n=Math.max(2,Math.round(w/.8))
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n,h=(j%3)*.125+.59
          box(u,y,.76,w/n-.047,d-.12,h,[0xe86639,0x3866a8,0x82a691][j%3],'hide')
          for(const s of sides)box(u+s*w/n*.27,y,.764,.046,d-.09,h+.021,iron)
          box(u,y,.79+h,w/n*.29,.11,.08,iron)
          for(const s of sides)box(u+s*w/n*.27,y-.32,.79+h,.12,.15,.03,zinc)
          box(u,y+.24,.79+h,.203,.39,.014,ivory,'freight',j%2?-.31:.23)
        }
        break
      }
      case 'books':
        box(x,y,.15,w,d,1.59,wood,13)
        for(let j=0;j<2;j++){
          box(x,f,.22+j*.69,w-.12,.04,.64,0x3c271c)
          for(let k=.19;k<w-.12;k+=.153)box(l+k,f+.034,.24+j*.69,.131,.084,.44+.12*Math.sin(k*17),[0x884735,0x374634,0xb29969][Math.floor(k*10)%3])
        }
        box(x,y,1.74,w+.04,d+.04,.08,0xce9667,'slats')
        plant(x-w*.27,y,1.82)
        box(x+w*.16,y,1.83,.79,.96,.085,0x405e4e,'weave',-.12)
        box(x+w*.16,y,1.92,.72,.92,.075,ivory,-1,.3)
        box(x+w*.16,y,2,.75,.95,.032,0xffffff,'binding',.3)
        box(x-.17,y+.12,1.83,.58,.77,.018,ivory,'invoice',-.24)
        break
    }
  })
}
