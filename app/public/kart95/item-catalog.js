export const turboLabels=['Drift','Mini-Turbo','Super-Mini-Turbo','Ultra-Mini-Turbo']
export const teamColors=['','#ff635c','#53caff','#7af356']
export const turboColors=['#bbbcd0','#19beff','#ff8a15','#ff4dc2']
export const colors=['#ff613d','#31e4d8','#ffca26','#b182ff','#6dda36','#ff548c','#38afff','#ff8942','#a8f4ff','#fdf7e4','#bac1ff','#eb80ef']
export const items=['','Turbo-Pilz','Banane','Grünpanzer','3× Banane','3× Grünpanzer','3× Rotpanzer','3× Turbo-Pilz','Blooper','Feuerblume','Bob-omb','Goldener Turbo-Pilz','Stachi-Panzer','Kugelwilli','Bumerangblume','Super-Hupe','Mini-Pilz','Rotpanzer','Feder','Stern','Münze','Blitz','Buu Huu','Mega-Pilz','Falsches Itemtile','POW-Block','Wolkenblitz']
export const raceExtras=Object.freeze({
  doubleItems:false,gapItems:true,repeatGuard:true,startTurbo:true,
  slipstream:true,driftSounds:true,speedFx:true,bonusAwards:true
})
export const allItems=(1<<(items.length-1))-1
const battleAttacks=[2,3,4,5,6,9,10,12,13,14,15,16,17,19,21,23,24,25,26].reduce((mask,k)=>mask|1<<(k-1),0)
export function battleRequirement(settings,count){
  if(settings.mode==='race'&&settings.format){
    if(count<Math.max(2,settings.format))return 'Füge weitere Karts hinzu. Jedes Team braucht mindestens ein Kart.'
    if(settings.format>1&&count%settings.format)return 'Für gleich große Teams bitte die Fahrerzahl anpassen.'
  }
  if(settings.mode!=='arena'||!settings.balloons)return ''
  if(count<2)return 'Für den Ballonkampf fehlt ein zweites Kart. Du kannst einen Bot hinzufügen.'
  return settings.enabled&battleAttacks?'':'Aktiviere für den Ballonkampf mindestens ein Angriffsitem.'
}
