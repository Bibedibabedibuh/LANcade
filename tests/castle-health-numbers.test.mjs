import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../app/games/castle/battle.mjs'
import {defaults} from '../app/public/castle/rules.js'
import {HealthNumbers} from '../app/public/castle/health-numbers.js'

function setup(fog=0){
 const b=new Battle({...defaults,mode:0,wait:60,fog},[{id:'hero',k:1,slot:0,team:1}])
 const t=b.teams[0],h=t.heroes[0]
 h.guard=0
 const frame=()=>{b.step();return b.snapshot(t).team.numbers}
 return {b,t,h,frame}
}

test('Schaden und Heilung im gleichen Tick bleiben getrennt, volle LP und Schutz erzeugen keine Zahlen',()=>{
 const {b,t,h,frame}=setup()
 b.strike(t,{},h,17)
 const first=h.max-Math.round(h.hp)
 b.strike(t,{},h,12)
 const loss=h.max-Math.round(h.hp)
 h.bag[0]=0
 b.command(h.id,{type:'item',i:0})
 assert.deepEqual(frame(),[[h.id,first,0],[h.id,loss-first,0],[h.id,0,loss]])
 h.guard=3
 b.strike(t,{},h,16)
 assert.deepEqual(frame(),[])
})

test('Kleinteilige Regeneration zählt genau die hinzugewonnenen ganzen LP',()=>{
 const {h,frame}=setup()
 const before=h.hp-=30
 let total=0
 for(let i=0;i<30;i++)for(const [id,dmg,heal] of frame()){
  assert.equal(id,h.id);assert.equal(dmg,0)
  total+=heal
 }
 assert.equal(total,Math.round(h.hp)-before)
 assert.ok(total>0)
})

test('Söldner zeigen auch den letzten Treffer, ohne überschüssigen Schaden',()=>{
 const {b,t,h,frame}=setup()
 h.bag[0]=8
 b.command(h.id,{type:'item',i:0})
 const p=t.pets[0]
 b.strike(t,{},p,900)
 assert.deepEqual(frame(),[[p.id,180,0,Math.round(p.x),Math.round(p.y)]])
 assert.deepEqual(frame(),[])
})

test('Burg · Durchbrüche bleiben einzeln, ein Schild verhindert die Anzeige und der letzte Treffer zählt nur verbleibende LP',()=>{
 const {b,t,frame}=setup()
 b.c.gate=1
 const breach=()=>Object.assign(b.spawn(t,1),t.nav.map.end,{boss:false,elite:false})
 t.shield=1
 breach()
 assert.deepEqual(frame(),[])
 t.shield=0
 breach();breach()
 assert.deepEqual(frame(),[[null,95,0],[null,95,0]])
 assert.deepEqual(frame(),[])
 t.hp=12
 breach()
 assert.deepEqual(frame(),[[null,12,0]])
 assert.equal(t.hp,0)
})

test('Burg · Belagerer erzeugt die Zahl erst beim Einschlag und nur einmal',()=>{
 const {b,t,frame}=setup()
 const hp=t.hp
 const m=Object.assign(b.spawn(t,1),{x:t.nav.map.end.x+270,y:t.nav.map.end.y,crown:2,boss:true,dmg:100})
 b.monster(t,m)
 assert.equal(t.missiles.length,1)
 for(let i=0;i<20;i++){
  const rows=frame()
  if(t.hp<hp){
   assert.deepEqual(rows,[[null,125,0]])
   assert.deepEqual(frame(),[])
   return
  }
  assert.deepEqual(rows,[])
 }
 assert.fail('Kein Einschlag')
})

test('Keine Zahlen für unsichtbare Gegner oder Gegner im Nebel, auch bei tödlichen Treffern',()=>{
 for(const fog of [0,1]){
  const {b,t,h,frame}=setup(fog)
  const m=b.spawn(t,1)
  Object.assign(m,{hp:10,max:10,invisible:!fog,poison:1,venom:200,poisoner:h.id})
  assert.deepEqual(frame(),[])
  assert.equal(m.hp,0)
 }
})

test('Serienschaden bleibt pro Ziel getrennt, heilt nicht gegen und startet nach 400 ms neu',()=>{
 const f=new HealthNumbers(),previous=new Map(),heroes=[{id:'a'}]
 f.update(1,[['a',3,0],[7,1,0],[null,5,0]],previous,0,heroes)
 f.update(2,[['a',0,8],['a',9,0],[7,2,0],[null,15,0]],previous,150,heroes)
 f.update(3,[['a',6,0]],previous,399,heroes)
 f.update(4,[['a',5,0]],previous,400,heroes)
 const values=id=>f.stacks.get(id).lines.map(l=>l.text)
 assert.deepEqual(values('a'),['−18','+8','−5'])
 assert.deepEqual(values(7),['−3'])
 assert.deepEqual(values(null),['−20'])
})

test('Trefferfolge · einzelne Zeilen, jüngster Wert unten, Bewegung in Schrägsicht und Ausblenden',()=>{
 const f=new HealthNumbers(),previous=new Map(),paint=[]
 const c={save(){},restore(){},resetTransform(){},strokeText(){},canvas:{width:800,height:480},
  fillText(text,x,y){paint.push({text,x,y,alpha:this.globalAlpha,font:this.font})}}
 const view={scale:1,poses:new Map([[1,{x:200,y:180,ground:192,size:24,clearance:0}]]),
  reduced:{matches:false},depth:{project:(x,y)=>({x:x+50,y:y+30,k:1})}}
 f.update(1,[[1,11,0]],previous,0)
 f.update(1,[[1,11,0]],previous,10)
 f.update(2,[[1,9,0],[1,0,5]],previous,450)
 f.draw(c,view,700)
 assert.deepEqual(paint.map(p=>p.text),['−11','−9','+5'])
 assert.ok(paint.every(p=>p.x===250))
 assert.ok(paint[0].y<paint[1].y&&paint[1].y<paint[2].y)
 assert.ok(paint[0].alpha<paint[1].alpha&&paint[1].alpha<paint[2].alpha)
 assert.match(paint[0].font,/18px/);assert.match(paint[2].font,/22px/)
 view.poses.get(1).x+=30
 f.draw(c,view,1900)
 assert.equal(paint[3].x,paint[0].x+30)
 assert.ok(paint[3].y<paint[0].y&&paint[3].alpha<paint[0].alpha)
 f.draw(c,view,2700)
 assert.equal(paint.length,6)
 assert.equal(f.stacks.size,0)
})
