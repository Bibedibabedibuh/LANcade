// Visible on the host's arena preview only. Never cover live gameplay.
(()=>{
  const party=window.parent.PARTY
  const area=document.querySelector('#stage,.arena')
  if(!party?.host||!area)return
  const css=document.createElement('style')
  css.textContent='.roomInvite{position:absolute;right:14px;top:14px;display:block;padding:0;border:0;background:#fff;border-radius:11px;width:clamp(125px,11vw,162px);aspect-ratio:1;z-index:3;box-shadow:0 6px 21px #0009;overflow:hidden;cursor:pointer}.roomInvite img{width:100%;display:block}.arena .roomInvite{top:68px}.in-match .roomInvite,.playing .roomInvite,.roomInvite[hidden]{display:none}@media(max-width:900px),(max-height:500px){.roomInvite{display:none}}'
  document.head.append(css)
  const button=document.createElement('button'),img=new Image()
  button.className='roomInvite';button.title=img.alt='QR-Code zum Beitreten vergrößern'
  button.onclick=async()=>{
    if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}
    party.invite()
  }
  button.append(img);area.append(button)
  function refresh(){
    const src=party.qr?.()
    button.hidden=!src
    if(src&&img.getAttribute('src')!==src)img.src=src
  }
  refresh()
  setInterval(refresh,2000)
})()
