import * as T from '../triggerfriends/three.module.min.js'
import {trim,trimUV,paintTrims} from './trim.js'
import {finish} from './materials.js'
import {skyline as landscapeSky} from './skylines.js'
import {mix} from './rules.js'
export const liveries=['#ed3824','#00a6c8','#f39d15','#51bf97','#5666ce','#f46283','#f4bd00','#3687ae','#fa712f','#72b734','#7355bf','#b72d43']
export const number=i=>String(i+1).padStart(2,'0')
export function paint(draw,w=128,h=128){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d',{willReadFrequently:true}),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.NearestFilter
  map.minFilter=T.LinearMipmapLinearFilter
  return map
}

// 8 by 8 padded cells. Road, architecture, craft and route signs share one sampler.
export const tile={plain:0,deck:1,steelDeck:2,ceramicDeck:3,grid:4,curb:5,check:7,
  metal:8,bulkhead:9,office:10,factory:11,heat:12,reactor:13,vents:14,glass:15,
  kest:16,volta:17,iron:18,vf:19,jump:20,duck:21,stop:22,fork:23,
  spire:27,tube:28,jacket:29,stripe:30,grate:31,number:32,
  window:44,roof:45,station:48,furnace:51,conduit:52,ventLight:53,nacelle:54,canopy:55,blade:56,
  drive:57,edge:58,flash:59,band:60,arrowhead:61,crest:62,vector:63}
export function atlas(){
  return paint(c=>{
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    const line=(pts,col)=>{c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill()}
    const label=(txt,x,y,size,width,col='#fff8e4')=>{
      c.font='italic 1000 '+size+'px Arial';c.fillStyle=col;c.textAlign='center';c.fillText(txt,x,y,width)
    }
    const panel=(x,y,w,h,body)=>{
      rect(x,y,w,h,'#10151ccb');rect(x+1,y+1,w-2,h-2,body);rect(x+1,y+1,w-2,1,'#fff7dd90')
      rect(x+1,y+1,1,h-2,'#fff7dd59')
      rect(x+w-4,y+3,2,2,'#1b1b1e99');rect(x+2,y+h-5,2,2,'#121820aa')
    }
    for(let i=0;i<=tile.vector;i++){
      if(i>=24&&i<=26||i===46||i===47)continue
      const tx=(i%8)*128,ty=(i>>3)*128
      c.save();c.translate(tx+4,ty+4);c.beginPath();c.rect(0,0,120,120);c.clip()
      rect(0,0,120,120,'white')
      if(i===tile.drive){
        rect(0,0,120,120,'#11121a')
        for(const x of [3,32,87,115])rect(x,0,2,120,'#8f9192')
        for(const x of [8,90])for(let y=0;y<120;y+=8){
          rect(x,y,21,5,'#515362');rect(x+1,y,19,1,'#a4a5a7')
        }
        for(const y of [5,55,95]){
          panel(37,y,46,22,'#555766')
          for(let k=0;k<6;k++)rect(40+k*7,y+4,4,14,'#171725')
        }
        for(const x of [42,71])rect(x,22,6,79,'#898984')
        rect(31,35,58,14,'#15141c')
        for(let x=32;x<81;x+=12)line([[x,47],[x+6,37],[x+12,37],[x+6,47]],'#ffba19')
      }else if(i===tile.vector){
        line([[0,0],[34,0],[99,120],[58,120]],'#232436')
        line([[46,0],[55,0],[120,120],[111,120]],'#232436')
        rect(0,104,120,16,'#141526')
        for(let x=3;x<118;x+=12)rect(x,105,6,12,'#fbedd5')
      }else if(i===tile.edge){
        line([[0,40],[120,109],[120,120],[0,120]],'#101222')
        line([[0,25],[120,94],[120,101],[0,32]],'#202535')
        rect(0,0,120,3,'#222331')
      }else if(i===tile.crest){
        line([[10,7],[110,7],[110,74],[60,114],[10,74]],'#151c2d')
        for(const y of [16,36,56])line([[23,y],[60,y+16],[97,y],[97,y+12],[60,y+30],[23,y+12]],'#fbf9ec')
      }else if(i===tile.flash){
        line([[0,0],[120,0],[120,95],[0,117]],'#14162a')
        label('V∕F',58,82,82,98)
        rect(18,88,84,5,'#fff8e4')
      }else if(i===tile.band){
        rect(0,0,120,5,'#20202b');rect(0,115,120,5,'#20202b')
        for(const x of [3,111])rect(x,0,5,120,'#333643')
      }else if(i===tile.arrowhead){
        line([[0,0],[120,46],[120,75],[0,44]],'#141528')
        line([[0,48],[120,79],[120,82],[0,51]],'#141528')
        rect(0,106,120,1,'#1b2234')
        c.save();c.transform(1,.32,0,1,0,0)
        label('VOLTA',58,38,25,103);c.restore()
      }else if(i===tile.nacelle){
        rect(0,0,120,120,'#ececeb')
        for(const y of [15,39,103]){
          rect(0,y,120,1,'#56585e');rect(0,y+1,120,1,'#faf9ef')
        }
        for(const x of [26,86]){
          line([[x,103],[x+5,103],[x+12,39],[x+3,39]],'#202838')
          line([[x+7,103],[x+8,103],[x+15,39],[x+13,39]],'#797e81')
          for(let j=0;j<4;j++)rect(x+5,49+j*4,5,1,'#e6e9df')
        }
        rect(0,108,120,6,'#303847');rect(0,115,120,2,'#616979')
      }else if(i===tile.canopy){
        const g=c.createLinearGradient(0,0,120,0)
        for(const [a,tint] of [[0,'#000508'],[.11,'#172a46'],[.43,'#aad9f5'],[.76,'#233c55'],[1,'#070d1d']])g.addColorStop(a,tint)
        c.fillStyle=g;c.fillRect(0,0,120,120)
        for(const x of [7,110])rect(x,6,2,108,'#72eeff')
        line([[10,21],[70,55],[90,69],[11,28]],'#edfaff7d')
        rect(0,64,120,4,'#0c1826');rect(0,18,120,3,'#0c1826');rect(0,22,120,1,'#abd4ed')
      }else if(i===tile.blade){
        rect(0,0,120,120,'#ecece0')
        for(const x of [22,85])line([[x,5],[x+9,5],[x+16,114],[x+12,114]],'#30313a')
        rect(0,8,120,3,'#42454f')
        for(const x of [0,116])rect(x,0,4,120,'#a1a1a3')
      }else if(i>=1&&i<=4){
        // Asphalt, heat-treated steel and ceramic armour. Keep joints parallel
        // to the lanes and avoid marking a decorative line as a gap.
        const bases=['','#737781','#796b64','#505867','#555966']
        const trim=['','#b4c6cf','#dda255','#7f9bbb']
        rect(0,0,120,120,bases[i])
        if(i!==4){
          const wash=c.createLinearGradient(0,0,120,0)
          for(const [x,a] of [[0,'#1013228a'],[.12,'#191a2233'],[.32,'#25263324'],
            [.48,'#ede6d610'],[.75,'#1c1c2826'],[1,'#1013228a']])wash.addColorStop(x,a)
          rect(0,0,120,120,wash)
          for(let k=0;k<215;k++){
            const v=mix(i,k)
            rect(v%120,(v>>>8)%120,1,6+(v>>>14)%39,v&32?'#29223215':'#f1e7cf14')
          }
          if(i===1){
            for(const x of [13,103]){
              rect(x,0,3,120,'#484957')
              rect(x,8,2,85,'#c7c7ba')
            }
            rect(45,99,29,1,'#464853')
            for(let x=45;x<72;x+=4)rect(x,102,2,3,'#c5c6b7')
          }else if(i===2){
            for(const x of [16,97]){
              rect(x,0,7,120,'#3e3839')
              for(let y=0;y<120;y+=8)rect(x+1,y,5,5,'#625952')
            }
            for(const y of [5,64]){
              rect(24,y,72,1,'#3b3535');rect(24,y+1,72,1,'#ab9d87')
              for(const x of [26,91])rect(x,y+3,3,2,'#443f43')
            }
          }else{
            for(const x of [14,106]){
              const d=x<60?1:-1
              line([[x,0],[x,37],[x+d*9,45],[x+d*9,76],[x,84],[x,120],[x+d*2,120],
                [x+d*2,84],[x+d*11,76],[x+d*11,45],[x+d*2,37],[x+d*2,0]],'#202736')
              rect(x,4,d*3,23,'#899ab0')
            }
            rect(40,0,40,120,'#63728944')
          }
        }
        for(const x of [3,110]){
          rect(x,0,7,120,'#272530')
          rect(x,0,1,120,'#d7c9ad')
          for(let y=1;y<120;y+=10)rect(x+2,y,4,7,'#131622')
          if(i!==4)rect(x+2,91,4,26,trim[i])
        }
        rect(0,0,120,2,'#1a1b29');rect(0,2,120,1,'#b3b0ae')
        if(i===4)for(let x=14;x<102;x+=32)for(let y=1;y<120;y+=30){
          panel(x,y,28,28,'#45404b');rect(x+3,y+3,22,22,'#1c1c24')
          for(let r=4;r<24;r+=4)rect(x+r,y+3,1,22,'#63616a')
        }
        for(let k=0;k<8;k++)rect(36+k*6,110,4,3,k%3?'#3e3542':'#efe1c0')
      }else if(i===5||i===30||i===7||i===46){
        rect(0,0,120,120,'#24212a')
        for(let y=-120;y<240;y+=i===7?30:40){
          if(i===7)for(let x=0;x<120;x+=30){if((x+y)%60===0)rect(x,y,30,30,'#eee8cd')}
          else line([[0,y],[120,y-60],[120,y-39],[0,y+21]],i===5?'#e4d9b8':i===46?'#f3432a':'#ffc442')
        }
        rect(0,0,4,120,'#2d2930');rect(116,0,4,120,'#2d2930')
      }else if(i===6||i===8||i===9||i===14||i===28||i===31||i===45||i===47){
        rect(0,0,120,120,'#686873')
        if(i===6){panel(0,0,120,120,finish.concrete);rect(4,4,112,22,'#292632');rect(4,26,112,3,'#9babb0')}
        if(i===6){
          for(let k=0;k<6;k++){
            const x=12+17*k
            rect(x,42,3,7,'#555452');rect(x+1,49,2,12+mix(1,k)%42,'#4e493d38')
          }
          for(const x of [3,110]){
            rect(x,32,6,84,'#676762');rect(x,34,2,80,'#f3edde')
            rect(x+2,34,2,80,'#a9aca6')
          }
          rect(8,93,26,10,'#87877d');rect(10,95,10,2,'#dedace')
        }
        if(i===9)for(let x=0;x<120;x+=40){panel(x,0,39,120,'#949097');rect(x+6,3,7,114,'#413d47')}
        if(i===8||i===45){
          panel(0,0,120,120,i===8?'#d8d0bb':'#494751')
          for(const y of [10,107])rect(0,y,120,3,'#211d302a')
          if(i===8)for(let k=0;k<4;k++){
            const x=70+9*k
            rect(x,24,7,67,'#a6a69e');rect(x,24,2,67,'#faf1dc');rect(x+5,24,2,67,'#676970')
          }
          if(i===8){panel(14,79,31,24,'#76777c');rect(17,81,18,4,'#272837');rect(14,20,41,5,'#ece9da')}
        }
        if(i===28)for(let y=0;y<120;y+=24){rect(0,y,120,21,'#aa9f90');rect(0,y+4,120,6,'#eee6cc');rect(0,y+18,120,5,'#34303a')}
        if([14,31,47].includes(i)){
          for(let y=0;y<120;y+=i===14?15:6){
            rect(0,y,120,5,'#171925');rect(0,y,120,1,'#bab9af')
          }
          if(i===47)for(let x=0;x<120;x+=8)rect(x,0,2,120,'#a69b88')
        }
      }else if(i>=10&&i<=13||i===44){
        rect(0,0,120,120,['#848994',finish.oxide,'#522729','#384159'][i-10]||'#444b57')
        for(let y=2;y<120;y+=i===44?12:20){
          rect(0,y,120,10,'#20202b');rect(0,y+10,120,1,'#898a83')
          for(let x=2;x<120;x+=10){
            const lit=mix(x,y)%6===0
            rect(x,y+3,8,6,i===10?(lit?'#ffde97':'#303a48'):i===13?(lit?'#ff4527':'#2a3044'):lit?'#ffb04d':'#472c2e')
          }
        }
        for(const x of [0,55,111]){rect(x,0,9,120,'#18131d99');rect(x,0,5,120,i===10?'#909699':i===13?'#45506a':'#755852')}
        if(i===11||i===12){
          for(let k=0;k<28;k++)rect(mix(5,k)%120,k%6*20,2+k%4,8+mix(6,k)%37,'#bc5c223f')
          rect(20,0,12,120,'#40272b');rect(24,0,5,120,'#c96836')}
      }else if(i===15){
        rect(0,0,120,120,'#1d3345')
        line([[0,112],[0,61],[120,0],[120,21]],'#4e7a89')
        line([[0,45],[0,38],[71,0],[80,0]],'#c5e1d7')
      }else if(i===tile.furnace||i===tile.ventLight){
        // Recessed furnace doors and narrow reactor slits share the opaque atlas.
        const hot=i===tile.furnace
        rect(0,0,120,120,'#151826')
        for(let x=3;x<120;x+=40){
          const g=c.createLinearGradient(0,8,0,113)
          const ramps=hot?['#321e25','#ee481b','#fff5a8','#ff8d24','#691d1e']:
            ['#241828','#701823','#ff4026','#d41922','#331829']
          ramps.forEach((v,k)=>g.addColorStop(k/4,v))
          rect(x,7,33,106,g)
          for(let k=0;k<4;k++)rect(x,10+k*27,33,hot?4:11,'#211821')
          rect(x+23,4,4,112,'#261e29')
          rect(x+27,10,1,100,hot?'#ff9941':'#a43533')
        }
      }else if(i===tile.conduit){
        const g=c.createLinearGradient(0,0,0,120)
        ;['#1b2130','#525669','#91928b','#434b56','#1d2332','#101424'].forEach((v,k)=>g.addColorStop(k/5,v))
        rect(0,0,120,120,g)
        for(const x of [3,93]){
          rect(x,0,11,120,'#171a25');rect(x+3,0,5,120,'#777772')
        }
        rect(0,29,120,3,'#deb67c')
      }else if(i>=16&&i<=23||i>=48){
        const dark='#101522',paper='#fffdf2'
        rect(0,0,120,120,['#d82512','#083f54','#eabb23',dark,'#ffda29','#2ce4f2','#ce1916','#282735'][i-16]||dark)
        if(i===tile.fork){
          // Two independently lit portal faces in the same padded atlas tile.
          for(const s of [-1,1]){
            c.save()
            c.translate(0,s<0?0:64);c.scale(1,56/120)
            const tint=s<0?'#62ebff':'#ffaf49'
            rect(0,0,120,120,tint)
            rect(0,108,120,12,dark)
            label(s<0?'A':'B',s<0?79:39,92,101,43,dark)
            if(s<0){
              line([[8,26],[28,14],[48,26],[45,72],[28,97],[11,72]],dark)
              line([[14,35],[28,26],[42,35],[39,65],[28,84],[17,65]],tint)
              line([[17,52],[27,32],[27,44],[38,44],[38,60],[27,60],[27,72]],dark)
            }else{
              line([[68,76],[89,10],[110,76]],dark)
              rect(87,35,4,22,tint);rect(87,61,4,8,tint)
              rect(64,80,48,25,dark)
              for(const x of [70,84])line([[x,83],[x+10,83],[x+17,92],[x+10,101],[x,101],[x+7,92]],'#52ff89')
            }
            c.restore()
          }
        }else if(i===22){
          for(let j=0;j<4;j++){
            rect(0,0,120,4,'#841727');rect(38,5,44,2,'#ff7b55')
            c.translate(120,0);c.rotate(Math.PI/2)
          }
          for(let j=0;j<2;j++){line([[7,20],[20,7],[113,100],[100,113]],paper);c.translate(120,0);c.rotate(Math.PI/2)}
        }else if(i===20||i===21){
          if(i===21){c.translate(0,120);c.scale(1,-1)}
          for(const x of [3,112]){
            rect(x,6,5,23,dark);rect(x,91,5,23,dark)
            for(let k=0;k<4;k++)rect(x,38+k*13,5,6,'#fffada')
          }
          rect(19,5,82,3,'#ffffffaa');rect(28,110,64,3,dark)
          for(const x of [30,90])line([[x-25,99],[x-25,55],[x,13],[x+25,55],[x+25,99],[x,57]],dark)
        }else if(i>=48){
          label(['M // 01','F // 02','X // 03'][i-48],60,79,66,106,['#e8e5ce','#ffb538','#fa482a'][i-48])
        }else{
          const col=i===18?dark:paper
          rect(3,5,114,4,col);rect(3,111,114,4,col)
          label(['KEST','VOLTA','IRON','V/F  95','','','','SPLIT  Y'][i-16],68,85,69,90,col)
          if(i===17)line([[3,32],[17,32],[9,57],[21,57],[3,88],[9,65],[1,65]],col)
          else if(i===18){
            rect(4,38,16,8,col);rect(9,43,6,36,col);rect(4,74,16,8,col)
          }else for(let y=0;y<3;y++)line([[4,38+y*21],[21,26+y*21],[21,42+y*21],[4,54+y*21]],col)
          rect(22,91,92,3,col)
        }
      }else if(i===tile.spire){
        rect(0,0,120,120,'#253142')
        for(let y=0;y<120;y+=15){
          rect(0,y,120,4,'#959e9f');rect(0,y+4,120,2,'#111728')
          for(let x=0;x<120;x+=10){
            rect(x,y+7,1,8,'#0e1520')
            if(mix(y,x)%5===0)rect(x+1,y+7,8,5,'#f9d899')
          }
        }
        for(const x of [1,106])rect(x,0,12,120,'#c6c7bc')
        rect(11,0,5,120,'#d34633')
      }else if(i===tile.jacket){
        rect(0,0,120,120,'#313440')
        for(const x of [2,61]){
          panel(x,2,56,116,'#92837b')
          rect(x+7,0,8,120,'#42383c')
          rect(x+22,0,29,120,'#b1a69a')
          for(let y=6;y<120;y+=12)rect(x+28,y,18,6,'#514953')
        }
        for(const y of [7,98])rect(0,y,120,12,'#632e26')
      }else if(i>=32&&i<44){
        rect(0,0,120,120,'#eee9d9');rect(0,0,120,8,'#202332')
        label(number(i-32),56,97,102,100,'#131625');rect(0,107,120,13,'#dc3520')
      }
      // Surface seams and wear share the relief map. Reserve centre
      // contrast for lane cues and keep all game symbols unmodified.
      if(i>=1&&i<=3){
        rect(0,2,120,2,'#0c132955');rect(0,4,120,1,'#eee8df59')
        for(const x of [7,101]){
          rect(x,8,12,23,'#12182c5c');rect(x+1,9,10,21,'#a6a6af47')
          for(let v=12;v<27;v+=3)rect(x+2,v,8,1,'#1519318f')
          for(const y of [42,88])rect(x+4,y,3,12,'#dadcd836')
        }
        for(let n=0;n<84;n++){
          const v=mix(i,n)
          rect((n%2?34:80)+v%11,(v>>9)&127,1,3+v%12,n%3?'#1a162215':'#eefaff1a')
        }
      }else if([10,11,13,15,27,44].includes(i)){
        for(const x of [1,59,117]){
          rect(x,0,3,120,'#0e122885');rect(x,0,1,120,'#e1effa88')
        }
        for(const y of [1,61]){
          rect(0,y,120,5,'#0d16284c');rect(0,y,120,1,'#e8ffff6b')
          for(let n=0;n<6;n++)rect(5+n*19,y+6,10,2,n%3===0?'#ffe9c780':'#b3ecfe30')
        }
      }else if([8,9,28,29,45,51,52].includes(i)){
        for(const x of [4,111])for(const y of [6,56,109]){
          rect(x,y,5,5,'#101620ab');rect(x+1,y+1,3,2,'#f8f6e96e')
        }
        if(i===51||i===29)for(let k=0;k<36;k++)rect(mix(i,k)%120,1,2,5+mix(k,i)%60,'#4e170c35')
      }
      // Bake contact shading into recesses only. Never shade signs or numbers.
      const recess=(x,y,w,depth)=>{
        const wash=c.createLinearGradient(0,y,0,y+depth)
        wash.addColorStop(0,'#14152150');wash.addColorStop(1,'#14152100')
        rect(x,y,w,depth,wash)
      }
      if(i>=1&&i<=3)recess(15,3,90,7)
      if(i===2)recess(32,53,56,6)
      if(i===6){recess(3,31,114,12);recess(3,118,114,-12)}
      if(i===8||i===9||i===31)recess(0,120,120,-20)
      if(i===tile.jacket||i===tile.spire)recess(0,0,120,12)
      if(i&&i<32&&(i<16||i>=24)){
        for(let j=0;j<2800;j++){
          const v=mix(i,j)
          rect(v%120,(v>>10&1023)%120,1+(v>>22&1),1+(v>>16&3),v&128?'#160e2114':'#fffad910')
        }
        if(i<=14){
          const g=c.createLinearGradient(0,0,120,0)
          g.addColorStop(0,'#1b112774');g.addColorStop(.14,'#20192908');g.addColorStop(.86,'#20192908');g.addColorStop(1,'#1b112770')
          rect(0,0,120,120,g)
        }
      }
      c.restore()
      // Extend border texels through the gutter before mipmap generation.
      for(const x of [0,1])c.drawImage(c.canvas,tx+4+x*119,ty+4,1,120,tx+x*124,ty+4,4,120)
      for(const y of [0,1])c.drawImage(c.canvas,tx,ty+4+y*119,128,1,tx,ty+y*124,128,4)
    }
    paintTrims(c)
    terrainTiles(c)
    // A restrained 5-bit palette. Bake the pattern into the materials only.
    // The HUD and the route signs remain at full colour.
    const texture=c.getImageData(0,0,1024,256),data=texture.data
    const order=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
    for(let y=0;y<256;y++)for(let x=y<128?128:0;x<1024;x++){
      const n=(y*1024+x)*4,offset=order[(y&3)*4+(x&3)]>>1
      for(let k=n;k<n+3;k++)data[k]=Math.min(255,data[k]+offset)&~7
    }
    c.putImageData(texture,0,0)
  },1024,1024)
}
// The old single rail tile is unused since the switch to trim sheets.
// Four 56px squares with separate mip gutters keep the atlas at 1024².
export const natural={ice:71,rock:72,leaf:73,water:74,palm:75,vine:76,moss:77,roots:78,manta:79,reef:80}
const naturalUV=Array.from({length:4},(_,i)=>{
  const u=(772.5+64*(i%2))/1024,v=(964.5-64*(i>>1))/1024,s=55/1024
  return [u,v,u+s,v,u+s,v+s,u,v+s]
})
function terrainTiles(c){
  let seed=0
  const rand=()=>mix(8845,seed++)/4294967296
  for(let i=0;i<4;i++){
    const x=768+64*(i%2),y=64*(i>>1)
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,64,64);c.clip()
    c.fillStyle=['#a6d9fc','#ecbfad','#688352','#abdfec'][i];c.fillRect(0,0,64,64)
    for(let n=0;n<240;n++){
      const u=rand()*64,v=rand()*64,len=2+rand()*22
      c.fillStyle=rand()<.48?'#14244429':'#ffffe433'
      c.beginPath();c.moveTo(u,v)
      if(i===2){
        c.fillStyle=['#bac75d','#58833c','#374f2d','#8fb941','#bacf85','#31562c'][n%6]
        c.lineTo(u+3,v-3);c.lineTo(u+len*.49,v-3);c.lineTo(u+5,v)
      }else if(i===1){
        c.lineTo(u+len,v-1);c.lineTo(u+len*.69,v+rand()*3);c.lineTo(u-13,v+1)
      }else{
        const lean=i===0?len*.19:0
        c.lineTo(u+lean,v-len);c.lineTo(u+rand()*3,v+len*.45)
      }
      c.fill()
    }
    for(let k=0;k<8;k++){
      c.beginPath();c.moveTo(rand()*64,0)
      let a=rand()*64
      for(let j=0;j<=8;j++){
        if(i===0)a+=rand()*8-4
        if(i===1)c.lineTo(j*8,a+Math.cos(j*2.7+k))
        else c.lineTo(a+Math.sin(j+k)*(i===3?.6:3),8*j)
      }
      c.strokeStyle=k%2?'#ffffff7c':'#152b4c42'
      if(i!==2)c.stroke()
    }
    c.restore()
  }
}
// Layered, wind-sheared plumes painted once. The silhouette is attached to
// its stack in the panorama, well beyond the last playable track section.
function skyline(c,w,sector){
  const block=(x,y,width,height,color)=>{
    c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),width,height)
  }
  for(let i=0;i<18;i++){
    const seed=mix(691+sector,i),x=i*61+seed%26,y=180+(seed>>>8)%44
    const tower=(i+sector)%3===1
    if(tower||i%4===0){
      for(let k=0;k<26;k++){
        const f=k/26,v=mix(seed,k),r=5+16*f
        c.fillStyle=sector===2?'#a1a7be0f':sector===1?'#241e2631':'#dce2e915'
        c.beginPath()
        c.ellipse(x+(33+seed%39)*f*f+v%13-6,y-k*1.72+(v>>>11)%7-3,r,3+r*.34,-.16,0,Math.PI*2);c.fill()
      }
    }
    const dark=['#4b596a','#482c34','#1b2339'][sector],edge=['#73808a','#864735','#394159'][sector]
    if(tower){
      for(let k=0;k<69;k++){
        const r=Math.floor(11+19*(k/68-.31)**2)
        block(x-r,y+k,r*2,1,dark);block(x-r,y+k,4,1,edge)
        block(x+r-5,y+k,3,1,'#11172266')
      }
      block(x-14,y,28,2,edge)
      block(x-10,y+2,20,1,'#101427')
      block(x-12,y+6,24,2,sector?'#9b3429':'#55515a')
    }else{
      block(x-3,y,6,76,dark);block(x-3,y,1,76,edge)
      for(let k=0;k<3;k++)block(x-3,y+3+k*7,6,3,edge)
      block(x-1,y-2,2,2,sector===2?'#ff3e27':'#ffb867')
    }
    block(x-15,y+42,37,44,dark)
    for(let k=0;k<7;k++)if((seed>>k)&1)block(x-12+k*4,y+45,2,1,'#eca663')
  }
}
// Layered, fixed silhouettes above the distant ridge. Only the sky texture
// changes here. No billboards, translucent particles or extra depth pass.
function vista(c,w,sector){
  const disc=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  const line=(x,y,u,v,col,width)=>{
    c.strokeStyle=col;c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  const x=[609,434,593][sector],y=[200,202,183][sector],radius=[14,23,36][sector]
  const haze=c.createRadialGradient(x,y,0,x,y,100)
  haze.addColorStop(0,['#ffe7aa99','#fa663d99','#919ddd91'][sector])
  haze.addColorStop(1,'#e8c1bf00')
  disc(x,y,100,haze)
  if(sector===2){
    // Eclipsed satellite and a low orbital structure.
    disc(x,y,radius+1.5,'#adb3db')
    const shade=c.createLinearGradient(x-30,y-25,x+16,y+33)
    shade.addColorStop(0,'#262f4c');shade.addColorStop(1,'#865363')
    disc(x-1,y+1,radius,shade)
    for(const dy of [0,4]){
      c.strokeStyle=dy?'#bc8f87aa':'#272c43';c.lineWidth=dy?1:3
      c.beginPath();c.moveTo(166,60+dy);c.quadraticCurveTo(520,312+dy,913,98+dy);c.stroke()
    }
    for(let i=0;i<140;i++){
      const n=mix(977,i),u=n%w,v=80+(n>>>11)%110
      if(Math.hypot(u-x,v-y)>radius+2)disc(u,v,i%6?.45:.88,'#c7e1fb77')
    }
  }else{
    disc(x,y,radius,sector?'#f9a15b':'#ffeecc')
    for(let k=0;k<8;k++)line(x-47,y-7+k*4,x+72,y-10+k*4,sector?'#61323877':'#a4988c60',1+k*.16)
    if(!sector){
      // Express viaduct cables and stepped office towers cut the cloud line.
      for(let j=0;j<9;j++){
        const a=249+j*66,h=150+mix(1,j)%67
        c.fillStyle='#414f63';c.fillRect(a,h,19,250-h)
        c.fillRect(a+4,h-11,9,13);c.fillRect(a+9,h-26,1,16)
        c.fillStyle='#80909d';c.fillRect(a,h,5,220-h)
        for(let l=h+2;l<224;l+=5)c.fillRect(a+8,l,10,1)
        disc(a+9,h-26,1,'#f87241')
      }
      for(const a of [398,437,766]){
        line(a,162,a,246,'#505869',4)
        for(let u=-48;u<=48;u+=10)line(a,166,a+u,220,'#4e5867',.8)
      }
      line(320,220,840,220,'#414857',3)
    }else{
      for(const a of [350,516,670]){
        line(a,164,a,236,'#462735',4);line(a-27,179,a+44,179,'#532c32',3)
        line(a-23,178,a,164,'#48273a',1);line(a,164,a+41,178,'#48273a',1)
        line(a+36,179,a+36,197,'#48273a',1)
        disc(a,163,1.3,'#ffb363')
      }
    }
  }
}
// Paint a distant mountain range and industrial horizon once per sector.
export function panorama(sector){
  if(sector>=3){
    const sky=paint(c=>{c.scale(1.25,1);landscapeSky(c,sector)},1280,512)
    sky.magFilter=sky.minFilter=T.LinearFilter
    sky.generateMipmaps=false
    return sky
  }
  return paint((c,w,h)=>{
    const colors=[
      ['#182f53','#517799','#d0e0e6','#597992','#3e586c','#203343'],
      ['#171627','#522936','#ff8a32','#824330','#603332','#2c1e2b'],
      ['#0f0d2b','#322957','#b34664','#402d4c','#2b1f3b','#13112a']
    ][sector]
    const g=c.createLinearGradient(0,60,0,236)
    for(let i=0;i<3;i++)g.addColorStop(i/2,colors[i])
    c.fillStyle=g;c.fillRect(0,0,w,h)
    // A cold low cloud ceiling over a thin brighter horizon.
    for(let l=0;l<4;l++){
      c.fillStyle=sector===2?'#070e2266':sector?'#221a2461':'#29394938'
      c.beginPath();c.moveTo(0,0)
      for(let x=0;x<=w;x+=4){
        const y=114+l*20+10*Math.sin(x/54+l)+5*Math.sin(x/17-l)+mix(l,x)%3
        c.lineTo(x,y)
      }
      c.lineTo(w,0);c.fill()
    }
    for(let i=0;i<150;i++){
      const n=mix(sector,i),x=n%w,y=(n>>>13)%209
      c.fillStyle=sector===2?'#948baf12':sector?'#361a2918':'#e4e6f31f'
      for(let j=0;j<7;j++)c.fillRect(x+j*7,y+(mix(i,j)%6),18+mix(j,i)%62,1+j%4)
    }
    vista(c,w,sector)
    for(let l=0;l<3;l++){
      for(let x=0;x<w;x++){
        const f=x/(43-l*9)
        const top=219+21*l+Math.sin(f+3*l)*17+Math.sin(f*2.7)*8+Math.sin(f*5.2)*3+mix(l,x)%2
        c.fillStyle=colors[3+l]
        c.fillRect(x,Math.floor(top),1,h)
        c.fillStyle=Math.cos(f+3*l)+Math.cos(f*2.7)<0?'#1f253221':'#bec1d31a'
        c.fillRect(x,Math.floor(top),1,12+18*Math.abs(Math.sin(f*1.6)))

      }
      if(l===0)skyline(c,w,sector)
      if(!sector&&l===2){
        // Irregular grassy slopes below the more distant blue ridge.
        for(let x=0;x<w;x++){
          const a=Math.sin(x/49),b=Math.sin(x/17),n=mix(13,x)
          const ridge=Math.floor(252+24*a+9*b+3*Math.sin(x/6)+n%3)
          c.fillStyle=Math.cos(x/49)+Math.cos(x/17)>.15?'#354352':'#243040'
          c.fillRect(x,ridge,1,118)
          c.fillStyle='#8993974d';c.fillRect(x,ridge,1,2+n%6)
          c.fillStyle='#2c3a3770';c.fillRect(x,ridge+13+(n%9),1,8+(n>>8&7))
        }
      }
      if(l===2&&!sector){
        // A faint second viaduct and disconnected crane silhouettes.
        for(let x=0;x<w;x+=53){
          const y=242+Math.floor(6*Math.sin(x/90))
          c.fillStyle='#374355';c.fillRect(x,y,54,4);c.fillRect(x+10,y,4,50)
          if(mix(37,x)%3)continue
          c.fillRect(x+10,y-29,3,32);c.fillRect(x,y-27,39,2)
          c.fillRect(x+3,y-25,5,4);c.fillRect(x+35,y-26,1,13)
        }
      }
      if(l===1)for(let j=0;j<135;j++){
        const n=mix(13,j),x=n%w,y=226+n%31
        c.fillStyle=colors[4];c.fillRect(x,y,5+n%21,50)
        if(n%4===0){
          c.fillRect(x+3,y-31,3,33)
          c.fillStyle='#ffae73';c.fillRect(x+3,y-32,3,2)
        }
      }
    }
  },1024,512)
}

// Reusable, indexed quads. Colours include the baked ambient and directional light.
export class Panels{
  constructor(material,max){
    this.max=max
    this.pos=new Float32Array(max*12)
    this.uv=new Float32Array(max*8)
    this.shade=new Uint8Array(max*12)
    const idx=new Uint16Array(max*6)
    for(let i=0;i<max;i++){
      const k=i*4
      idx.set([k,k+1,k+2,k,k+2,k+3],i*6)
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(new T.BufferAttribute(idx,1))
    geo.setAttribute('position',new T.BufferAttribute(this.pos,3))
    geo.setAttribute('uv',new T.BufferAttribute(this.uv,2))
    geo.setAttribute('color',new T.BufferAttribute(this.shade,3,true))
    this.mesh=new T.Mesh(geo,material)
    this.mesh.frustumCulled=false
    this.color=new T.Color()
    this.count=0
  }
  quad(a,b,c,d,col,cell=0,light=1,fade=1){
    const i=this.count++
    if(i>=this.max)throw Error('VECTOR FALL panel budget')
    if(cell>=natural.ice)this.uv.set(naturalUV[(cell-natural.ice)%4],i*8)
    else if(cell>=trim.rail)this.uv.set(trimUV(cell),i*8)
    else{
      const u=(cell%8*128+4.5)/1024,v=1-((cell>>3)*128+123.5)/1024,s=119/1024
      this.uv.set([u,v,u+s,v,u+s,v+s,u,v+s],i*8)
    }
    const k=i*12
    this.pos.set(a,k);this.pos.set(b,k+3);this.pos.set(c,k+6);this.pos.set(d,k+9)
    const rgb=this.color.set(col)
    for(let p=0;p<12;p+=3){
      const f=255*light*(p<6?fade:1)
      this.shade[k+p]=Math.min(255,rgb.r*f)
      this.shade[k+p+1]=Math.min(255,rgb.g*f)
      this.shade[k+p+2]=Math.min(255,rgb.b*f)
    }
  }
  finish(){
    const geo=this.mesh.geometry
    geo.setDrawRange(0,this.count*6)
    for(const a of Object.values(geo.attributes)){
      a.clearUpdateRanges();a.addUpdateRange(0,this.count*4*a.itemSize);a.needsUpdate=true
    }
    return this.mesh
  }
}
