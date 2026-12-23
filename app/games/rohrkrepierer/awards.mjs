import {honors} from '../../presentation.mjs'
import {BANANA} from '../../public/rohrkrepierer/rules.js'

// Keep cumulative records on the server. A respawn only clears combat assists.
export function records(){
  return {range:0,sheep:0,banana:0,blocked:0,close:0,hits:0,loot:0,
    attackers:new Set(),volleys:new Map()}
}

export function recordHit(victim,hit,loss,absorbed){
  const {o,shot,direct}=hit
  if(o===victim)return
  victim.records.blocked+=absorbed
  if(!loss)return
  victim.records.hits++
  victim.records.attackers.add(o.slot)
  const rec=o.records
  if(direct&&Number.isFinite(shot.origin))rec.range=Math.max(rec.range,Math.round(Math.abs(shot.origin-victim.x)))
  if(shot?.w===BANANA){
    const key=shot.volley??shot.id
    const total=(rec.volleys.get(key)||0)+loss
    rec.volleys.set(key,total)
    rec.banana=Math.max(rec.banana,total)
  }
}

const metrics=[
  ['sheep','Sheep Commander','Meiste Abschüsse mit dem Sprengschaf'],
  ['banana','Banana King','Höchster Schaden mit einer Bananenbombe'],
  ['close','Lucky Bastard','Knapp überlebt mit Rest-HP'],
  ['range','Sniper Elite','Weitester Direkttreffer in Karteneinheiten'],
  ['blocked','Iron Wall','Meister im Abwehren von Schaden'],
  ['loot','Loot Goblin','Meiste eingesammelte Kisten'],
  ['attackers','Public Enemy','Von den meisten Gegnern getroffen'],
  ['self','Own Worst Enemy','Meiste Selbstunfälle'],
  ['hits','Bullet Magnet','Meiste gegnerische Treffer eingesteckt'],
  ['earth','Demolition Expert','Meiste Gesteinseinheiten abgetragen']
]

export function roundAwards(players,seed=0){
  const active=players.filter(p=>!p.dnf)
  const rows=active.map(p=>({id:p.id,earth:p.earth,self:p.self,...p.records,attackers:p.records.attackers.size}))
  // Rotate priority without consuming gameplay randomness.
  const offset=seed%metrics.length
  const candidates=honors(rows,[...metrics.slice(offset),...metrics.slice(0,offset)])
  const lucky=candidates.find(a=>a.name==='Lucky Bastard')
  if(lucky)lucky.result=String(100-Number(lucky.result))
  // Give different players the spotlight first, then fill up to five places.
  const chosen=[]
  for(const a of candidates)if(!chosen.some(b=>b.id===a.id))chosen.push(a)
  for(const a of candidates)if(!chosen.includes(a))chosen.push(a)
  return chosen.slice(0,5)
}
