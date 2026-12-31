// Generated from web-coc by tools/clan-wars-balance.py. Do not edit by hand.
export const footprints=[4, 3, 3, 3, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 1, 1, 1, 4, 3, 3, 2, 3]
export const buildingHP=[
 [400, 800, 1600, 2000, 2400], // townhall
 [75, 150, 300], // goldmine
 [75, 150, 300], // collector
 [75, 150, 300], // collector
 [100, 200, 250], // barracks
 [100, 200, 250], // barracks
 [100, 200, 250], // barracks
 [1000, 1100, 1200], // workshop
 [380, 420, 460], // archertower
 [300, 360, 420], // cannon
 [500, 550, 600], // laboratory
 [425, 470, 520], // spellfactory
 [700, 800, 900], // blacksmith
 [600, 1200, 1800], // clancastle
 [150, 300, 450], // goldstorage
 [4747, 5050, 5353], // monolith
 [100, 200, 400], // wall
 [100, 200, 400], // wall
 [1, 1, 1], // bomb
 [100, 150, 200], // camp
 [150, 300, 450], // goldstorage
 [800, 850, 900], // airdefense
 [250, 1000, 1300], // builder
 [400, 450, 500], // mortar
]
export const firePool={"radius": 2.5, "pulses": 75, "delay": 0.5, "linger": 0.5, "interval": 0.4, "hit": 1, "wall": 25, "dps": 80}
// Normal weapons, LAN levels 1 to 3. Distances in tiles, times in seconds.
export const weapons={
 8:{"targets":"both","range":10.0,"minRange":0.0,"splash":0.0,"rate":0.5,"dps":[11.0,15.0,19.0],"windup":0.20833333333333334},
 9:{"targets":"ground","range":9.0,"minRange":0.0,"splash":0.0,"rate":0.8,"dps":[7.0,10.0,13.0]},
 15:{"targets":"both","range":11.0,"minRange":0.0,"splash":0.0,"rate":1.5,"dps":[150.0,175.0,193.0],"windup":0.75,"bonus":[0.11,0.12,0.13]},
 18:{"targets":"ground","range":1.5,"minRange":0.0,"splash":3.0,"rate":0.0,"delay":1.5,"hit":[20.0,24.0,29.0]},
 21:{"targets":"air","range":10.0,"minRange":0.0,"splash":0.0,"rate":1.0,"dps":[80.0,110.0,140.0]},
 23:{"targets":"ground","range":11.0,"minRange":4.0,"splash":1.5,"rate":5.0,"dps":[4.0,5.0,6.0],"speed":5.0},
}
// First strike after acquiring a target, in milliseconds (garrison-kinds.ts).
export const heroFirst=[750, 1200, 750, 400, 450]
// Construction prices and seconds, starting at level one.
export const quotes={
 townhall:[[0,0],[1000,10],[4000,1800],[25000,10800],[150000,21600]],
 goldmine:[[150,5],[300,15],[700,60]],
 collector:[[150,5],[300,15],[700,60]],
 goldstorage:[[300,10],[750,120],[1500,300]],
 barracks:[[100,10],[500,15],[2500,120]],
 camp:[[200,60],[2000,300],[10000,1800]],
 laboratory:[[5000,60],[25000,1800],[50000,7200]],
 wall:[[0,0],[1000,0],[5000,0]],
 archertower:[[1000,15],[2000,120],[5000,1200]],
 cannon:[[250,5],[1000,30],[4000,120]],
 mortar:[[5000,1800],[25000,3600],[90000,7200]],
 airdefense:[[22000,3600],[90000,7200],[210000,21600]],
 bomb:[[400,0],[1000,60],[10000,300]],
 workshop:[[2400000,172800],[3100000,216000],[3600000,237600]],
 wizardtower:[[100000,3600],[150000,5400],[250000,14400]],
 spellfactory:[[150000,21600],[300000,43200],[600000,86400]],
}
// Production per hour. Three LAN tiers sample levels 1, 2 and 4.
export const output={
 goldmine:[200.0, 400.0, 800.0],
 collector:[200.0, 400.0, 800.0],
}
// Housing, HP, DPS, ms, target multiplier, speed and range in 1/100 tiles, first hit ms, burst count and gap ms.
// Then splash, death damage and radius, hero multiplier, heal immunity, HP decay and interval ms.
export const troops={
 'Barbarian':[1, 45, 9, 1000, 1, 220, 40, 1000, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Giant':[5, 400, 12, 2000, 1, 150, 100, 1500, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Archer':[1, 22, 8, 1000, 1, 300, 350, 1000, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Hog Rider':[5, 270, 60, 1000, 1, 300, 60, 1000, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Goblin':[1, 25, 11, 1000, 2, 400, 40, 1000, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Wall Breaker':[2, 20, 10, 1000, 40, 300, 50, 1000, 1, 0, 0.8, 6, 1.5, 1.0, 0, 0, 0],
 'Wall Wrecker':[1, 5500, 250, 1300, 10, 150, 150, 750, 1, 0, 1.5, 0, 0.0, 1.0, 1, 0, 0],
 'Flame Flinger':[1, 1700, 127, 5000, 8.0, 80, 1005, 4450, 3, 128, 1.0, 0, 0.0, 1.0, 1, 17, 1000],
 'Wizard':[4, 75, 50, 1500, 1, 200, 300, 1500, 1, 0, 0.3, 0, 0.0, 1.0, 0, 0, 0],
 'Healer':[14, 500, -36, 700, 1, 200, 450, 200, 1, 0, 1.5, 0, 0.0, 0.55, 0, 0, 0],
 'Minion':[2, 58, 38, 1000, 1, 400, 225, 1000, 1, 0, 0.0, 0, 0.0, 1.0, 0, 0, 0],
 'Dragon':[20, 1900, 140, 1250, 1, 200, 250, 1250, 1, 0, 0.3, 0, 0.0, 1.0, 0, 0, 0],
}
