// Visual identities only. The original wave row still drives radius, attack
// wind-up and death timing. Order follows advancement, endgame and rules.
export const crowns=['bone','maw','mortar','eclipse','tempest','aegis','brood','ash','gale']
export const leaders={22:'fang',26:'vorr',27:'dask',28:'rauk',29:'veyr',30:'keld',31:'siv'}
export const giants=['stone','weaver','pyre','reaper','hunger','abyss']
export const raiders=['rage','cinder','sky']
export const allies=['warden','sun','falcon']
export const retainers=['bonebow','wall','royal','guard','hire']
export const regalia=[...crowns,...Object.values(leaders),...giants,'siege',...raiders,...allies,'griffin','caller','engine',...retainers]
export function regaliaFor(a,final=false){
 if(a.champion!=null)return allies[a.champion]
 if(a.owner!=null){
  if(a.k===7)return a.archer?'bonebow':a.defender?'wall':undefined
  if(a.k===0)return a.royal?'royal':a.bastion!=null?'guard':'hire'
 }
 if(a.raid!=null)return raiders[a.raid]
 if(a.titan!=null)return giants[a.titan]
 if(a.flock)return 'griffin'
 if(!a.boss)return a.role==='raiser'?'caller':undefined
 const skin=a.skin??a.deathSkin
 if(final&&skin===5)return 'siege'
 if(skin===32)return 'engine'
 return leaders[skin]??crowns[a.crown]
}
