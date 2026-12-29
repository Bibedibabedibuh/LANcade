// Compact map-specific silhouettes. Every model sits on its own solid
// footprint and uses the existing static material batches.
export function buildLandmarks(m,{box,cyl,decal,plant}){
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
          box(u,y,.14,w/n-.035,d-.04,h,0xf2bc84,3)
          for(const s of sides){
            box(u+s*w/n*.29,y,.135,.056,d,h+.049,0x62372c)
            box(u,y,h*.54+s*.08,w/n-.01,d-.016,.077,i?0x2d6871:0x9b4435)
          }
          box(u,y,h+.157,w/n*.41,d*.55,.039,0xb75536)
          for(let t=-1;t<=1;t++)box(u,y+t*d*.18,h+.2,w/n*.36,.046,.026,ivory)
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
          for(let n=0;n<6;n++)cyl(u+.32*Math.sin(n),v+.27*Math.cos(n),1.51,.115,.115,.076,n%2?0xfcc074:0xc5482c)
        }
        break
      case 'wine':{
        box(x,y,.15,w,d,1.02,0xc08959,13)
        const n=Math.max(2,Math.floor(w/.96)),r=Math.min(w/n,d)*.93
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          cyl(u,y,1.16,r,r,.71,0xffd69a,13)
          for(const z of [1.23,1.78])cyl(u,y,z,r+.035,r+.035,.08,iron)
          cyl(u,y,1.874,r*.83,r*.83,.018,0xbc8c61,13)
          cyl(u+.14,y,1.894,.12,.12,.044,0x763933)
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
          cyl(u,v,1.807,r,r,.07,iron)
          for(let k=0;k<6;k++)box(u,v,1.89,r*.91,.061,.034,zinc,-1,k*Math.PI/6)
          cyl(u,v,1.94,r*.29,r*.29,.051,0xe4ac4b)
          for(const s of sides)box(u+r*.43*s,v,1.806,.048,r,.065,0x73cdd9,-3)
        }
        break
      }
      case 'idol':{
        const size=Math.min(w,d)
        for(let j=0;j<3;j++)box(x,y,.15+j*.24,w-j*.19,d-j*.19,.237,0xb4bb84,8)
        box(x,y,.86,w*.61,d*.61,.94,0xcccba1,8)
        box(x,y,1.78,w*.76,d*.76,.22,0x98a169,8)
        for(let j=0;j<3;j++)box(x,y,2+j*.061,size*(.47-.12*j),size*(.47-.12*j),.06,j%2?iron:0xc89b48,-1,.785)
        for(const s of sides)decal(x+s*w*.23,y+s*d*.28,2.025,size*.65,size*.65,18)
        break
      }
      case 'cargo':{
        const tint=m.name==='Freight'?0x9b4732:0x416978
        box(x,y,.15,w,d,1.48,tint,4)
        for(let j=.1;j<w;j+=.26)box(l+j,y,.19,.055,d+.02,1.48,tint)
        for(const s of sides){
          box(x,y+s*d*.45,1.65,w,.08,.062,zinc)
          box(x+s*w*.37,y,.14,.12,d+.06,1.6,0xc6872d)
        }
        // A small shipping slip and raised twist locks leave the ribs visible.
        const label=x+w*.2
        box(label,y,1.682,w*.23,d*.32,.035,ivory)
        for(let j=0;j<7;j++)box(label+(j-3)*w*.025,y,1.722,j%3?.021:.051,d*.18,.012,iron)
        for(const side of sides){
          box(x+w*.37*side,y,1.679,.104,d+.02,.055,0xc6872d)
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
        box(x,y,.15,w,d,1.29,0xa1a9ad)
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          for(let t=0;t<3;t++){
            box(u,f,.19+t*.41,w/n-.053,.029,.383,0x536273)
            box(u,f+.022,.36+t*.41,.24,.05,.074,ivory)
          }
          if(j===0)plant(u,y,1.44)
          else for(let t=0;t<3;t++){
            box(u+(t-1)*.172,y,1.44,.15,.57,.45,[0x53342e,0x23485e,0xc39c5d][(t+j)%3])
            box(u+(t-1)*.172,y+.12,1.894,.115,.13,.01,ivory)
          }
        }
        break
      }
      case 'fruit':{
        box(x,y,.15,w,d,.93,wood,13)
        const n=Math.max(2,Math.round(w/1.1))
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n
          box(u,y,1.08,w/n-.02,d,.21,0xc89055)
          box(u,y,1.29,w/n-.12,d-.14,.035,0x613520)
          for(let h=0;h<4;h++)for(let v=0;v<5;v++)
            cyl(u+(h-1.5)*w/n*.2,y+(v-2)*d*.157,1.32,.154,.166,.14+.045*((h+v)%2),[0xeaa22e,0xc34024,0x8db240][j%3])
        }
        break
      }
      case 'cases':{
        box(x,y,.15,w,d,.61,zinc,4)
        const n=Math.max(2,Math.round(w/.8))
        for(let j=0;j<n;j++){
          const u=l+w*(j+.5)/n,h=(j%3)*.125+.59
          box(u,y,.76,w/n-.047,d-.12,h,[0x99432e,0x203955,0x597261][j%3])
          for(const s of sides)box(u+s*w/n*.27,y,.764,.046,d-.09,h+.021,iron)
          box(u,y,.79+h,w/n*.29,.11,.08,iron)
          box(u,y+.19,.79+h,.097,.25,.014,ivory,-1,.23)
        }
        break
      }
      case 'books':
        box(x,y,.15,w,d,1.59,wood,13)
        for(let j=0;j<2;j++){
          box(x,f,.22+j*.69,w-.12,.04,.64,0x3c271c)
          for(let k=.19;k<w-.12;k+=.153)box(l+k,f+.034,.24+j*.69,.131,.084,.44+.12*Math.sin(k*17),[0x884735,0x374634,0xb29969][Math.floor(k*10)%3])
        }
        box(x,y,1.74,w+.04,d+.04,.08,0xebbf8d,13)
        plant(x-w*.27,y,1.82)
        box(x+w*.16,y,1.83,.56,.67,.085,0x923f2e,-1,.3)
        box(x+w*.16,y,1.92,.36,.15,.01,ivory,-1,.3)
        break
    }
  })
}
