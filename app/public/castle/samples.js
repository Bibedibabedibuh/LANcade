import {projectiles} from './projectiles.js'
import {profiles} from './voices.js'
import {deathSamples} from './deaths.js'
export const attacks=['sword','fireball','dethcoil','sword','bowfire','spell','thunder','spell','catapult']
export const towers=['bowfire','catapult','slow','thunder','touchdrk','fireball','bowfire']
export const selection=['lumbmill','foundry','wzrdtowr','inventor','alchemst','wzrdtowr','aviary','mine','eye-of-killrog','hchant','smith','stables','wzrdtowr','smith','wzrdtowr','shipbell','wzrdtowr','mine']
export const spells=[
 ['sword','punch','exorcism'],['fireball','icestorm','flamshld'],['raise-dead','dethcoil','decay'],
 ['blodlust','thunder','unhlyarm'],['bowfire','runes','icestorm'],['heal','slow','holyvisn'],
 ['thunder','invisibl','whrlwind'],['spell','heal','haste'],['explode','haste','bldexpl2']
]
for(const [k,sound] of ['holyvisn','thunder','decay','blodlust','runes','heal','whrlwind','spell','explode'].entries())spells[k][5]=sound
export const construction={start:'constrct',wood:'peonatak',nail:'thunk',done:'pswrkdon'}
export const sampleNames=[...new Set([
 ...profiles.flatMap(p=>Object.values(p).flat()),...attacks,...towers,...selection,...spells.flat(),
 ...Object.values(projectiles).map(p=>p.impact),...Object.values(construction),
 ...deathSamples,...'sword1 sword2 sword3 error button rank scorefillend hrescue hcapture ocapture orescue hhelp1 hhelp2 hwrkdone axe fist bldexpl1'.split(' ')
].filter(id=>id!=='sword'))].sort()
