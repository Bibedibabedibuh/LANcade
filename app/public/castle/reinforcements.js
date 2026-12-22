// Numeric skin IDs are shared by the server, hover labels and renderer.
// Keep the original combat profile (including swing timing) for each wave.
export const reinforcements={
 22:{id:'gnoll',wave:11,base:0,name:'Gnoll',title:'Gnolle',bossName:'Risszahn'},
 23:{id:'berserker',wave:7,base:8,name:'Berserker'},
 24:{id:'ogre',wave:5,base:19,name:'Ogermagier'},
 25:{id:'boar',wave:14,base:14,name:'Skorpion',title:'Lebensboten · Skorpione'},
 26:{id:'twin',wave:30,base:7,name:'Doppelkopfoger',bossName:'Vorr Zwiegrimm'},
 27:{id:'iron',wave:20,base:7,name:'Eisenoger',bossName:'Dask Eisenhaut'},
 28:{id:'axeman',wave:19,base:12,name:'Axtkrieger',bossName:'Rauk Rotbeil'},
 29:{id:'bonecaller',wave:16,base:11,name:'Knochenrufer',bossName:'Veyr Aschenmund'},
 30:{id:'blade',wave:22,base:5,name:'Klingenkrieger',bossName:'Keld Beilhand'},
 31:{id:'thrower',wave:17,base:8,name:'Axtwerfer',bossName:'Siv Dornwurf'},
 32:{id:'ballista',wave:27,base:8,name:'Balliste',title:'Ballisten'},
 33:{id:'mage',wave:15,base:19,name:'Feuermagier'}
}
export const combatSkin=skin=>reinforcements[skin]?.base??skin

// A portrait can represent an entire wave. Only its actual leader has a name.
export const bossName=unit=>unit.boss?reinforcements[unit.skin]?.bossName:undefined
