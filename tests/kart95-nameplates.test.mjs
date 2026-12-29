import {test} from 'node:test'
import assert from 'node:assert/strict'
import {kartNames,placeKartLabels,rankLayout,paintCutWarning} from '../app/public/kart95/action-feedback.js'

test('Cut warning stays outside the number column and fits a compact row in grayscale',()=>{
  const ink=new Map()
  paintCutWarning({fillRect(x,y,w,h){
    assert.ok(x>=-15&&x+w<=-4&&y>=10&&y+h<=23)
    if(x<=-10&&x+w>-10)for(let i=y;i<y+h;i++)ink.set(i,this.fillStyle)
  }},16)
  const gray=y=>{
    const [r,g,b]=ink.get(y).slice(1).match(/../g).map(s=>parseInt(s,16))
    return .2126*r+.7152*g+.0722*b
  }
  assert.ok(gray(17)-gray(15)>160&&gray(17)-gray(18)>160)
})

const field=()=>Array.from({length:12},(_,i)=>({
  name:(i%2?'DANIE':'Daniel')+(100+i),n:i+1,rank:i+1,gridRank:12-i
}))
const project=(o,u,v,z=14)=>({o,kind:'kart',u,v,z,scale:5})

test('Twelve equal display prefixes stay unique through overtakes and camera changes',()=>{
  const players=field()
  for(const p of players)p.rank=13-p.rank
  for(const focus of players){
    const names=kartNames([...players].reverse())
    const list=players.map((p,i)=>project(p,50+84*(i%4),65+60*Math.floor(i/4)))
    placeKartLabels(list,focus,480,270,names)
    const visible=list.filter(k=>k.plate)
    assert.equal(visible.length,11)
    assert.equal(names.get(focus).number,focus.n)
    for(const {o,plate} of visible){
      assert.equal(plate.name.toUpperCase(),'DANIE')
      assert.equal(plate.number,o.n)
      assert.equal(plate.number,names.get(o).number)
    }
    assert.equal(new Set(visible.map(k=>k.plate.number)).size,11)
  }
})

test('Off-screen, eliminated and disconnected names still disambiguate visible rivals',()=>{
  const [focus,other,rival]=field()
  focus.name='Frank'
  for(const flags of [{},{dnf:true},{eliminated:123}]){
    const names=kartNames([focus,{...other,...flags},rival])
    const entry=project(rival,80,150)
    placeKartLabels([entry],focus,480,270,names)
    assert.equal(entry.plate.number,rival.n)
    assert.equal(names.get(focus).number,undefined)
  }
})

test('Badges count towards edge and overlap checks, with the closer kart first',()=>{
  const [focus,a,b,c]=field()
  const names=kartNames([focus,a,b,c])
  const far=project(a,102,120,23),near=project(b,144,120,14),edge=project(c,24,90)
  placeKartLabels([far,near,edge],focus,480,270,names)
  assert.equal(near.plate.number,b.n)
  assert.ok(!far.plate&&!edge.plate)
  far.u=80
  placeKartLabels([far,near],focus,480,270,names)
  assert.ok(far.plate.x+far.plate.width+2<=near.plate.x)
  near.z=48
  placeKartLabels([far,near],focus,480,270,names)
  assert.ok(!near.plate)
})

test('Both displays use the same normalized short forms, including double-digit bots',()=>{
  const players=['Bot 1','Bot 10','Bot 11','Bot 12','Müller','Mu\u0308ller','Straße','STRASS','Ada','ADA  A'].map((name,i)=>({
    name,n:i+1,bot:i<4?0:null
  }))
  const names=kartNames(players)
  assert.deepEqual(players.slice(0,4).map(p=>names.get(p).name),['Bot 1','Bot10','Bot11','Bot12'])
  for(const p of players.slice(0,4))assert.equal(names.get(p).number,undefined)
  for(const p of players.slice(4))assert.equal(names.get(p).number,p.n)
})

test('Compact HUD reserves the full number, chat margin and twelve non-overlapping rows',()=>{
  const players=field(),names=kartNames(players)
  for(const [w,h,compact,display] of [[640,324,true,1],[448,316,true,.8],[448,224,false,2],[480,285,false,3]]){
    const board=rankLayout(names,w,h,compact,display)
    assert.ok((w-board.x-board.width)*display>=38)
    assert.ok(board.y+board.height<=h)
    assert.ok(board.width-17>=board.textX+30)
    assert.ok(Math.floor(17*board.scale)>=12)
    const o=project(players[1],board.x-20,110)
    placeKartLabels([o],players[0],w,h,names,{left:board.x,top:board.y,bottom:board.y+board.height})
    assert.equal(o.plate,undefined)
    const unique=kartNames(players.map(p=>({...p,name:'P'+p.n})))
    assert.equal(rankLayout(unique,w,h,compact,display).width,board.width-17)
  }
})
