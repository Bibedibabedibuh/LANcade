export const teamColors=['','#ff635c','#53caff','#7af356']
// Charge units at 60 Hz. Full steering earns five per grounded tick.
export const driftThresholds=[0,256,450,660]
export const turboColors=['#bbbcd0','#19beff','#ff8a15','#ff4dc2']
export const colors=['#ff613d','#31e4d8','#ffca26','#b182ff','#6dda36','#ff548c','#38afff','#ff8942','#a8f4ff','#fdf7e4','#bac1ff','#eb80ef']
export const items=['','Turbo-Pilz','Banane','Grünpanzer','3× Banane','3× Grünpanzer','3× Rotpanzer','3× Turbo-Pilz','Blooper','Feuerblume','Bob-omb','Goldener Turbo-Pilz','Stachi-Panzer','Kugelwilli','Bumerangblume','Super-Hupe','Mini-Pilz','Rotpanzer','Feder','Stern','Münze','Blitz','Buu Huu','Mega-Pilz','Falsches Itemtile','POW-Block','Wolkenblitz','Gelber Panzer','P-Ballon','Superblatt','Yoshi-Ei','Feuerball','2× Banane','2× Grünpanzer','2× Rotpanzer','2× Turbo-Pilz']
export const raceExtras=Object.freeze({
  doubleItems:false,lightningDrops:true,gapItems:true,repeatGuard:true,startTurbo:true,
  driftSounds:true,speedFx:true,bonusAwards:true
})
// The 24 icons on the Deluxe settings screen, in cartridge order.
export const deluxeOrder=[1,18,19,2,3,17,22,20,21,30,31,16,29,12,35,32,28,33,27,9,8,14,10,25]
export const deluxeItems=deluxeOrder.reduce((bits,k)=>bits+2**(k-1),0)
export const allItems=2**(items.length-1)-1
// The full inventory no longer fits in JS's signed 32-bit bitwise operators.
export const itemEnabled=(mask,k)=>Math.floor(mask/2**(k-1))%2===1
export const toggleItem=(mask,k)=>mask+(itemEnabled(mask,k)?-1:1)*2**(k-1)
const battleAttacks=[2,3,4,5,6,9,10,12,13,14,15,16,17,19,21,23,24,25,26,27,29,30,31,32,33,34]
export function battleRequirement(settings,count){
  if(settings.mode==='race'&&settings.format){
    if(settings.format===1&&count<2)return 'Last Kart Driving braucht mindestens zwei Karts. Füge einen Bot hinzu.'
    if(count<Math.max(2,settings.format))return 'Füge weitere Karts hinzu. Jedes Team braucht mindestens ein Kart.'
    if(settings.format>1&&count%settings.format)return 'Für gleich große Teams bitte die Fahrerzahl anpassen.'
  }
  if(settings.mode!=='arena'||!settings.balloons)return ''
  if(count<2)return 'Für den Ballonkampf fehlt ein zweites Kart. Du kannst einen Bot hinzufügen.'
  return battleAttacks.some(k=>itemEnabled(settings.enabled,k))?'':'Aktiviere für den Ballonkampf mindestens ein Angriffsitem.'
}
