'use strict';

let jetoniPadActive=false,jetoniPadHint='';
function padLabel(id){
  const keys=window.parent.PARTY.keys;
  return keys.padLabel('jetoni',id)||keys.padLabel('jetoniMenu',id)||keys.padLabel('jetoniWheel',id)
}
function jetoniPadGuide(){
  const key=id=>'<b>'+esc(padLabel(id))+'</b>';
  return '<div class="card" id="padGuide"><b>Gamepad</b> · Tasten → Jetoni Wars → Gamepad<br>'+
    key('left')+' oder '+key('stepLeft')+' · Bahn links<br>'+
    key('right')+' oder '+key('stepRight')+' · Bahn rechts<br>'+
    key('drop')+' · Einwerfen &nbsp; '+key('spin')+' · Pechrad<br>'+
    key('trayLeft')+' und '+key('trayRight')+' · Fangschale<br>'+
    key('shop')+' · Shop &nbsp; '+key('auto')+' · Auto &nbsp; '+key('boss')+' · Boss<br>'+
    key('bank')+' · Kasse &nbsp; '+key('menu')+' · Menü<br>'+
    '<b>Im Menü</b> · '+key('menuUp')+' und '+key('menuDown')+' wählen, '+
    key('menuLeft')+' und '+key('menuRight')+' ändern, '+key('confirm')+' bestätigen, '+key('back')+' zurück.</div>'
}

function padMenu(){
  modal('pad','Jetoni Wars',jetoniPadGuide()+
    '<button class="full pink" id="padResume">Weiterspielen</button>'+
    '<button class="full" id="padLan">Jetoni-Lobby</button>'+
    '<button class="full" id="padHelp">Spielregeln</button>'+
    '<button class="full" id="padSound">Ton '+(muted?'einschalten':'ausschalten')+'</button>'+
    (host()&&!party.session?'<button class="full" id="padRestart">Neustart …</button>':''));
  on('padResume',closeDialog);
  on('padLan',showLobby);
  on('padHelp',help);
  on('padSound',()=>{$('sound').click();padMenu()});
  on('padRestart',restartMenu)
}

// Keep controller selection separate from keyboard focus and the mobile keyboard.
const pollJetoniPad=(()=>{
  let choice=null,previous=[],direction='',repeatAt=0,lastTime=0,context='',index=null;
  let suspended=false,trayMoving=false;
  const held=new Set();
  let layout;
  function refresh(){
    const keys=window.parent.PARTY?.keys;
    if(!keys)return;
    layout={...keys.padLayout('jetoni'),...keys.padLayout('jetoniMenu'),...keys.padLayout('jetoniWheel')};
    const first=id=>padLabel(id).split(' / ')[0];
    jetoniPadHint=first('drop')+' Wurf · '+first('shop')+' Shop · '+first('auto')+' Auto · '+first('menu')+' Menü';
    if(shown==='pad')$('padGuide').outerHTML=jetoniPadGuide();
    pause()
  }
  window.addEventListener('lancade-keys',refresh);
  refresh();
  function mark(el){
    if(choice===el)return;
    choice?.removeAttribute('data-pad-choice');
    choice=el;
    if(!el)return;
    el.setAttribute('data-pad-choice','');
    if(shown!=='help'&&shown!=='barHelp')el.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function deactivate(){
    mark(null);
    jetoniPadActive=false
  }
  document.addEventListener('pointerdown',deactivate,true);
  document.addEventListener('keydown',deactivate,true);
  function pause(){suspended=true;repeatAt=0;trayMoving=false;mark(null)}
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',pause);

  function controls(root){
    return [...root.querySelectorAll('button,input,select')].filter(el=>
      !el.matches('#cashLess,#cashMore,#giftLess,#giftMore')&&
      (!el.disabled||el.matches('[data-send],#nextAward'))&&el.getClientRects().length)
  }
  function select(root,step=0){
    const items=controls(root);
    if(!items.length)return mark(null);
    const i=items.indexOf(choice);
    if(i<0){
      const preferred=items.find(el=>el.matches('#start,#cancelRestart,#nextAward,#again'))||
        items.find(el=>el.matches('#mins,#target,#percent'));
      mark(preferred||items[0])
    }else if(step)mark(items[(i+step+items.length)%items.length])
  }
  function adjust(el,step){
    if(el.tagName==='SELECT'){
      const options=[...el.options].filter(o=>!o.disabled);
      if(!options.length)return;
      const i=options.findIndex(o=>o.selected);
      el.value=options[i<0?0:(i+step+options.length)%options.length].value;
      el.dispatchEvent(new Event('change'))
    }else if(el.id==='mins'){
      el.value=durationLabel(Math.max(1,Math.min(1440,(parseTime(el.value)||S.minutes)+step)));
      el.oninput()
    }else if(el.type==='number'){
      step>0?el.stepUp():el.stepDown();
      el.dispatchEvent(new Event('input'))
    }else if(el.type==='checkbox'){
      if(el.checked!==(step>0))el.click()
    }
  }
  function menuInput(root,dir,pressed){
    if(pressed('back')){
      if(shown==='result'){if($('statistics').open)$('statistics').close()}
      else if(shown==='purchase'||shown==='barHelp')pocketShop();
      else if(shown==='join')$('returnParty').click();
      else if($('back'))$('back').click();
      else closeDialog();
      return
    }
    if(!choice||!root.contains(choice)||choice.hidden)select(root);
    if(!choice)return;
    if(dir){
      const step=dir==='up'||dir==='left'?-1:1;
      if((dir==='left'||dir==='right')&&choice.matches('input,select'))adjust(choice,step);
      else select(root,step)
    }
    if(pressed('confirm')){
      if(choice.matches('select,input:not([type=checkbox])'))adjust(choice,1);
      else choice.click()
    }
  }
  function readDirection(value,menu){
    const x=menu?value('menuRight')-value('menuLeft'):value('right')-value('left');
    const y=menu?value('menuDown')-value('menuUp'):0;
    if(Math.max(Math.abs(x),Math.abs(y))<(direction ? .35 : .55))return '';
    if(Math.abs(x)>=Math.abs(y))return x<0?'left':'right';
    return y<0?'up':'down'
  }
  return now=>{
    if(!S||!navigator.getGamepads||document.hidden||!document.hasFocus()||
       socket?.readyState!==WebSocket.OPEN||!$('connect').hidden){
      if(!suspended)pause();
      return
    }
    let pads;
    try{pads=navigator.getGamepads()}catch{deactivate();pause();return}
    const pad=Array.from(pads).find(p=>p&&p.connected!==false&&p.mapping==='standard');
    if(!pad){
      if(index!==null){index=null;deactivate();pause()}
      return
    }
    const dt=Math.min(50,now-lastTime);
    lastTime=now;
    const stats=$('statistics');
    const root=shown==='result'?(stats?.open?stats:finalView?.root):shown?$('body'):null;
    const phase=[S.round,mode,shown,root?.dataset.stage,stats?.open].join('/');
    // Keep analog strength for tray and scrolling. Track physical edges across
    // screens so a held throw cannot also confirm a purchase or spin the wheel.
    const values=pad.buttons.map(b=>b.pressed?1:0);
    for(let i=0;i<4;i++){
      const axis=pad.axes[i]||0;
      values[32+2*i]=Math.max(0,-axis);
      values[33+2*i]=Math.max(0,axis)
    }
    const skip=suspended||(index!==null&&index!==pad.index);
    if(skip||context!==phase){
      // E.g. D-pad up opens the bank and also moves the menu cursor.
      // Re-arm each held control only after it returns to neutral.
      values.forEach((value,i)=>{if(value>.2&&(skip||previous[i]))held.add(i)});
      repeatAt=0;mark(null);trayMoving=false
    }
    for(const i of held){
      if(!(values[i]>.2))held.delete(i);
      else values[i]=0
    }
    const value=id=>Math.max(...layout[id].map(code=>values[code]||0));
    const buttons=values.map((v,i)=>v>=(previous[i] ? .35 : .55));
    const next=readDirection(value,!!root);
    context=phase;
    suspended=false;index=pad.index;
    const old=previous;
    previous=buttons;
    const fresh=i=>buttons[i]&&!old[i];
    const pressed=id=>layout[id].some(fresh);
    let dir='';
    if(!skip&&next&&(next!==direction||repeatAt&&now>=repeatAt)){
      dir=next;repeatAt=now+(next===direction?135:350)
    }
    direction=next;
    if(skip){repeatAt=0;return}
    const x=root?value('shopTrayRight')-value('shopTrayLeft'):value('trayRight')-value('trayLeft');
    const y=root?value('scrollDown')-value('scrollUp'):0;
    const moving=Math.abs(x)>.22;
    if(dir||moving||Math.abs(y)>.3||buttons.some((_,i)=>fresh(i)))jetoniPadActive=true;
    if(!jetoniPadActive)return;
    if(mustSpin()){
      if(pressed('spin')&&S.raid.slot<0)$('spin')?.click();
      return
    }
    const playing=mode==='run'||mode==='demo';
    if(playing&&(!shown||shown==='purchase'||shown==='pocket')){
      if(shown?pressed('shopLeft'):pressed('stepLeft')||dir==='left')selectSlot(lane-1);
      else if(shown?pressed('shopRight'):pressed('stepRight')||dir==='right')selectSlot(lane+1);
      if((moving||trayMoving)&&heldPointer===null){
        const center=trayState(sceneTime+now-lastSync,now).catchX;
        steer(center+(moving?x*dt*.009:0),!trayMoving||!moving)
      }
      trayMoving=moving;
      if(pressed(shown?'shopDrop':'drop')){fixedLane=true;drop();return}
    }
    if(root){
      if(Math.abs(y)>.3){
        const pane=stats?.open?$('statTable'):shown==='result'?$('ranks'):
          shown==='purchase'?root.querySelector('.recipientList'):root.parentElement;
        pane.scrollTop+=y*dt*.65
      }
      menuInput(root,dir,pressed);
      return
    }
    if(!playing){
      if(mode==='lobby'&&(pressed('confirm')||pressed('menu')))showLobby();
      return
    }
    if(S.lastPush)return;
    if(pressed('menu'))padMenu();
    else if(pressed('help'))help();
    else if(pressed('shop'))pocketShop();
    else if(pressed('auto'))drop(true);
    else if(pressed('boss'))chooseTarget();
    else if(pressed('bank'))$('social').click()
  }
})();
