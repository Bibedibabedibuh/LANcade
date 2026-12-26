// Super Kart ’95 weather checklist. Match by pack and internal course ID.
// Texture or audio revisions may change the version segment in track.key.
const permissions=new Map()
function group(flags,packs){
  const allowed=new Set(flags.split(' '))
  for(const [pack,ids] of Object.entries(packs)){
    for(const id of ids.split(' '))permissions.set(pack+'/'+id,allowed)
  }
}
group('clear rain original dusk night random progressive',{
  'classic':'map-7 map-19 map-15 map-18 map-2 map-0 map-13 map-10 map-14 map-11 map-6',
  'horizons':'map-7 map-15 map-12 map-0',
  'super-circuit':'gba-4 gba-5 gba-9 gba-12 gba-8 gba-13 gba-23 gba-32 gba-33 gba-36 gba-37 gba-39 gba-41 gba-42 gba-43 gba-46 gba-47 gba-48'
})
group('clear original',{
  'classic':'map-16 map-17 map-1 map-3 map-9 map-8 map-5',
  'horizons':'map-5 map-23',
  'super-circuit':'gba-7 gba-17 gba-11 gba-15 gba-21 gba-22 gba-19 gba-34 gba-35 gba-38 gba-40 gba-45 gba-49 gba-51'
})
group('clear snow original dusk night random progressive',{
  'classic':'map-12 map-4',
  'super-circuit':'gba-16 gba-44 gba-50'
})
group('clear original dusk night random progressive',{
  'classic':'map-22 map-23 map-20 map-21',
  'horizons':'map-16 map-17 map-13 map-1 map-3 map-8 map-9 map-22 map-20 map-21',
  'super-circuit':'gba-18 gba-20 gba-14 gba-24 gba-26 gba-27'
})
group('clear sand original dusk night random progressive',{
  'horizons':'map-19 map-2 map-11',
  'super-circuit':'gba-6 gba-10'
})
group('clear original random',{
  'horizons':'map-18 map-6 map-14 map-10',
  'super-circuit':'gba-25'
})
group('clear rain original random',{
  'horizons':'map-4'
})

group('clear rain original dusk night random progressive',{deluxe:'dx-20 dx-21 dx-24 dx-25 dx-29 dx-32 dx-33 dx-34 dx-35 dx-36 dx-37 dx-41 dx-42 dx-43 dx-45 dx-48 dx-54 dx-55 dx-56'})
group('clear snow original dusk night random progressive',{deluxe:'dx-23'})
group('clear sand original dusk night random progressive',{deluxe:'dx-28 dx-31 dx-39 dx-46 dx-57'})
const fallback=new Set(['clear','original'])
export function climateFlags(track){
  const key=track?.key||''
  return permissions.get(key.slice(0,key.indexOf('/'))+'/'+track?.id)??fallback
}
