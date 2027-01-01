// LANdash signup catalog (lan-cup/public/forms.js). No account or network required.
function createGuestPicker(){
  const game=(name,era,platform)=>({name,era,platform,kind:'game'})
  const bonus=(name,era,platform)=>({name,era,platform,kind:'bonus'})
  const avatarCatalog={
    "pac-man.png": game("Pac-Man",1980,'both'),
    "donkey-kong.png": game("Donkey Kong",1980,'both'),
    "tetris.png": game("Tetris",1980,'both'),
    "maniac-mansion.png": game("Maniac Mansion",1980,'both'),
    "prince-of-persia.png": game("Prince of Persia",1980,'both'),
    "indiana-jones.png": game("Indiana Jones and the Last Crusade",1980,'pc'),
    "space-invaders.png": game("Space Invaders",1970,'both'),
    "super-mario-bros.png": game("Super Mario Bros.",1980,'console'),
    "legend-of-zelda.png": game("The Legend of Zelda",1980,'console'),
    "metroid.png": game("Metroid",1980,'console'),
    "duck-hunt.png": game("Duck Hunt",1980,'console'),
    "castlevania.png": game("Castlevania",1980,'both'),
    "mega-man.png": game("Mega Man",1980,'both'),
    "contra.png": game("Contra",1980,'both'),
    "super-mario-land.png": game("Super Mario Land",1980,'console'),
    "monkey-island.png": game("The Secret of Monkey Island",1990,'both'),
    "lemmings.png": game("Lemmings",1990,'both'),
    "wolfenstein-3d.png": game("Wolfenstein 3D",1990,'both'),
    "doom.png": game("Doom",1990,'both'),
    "die-siedler.png": game("Die Siedler",1990,'pc'),
    "day-of-the-tentacle.png": game("Day of the Tentacle",1990,'pc'),
    "warcraft.png": game("Warcraft",1990,'pc'),
    "command-and-conquer.png": game("Command & Conquer",1990,'both'),
    "worms.png": game("Worms",1990,'both'),
    "duke-nukem-3d.png": game("Duke Nukem 3D",1990,'both'),
    "diablo.png": game("Diablo",1990,'both'),
    "tomb-raider.png": game("Tomb Raider",1990,'both'),
    "grand-theft-auto.png": game("Grand Theft Auto",1990,'both'),
    "starcraft.png": game("StarCraft",1990,'both'),
    "age-of-empires-2.png": game("Age of Empires II",1990,'both'),
    "half-life.png": game("Half-Life",1990,'both'),
    "unreal.png": game("Unreal",1990,'pc'),
    "counter-strike.png": game("Counter-Strike",1990,'both'),
    "unreal-tournament.png": game("Unreal Tournament",1990,'both'),
    "moorhuhn.png": game("Moorhuhn",1990,'both'),
    "super-mario-world.png": game("Super Mario World",1990,'console'),
    "sonic-the-hedgehog.png": game("Sonic the Hedgehog",1990,'both'),
    "street-fighter-2.png": game("Street Fighter II",1990,'both'),
    "zelda-link-to-the-past.png": game("The Legend of Zelda – A Link to the Past",1990,'console'),
    "super-mario-kart.png": game("Super Mario Kart",1990,'console'),
    "mortal-kombat.png": game("Mortal Kombat",1990,'both'),
    "donkey-kong-country.png": game("Donkey Kong Country",1990,'console'),
    "tekken.png": game("Tekken",1990,'console'),
    "yoshis-island.png": game("Yoshi’s Island",1990,'console'),
    "pokemon.png": game("Pokémon Grün / Rot / Blau",1990,'console'),
    "resident-evil.png": game("Resident Evil",1990,'both'),
    "goldeneye-007.png": game("GoldenEye 007",1990,'console'),
    "metal-gear-solid.png": game("Metal Gear Solid",1990,'both'),
    "tekken-3.png": game("Tekken 3",1990,'console'),
    "die-sims.png": game("Die Sims",2000,'both'),
    "battlefield-1942.png": game("Battlefield 1942",2000,'pc'),
    "need-for-speed-underground.png": game("Need for Speed Underground",2000,'both'),
    "world-of-warcraft.png": game("World of Warcraft",2000,'pc'),
    "trackmania.png": game("Trackmania",2000,'both'),
    "pummel-party.png": game("Pummel Party",2010,'both'),
    "minecraft.png": game("Minecraft",2000,'both'),
    "god-of-war.png": game("God of War",2000,'console'),
    "assassins-creed.png": game("Assassin’s Creed",2000,'both'),
    "commander-keen-4.png": game("Commander Keen 4",1990,'pc'),
    "simcity-2000.png": game("SimCity 2000",1990,'both'),
    "r-type.png": game("R-Type",1980,'both'),
    "bomberman.png": game("Bomberman",1980,'both'),
    "frogger.png": game("Frogger",1980,'both'),
    "outrun.png": game("OutRun",1980,'both'),
    "arkanoid.png": game("Arkanoid",1980,'both'),
    "quake.png": game("Quake",1990,'both'),
    "fallout.png": game("Fallout",1990,'pc'),
    "anno-1602.png": game("Anno 1602",1990,'pc'),
    "civilization-2.png": game("Civilization II",1990,'both'),
    "jazz-jackrabbit.png": game("Jazz Jackrabbit",1990,'pc'),
    "crash-bandicoot.png": game("Crash Bandicoot",1990,'console'),
    "blood.png": game("Blood",1990,'pc'),
    "blobby-volley.png": game("Blobby Volley",2000,'pc'),
    "league-of-legends.png": game("League of Legends",2000,'pc'),
    "terraria.png": game("Terraria",2010,'both'),
    "1337-gamer.png": bonus("1337 Gamer",'timeless','both'),
    "blue-screen-of-death.png": bonus("Blue Screen of Death",1990,'pc'),
    "windows-95.png": bonus("Windows 95",1990,'pc'),
    "windows-xp.png": bonus("Windows XP",2000,'pc'),
    "icq.png": bonus("ICQ",1990,'pc'),
    "winamp.png": bonus("Winamp",1990,'pc'),
    "teamspeak.png": bonus("TeamSpeak",2000,'pc'),
    "winrar.png": bonus("WinRAR",1990,'pc'),
    "diskette.png": bonus("Diskette",'timeless','pc'),
    "cd-rohling.png": bonus("CD-Rohling",'timeless','pc'),
    "lan-kabel.png": bonus("LAN-Kabel",'timeless','pc'),
    "kugelmaus.png": bonus("Kugelmaus",'timeless','pc'),
    "crt-monitor.png": bonus("CRT-Monitor",'timeless','pc'),
    "pc-tower.png": bonus("PC-Tower",'timeless','pc'),
    "pizza.png": bonus("Pizza",'timeless','both'),
    "afk.png": bonus("AFK",'timeless','both'),
    "ragequit.png": bonus("Ragequit",'timeless','both'),
    "camping.png": bonus("Camping",'timeless','both'),
    "high-ping.png": bonus("High Ping",'timeless','both'),
    "headshot.png": bonus("Headshot",'timeless','both'),
    "noob.png": bonus("Noob",'timeless','both'),
    "cheater.png": bonus("Cheater",'timeless','both')
  }

  const grid=$('#avatars'),search=$('#avatarSearch'),dice=$('#rollAvatar'),reset=$('#resetAvatars')
  const filters=[...document.querySelectorAll('.avatarFilters select')]
  const eras=[...new Set(Object.values(avatarCatalog).map(item=>item.era))].sort()
  const files=Object.keys(avatarCatalog).sort((a,b)=>avatarCatalog[a].name.localeCompare(avatarCatalog[b].name,'de',{numeric:true}))
  const tiles=new Map()
  const english=()=>document.documentElement.lang==='en'
  const title=file=>avatarCatalog[file]?.name||(english()?'Initials':'Initialen')
  const key=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
  let selected='',matches=[]
  const era=$('.avatarFilters [data-filter=era]')
  era.add(new Option('',''))
  for(const year of eras)era.add(new Option('',year))
  function updateInitials(){
    const preview=tiles.get('').firstChild
    preview.textContent=guestInitials($('#nick').value)
    preview.style.color=playerInk($('#guestColor').value)
  }
  // One tab stop for the whole grid, even when search hides the selected tile.
  function tabStop(){
    const current=tiles.get(selected)
    const stop=current.hidden?tiles.get(matches[0]):current
    for(const tile of tiles.values())tile.tabIndex=tile===stop?0:-1
  }
  grid.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
    const visible=[...tiles.values()].filter(tile=>!tile.hidden)
    const colCount=getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const pos=visible.indexOf(e.target)
    if(pos<0)return
    e.preventDefault()
    const to={ArrowLeft:pos-1,ArrowRight:pos+1,ArrowUp:pos-colCount,ArrowDown:pos+colCount,Home:0,End:visible.length-1}
    visible[to[e.key]]?.focus()
  })
  function choose(file,center=false){
    tiles.get(selected).setAttribute('aria-pressed','false')
    selected=file
    const tile=tiles.get(file)
    tile.setAttribute('aria-pressed','true')
    tabStop()
    $('#avatarChoice').textContent=(english()?'Selected · ':'Ausgewählt · ')+title(file)
    if(center&&!tile.hidden)grid.scrollTop=tile.offsetTop+(tile.offsetHeight-grid.clientHeight)/2
  }
  function filter(){
    const q=key(search.value)
    const active=filters.filter(select=>select.value)
    matches=[]
    for(const [file,tile] of tiles){
      const item=avatarCatalog[file]
      const passes=active.every(({dataset:{filter},value})=>String(item?.[filter])===value||
        (filter==='platform'&&item?.platform==='both'))
      tile.hidden=!passes||!(key(tile.title).includes(q)||key(file.slice(0,-4)).includes(q))
      if(file&&!tile.hidden)matches.push(file)
    }
    tabStop()
    grid.scrollTop=0
    grid.hidden=!matches.length&&tiles.get('').hidden
    $('#noAvatars').hidden=!grid.hidden
    dice.disabled=!matches.length
    reset.disabled=!active.length&&!search.value
    const total=files.length+(english()?' designs':reset.disabled?' Motive':' Motiven')
    $('#avatarCount').textContent=reset.disabled?total:matches.length+(english()?' of ':' von ')+total
  }
  function clear(){
    search.value=''
    for(const select of filters)select.value=''
    filter()
  }
  function localize(){
    for(const select of filters){
      select.options[0].translate=false
      select.options[0].text=english()?'All':'Alle'
    }
    for(const option of [...era.options].slice(1)){
      option.translate=false
      option.text=option.value==='timeless'?(english()?'Timeless':'Zeitlos'):option.value+(english()?'s':'er')
    }
    const first=tiles.get('')
    first.lastChild.textContent=first.title=title('')
    filter()
    choose(selected,true)
  }
  for(const file of ['',...files]){
    const button=document.createElement('button')
    button.type='button'
    button.translate=false
    button.title=title(file)
    button.setAttribute('aria-pressed','false')
    const icon=document.createElement(file?'img':'span')
    icon.setAttribute('aria-hidden','true')
    if(file){
      icon.alt=''
      icon.loading='lazy'
      icon.src='/avatars/'+file
    }
    const label=document.createElement('strong')
    label.textContent=button.title
    button.append(icon,label)
    button.onclick=()=>choose(file)
    tiles.set(file,button)
    grid.append(button)
  }
  window.addEventListener('lancadelanguage',localize)
  localize()
  $('#nick').addEventListener('input',updateInitials)
  $('#guestColor').addEventListener('input',updateInitials)
  search.oninput=filter
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
  for(const select of filters)select.onchange=filter
  reset.onclick=()=>{clear();search.focus({preventScroll:true})}
  dice.onclick=()=>{
    const pool=matches.length>1?matches.filter(file=>file!==selected):matches
    if(pool.length)choose(pool[Math.floor(Math.random()*pool.length)],true)
  }
  return {
    get value(){return selected},
    open(url){
      clear()
      updateInitials()
      const file=url?.startsWith('/avatars/')?url.slice(9):''
      choose(tiles.has(file)?file:'',true)
    }
  }
}
