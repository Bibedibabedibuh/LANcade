import {chaosOptions} from './brickstorm/chaos-options.js'

// DOM-backed rules use stable option values. Values and dependencies are
// supplied by the game's own controls, including dynamically populated lists.
// Keep the default values independent of the current room and its leader.
export const nativePresets={
  chaosconquer:{fields:{battleMode:'ffa',teamCount:'2',rotate:false,minutes:'8',landscape:'desert',dayNight:false,weather:false}},
  galopp:{radios:{course:['#course input','classic']}},
  bugbusters:{fields:{mode:'sprint',bugs:'15',speed:'650',seconds:'120',wins:'1',hold:false,four:false,repeat:false}},
  brickstorm:{
    groups:{rules:['#rules','value','storm'],goal:['#goal','value','last']},
    fields:{speed:'2',minutes:'3',wins:'1',strength:'1',same:true,extra:false,chain:false,
      auto:false,sudden:false,chaos:false,feverMode:true,comeback:true,finale:true,
      ...Object.fromEntries(chaosOptions.map(({key})=>[key,true]))}
  },
  cableclash:{
    radios:{arena:['#maps input','classic']},
    fields:{duration:'120',speed:'1',mode:'length',lives:'3',powers:true,events:true,retain:true,
      wrap:false,tunnels:false,obstacles:false}
  },
  dagebaem:{groups:{'mode-options':['.mode-options','mode','ffa'],sizes:['.sizes','size','medium']}},
  hoehenrausch:{fields:{seconds:'120',contact:'1',powers:'1',assist:'1',hazards:'1',course:''}},
  jetoni:{fields:{mins:'5 min',startCash:'50',rubberBand:true}},
  jetpackjumble:{fields:{mode:'party'}},
  jumpprix:{fields:{zone:'all',targetCount:'5',minutes:'15',events:'on',areaCount:'1',contest:'mixed',weather:'clear',daylight:'cycle'}},
  kickring:{groups:{
    size:['#size','value','1'],ballCount:['#ballCount','value','1'],obstacles:['#obstacles','value','0'],
    minutes:['#minutes','value','120'],stunMs:['#stunMs','value','820'],goalMs:['#goalMs','value','2050']
  }},
  kronenkrawall:{fields:{mode:'crown',minutes:'30',theme:'0',wealth:'1',speed:'1',protect:'1',magic:true,heroes:true,assist:true,events:true}},
  vectorfall:{fields:{mode:party=>!party.session&&document.querySelectorAll('#roster>.seat').length===1?'solo':'standard',sector:'-1',tempo:'100',protect:'15',events:true,repeat:false}},
  funtracks:{fields:{raceMode:'solo',sprintMinutes:'5',track:'0',daylight:'original',mirror:false,weather:false,obstacles:true}},
  motocross:{fields:{raceMode:'classic',trackDesign:'alpine',pursuit:'normal'}},
  panic:{groups:{modes:['#modes','mode','time']},fields:{speed:'1',gameLevel:'1'}},
  rohrkrepierer:{fields:{variant:'0',teams:'2',map:'0',duration:'180',wind:'5',bounty:'2',tiebreak:false,
    combat:'0',turnTime:'20',turnDrive:'5',turnShots:'1',turnWind:'1',turnEscape:'3',turnDrops:'1',turnFlood:'10',turnRounds:'12',turnPlan:true,turnSlow:true}},
  rtminigolf:{fields:{tour:'0',scoreMode:'strokes',contacts:true,seconds:'80'}},
  toyboxtnt:{fields:{mode:party=>party.session?'classic':'revenge',switches:true}},
  triggerfriends:{fields:{
    mode:'3',winTarget:'5',roundTime:'90',buyTime:'10',switchAt:'4',fuse:'35',plantTime:'3',defuseTime:'8',
    teams:'0',friendlyFire:false,lives:'3',waveDuration:'0',strength:'0',zombieCount:'0',
    arenaChoice:'0',layout:'0',duration:'0',goal:'0'
  }}
}

const adapters=new Map()

// A game can supply a compound option, such as a custom mode or an arena picker.
export function registerRoomSettings(id,adapter){
  adapters.set(id,adapter)
  window.dispatchEvent(new Event('lancaderoomsettings'))
}

const active='[aria-pressed=true],.selected,.active'
const editable=':enabled:not([hidden],[inert])'

export function roomSettings(root,id,party){
  const adapter=()=>adapters.get(id)
  const {fields={},groups={},radios={}}=nativePresets[id]||{}
  const bindings=[]
  for(const [key,[selector,prop,value]] of Object.entries(groups)){
    const buttons=()=>Array.from(root.querySelector(selector)?.children||[]).filter(el=>el.matches('button'))
    const keyOf=button=>prop==='value'?(button.dataset.value??button.value):button.dataset[prop]
    bindings.push({
      key,value,
      read:()=>{const button=buttons().find(el=>el.matches(active));return button&&keyOf(button)},
      write(saved){
        const choices=buttons()
        // Older presets stored choice button positions.
        const button=Number.isInteger(saved)?choices[saved]:choices.find(el=>keyOf(el)===saved)
        if(!button||button.matches(active))return
        if(button.matches(editable))button.click()
        else return false
      }
    })
  }
  for(const [key,[selector,value]] of Object.entries(radios)){
    const inputs=()=>Array.from(root.querySelectorAll(selector))
    bindings.push({
      key,value,
      read:()=>inputs().find(input=>input.checked)?.value,
      write(saved){
        const input=inputs().find(el=>el.value===saved)
        if(input&&!input.checked&&input.matches(editable))input.click()
      }
    })
  }
  for(const [key,value] of Object.entries(fields)){
    const field=()=>root.querySelector('#'+key)
    const property=el=>el.type==='checkbox'?'checked':'value'
    bindings.push({
      key,value,
      read:()=>{const el=field();return el?.[property(el)]},
      write(saved){
        const el=field()
        if(!el)return
        const prop=property(el)
        // Older Tank Tantrum rounds stored the two select values as strings.
        if((key==='tiebreak'||key==='friendlyFire')&&['0','1'].includes(saved))saved=saved==='1'
        if(el[prop]===saved||typeof el[prop]!==typeof saved)return
        if(!el.matches(editable))return false
        if(el.options&&![...el.options].some(opt=>!opt.disabled&&!opt.hidden&&opt.value===saved))return false
        const before=el[prop]
        el[prop]=saved
        if(el.validity&&!el.validity.valid){
          el[prop]=before
          return
        }
        el.dispatchEvent(new Event('input',{bubbles:true}))
        el.dispatchEvent(new Event('change',{bubbles:true}))
      }
    })
  }
  let revision=0
  return {
    available:()=>bindings.length>0||adapters.has(id),
    defaults:()=>{
      const values=Object.fromEntries(bindings.map(({key,value})=>[key,typeof value==='function'?value(party):value]))
      return {...values,...adapter()?.defaults()}
    },
    read:()=>{
      const entries=bindings.map(binding=>[binding.key,binding.read()])
      return {...Object.fromEntries(entries.filter(([,value])=>value!==undefined)),...adapter()?.read()}
    },
    apply(values){
      const request=++revision
      adapter()?.apply(values)
      let pending=bindings.filter(binding=>Object.hasOwn(values,binding.key))
      const deadline=performance.now()+800
      function replay(){
        if(request!==revision||!root.isConnected||!party.host||party.watching)return
        pending=pending.filter(binding=>binding.write(values[binding.key])===false)
        // The game can enable dependent controls in its next server snapshot.
        if(pending.length&&performance.now()<deadline)requestAnimationFrame(replay)
      }
      replay()
    },
    cancel(){revision++;adapter()?.cancel?.()}
  }
}
