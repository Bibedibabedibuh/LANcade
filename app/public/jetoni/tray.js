let previewTray=7,previewUntil=0,heldPointer=null,moveSent=0;
function resetTray(){previewUntil=0;heldPointer=null}
function trayState(ms,t){
  if(S.fx.magnet>0)return {catchWidth:14,catchX:7,locked:true};
  const width=S.catchWidth,min=width/2,travel=14-width;
  const phase=(S.trayAnchor-min+Math.max(0,ms-S.holdUntil)*S.sweep)%(2*travel);
  const local=t<previewUntil;
  return {catchWidth:width,catchX:local?previewTray:min+travel-Math.abs(phase-travel),locked:local||S.holdUntil>ms}
}
const catchBar=$('tray');
function steer(x,send){
  if(!S?.players||!['demo','run'].includes(mode)||S.fx.magnet>0)return;
  previewTray=Math.min(14-S.catchWidth/2,Math.max(S.catchWidth/2,x));
  previewUntil=performance.now()+265;
  if(send||performance.now()-moveSent>70){
    moveSent=performance.now();request('tray',{tray:Math.round(previewTray*100),trayAck:true})
  }
}
function steerTray(e,send){
  const r=board.getBoundingClientRect();
  steer(7+((e.clientX-r.left)*900/r.width-450)/51.2994,send)
}
catchBar.onpointerdown=e=>{
  if(e.button!==0||heldPointer!==null)return;
  heldPointer=e.pointerId;catchBar.setPointerCapture(heldPointer);steerTray(e,true)
};
catchBar.onpointermove=e=>{if(heldPointer===e.pointerId)steerTray(e,false)};
catchBar.onpointerup=e=>{
  if(heldPointer!==e.pointerId)return;
  steerTray(e,true);heldPointer=null
};
catchBar.onlostpointercapture=catchBar.onpointercancel=()=>{heldPointer=null};
$('rows').addEventListener('click',e=>{
  const row=e.target.closest('[data-gift]');if(row)giftTo(row.dataset.gift)
});
$('rows').addEventListener('keydown',e=>{
  const row=e.target.closest('[data-gift]');
  if(row&&(e.key==='Enter'||e.code==='Space')){e.preventDefault();e.stopPropagation();giftTo(row.dataset.gift)}
});
