// One choice per browser. Game frames share the lobby's offline dictionary.
// Only display text changes. Never translate protocol values or input values.
;(()=>{
  'use strict'
  const root=document.documentElement
  const storageKey='lancade.language'
  const dict=parent.LANcadeEnglish
  if(!dict)return
  let lang=parent===window?'de':parent.document.documentElement.lang
  if(parent===window)try{if(localStorage.getItem(storageKey)==='en')lang='en'}catch{}
  root.lang=lang
  const source=new WeakMap()
  const attributes=['title','aria-label','aria-description','alt','placeholder','data-tip','data-label']
  const skip='style,script,noscript,textarea,code,[translate="no"],[contenteditable="true"]'
  const words=/[A-Za-zÄÖÜäöüß]/
  const cache=new Map()
  const own=s=>Object.hasOwn(dict,s)?dict[s]:null
  // Keep the title of each game, player names and input codes intact.
  const names=new Set(['Dagestan Octagon','Mini Motocross','Gib ihm Tauziehen','Galopp Blitz','Aim Gott','Kickring',
    'Pixel Plague','BRICKSTORM','Panel panic','LANcade','Jetoni Wars','Minigolf Mayhem','POGO RUSH',
    'Jetpack Jumble','Galaxy Brawl','Toybox TNT','Jump Prix','Trigger Squad',
    'Cable Clash','Chaos & Conquer','Clan Wars','Tank Tantrum','Castle Carnage'])
  const keys=new Map()
  for(const key of Object.keys(dict)){
    if(!words.test(key))continue
    const first=key.split(' ')[0]
    if(!keys.has(first))keys.set(first,[])
    keys.get(first).push(key)
  }
  for(const list of keys.values())list.sort((a,b)=>b.length-a.length)
  // Dynamic HUD labels combine fixed phrases with scores, names and bindings.
  // Match whole phrases first, using their first word to bound the work.
  function phrase(s){
    if(!words.test(s)||names.has(s)||/^(https?:|www\.|data:)/i.test(s))return s
    const exact=own(s)
    if(exact)return exact
    const join=s.match(/^Als (.+) beitreten$/)
    if(join)return 'Join as '+join[1]
    if(s.endsWith(' entfernen'))return 'Remove '+s.slice(0,-10)
    if(s.endsWith(' verlassen?'))return 'Leave '+phrase(s.slice(0,-11))+'?'
    if(s.endsWith(' für alle schließen?'))return 'Close '+phrase(s.slice(0,-20))+' for everyone?'
    if(cache.has(s))return cache.get(s)
    let result=''
    for(let i=0;i<s.length;){
      const end=s.indexOf(' ',i)
      const word=s.slice(i,end<0?s.length:end)
      const tail=s.slice(i)
      const match=keys.get(word)?.find(k=>tail.startsWith(k)&&(tail.length===k.length||/^[\s.,:!?()]/.test(tail[k.length])))
      if(match){
        result+=dict[match]
        i+=match.length
      }else{
        const base=word.replace(/^[^a-zÄÖÜßäöüA-Z]+|[^a-zA-ZäöüßÄÖÜ]+$/g,'')
        let value=own(base)
        if(!value&&base&&base===base.toUpperCase()){
          value=own(base[0]+base.slice(1).toLowerCase())?.toUpperCase()
        }
        result+=value?word.replace(base,()=>value):word
        i+=word.length
      }
      if(s[i]===' '){result+=' ';i++}
    }
    if(cache.size>=1000)cache.clear()
    cache.set(s,result)
    return result
  }
  function translate(text){
    if(lang!=='en'||typeof text!=='string'||!words.test(text)||text.length>1200)return text
    const key=text.trim().replace(/\s+/g,' ')
    const value=phrase(key)
    return key===value?text:text.replace(text.trim(),()=>value)
  }
  function update(node,attr){
    const text=attr?node.getAttribute(attr):node.data
    if(!text)return
    const prev=source.get(node)?.[attr]
    if(lang==='en'&&prev?.en===text)return
    const original=prev?.en===text?prev.de:text
    const next=translate(original)
    if(lang==='en'&&next!==original){
      if(!source.has(node))source.set(node,Object.create(null))
      source.get(node)[attr]={de:original,en:next}
    }
    if(next===text)return
    if(attr)node.setAttribute(attr,next)
    else node.data=next
  }
  function visit(node){
    if(node.nodeType===3){
      if(!words.test(node.data)||node.parentElement?.closest(skip))return
      if(parent.PARTY?.isPlayerName(node.data.trim())&&node.parentElement?.closest('[data-lc-player],.person,#gameProfile,.player-name'))return
      update(node,null)
    }else if(node.nodeType===1&&!node.matches(skip)){
      for(const attr of attributes)if(node.hasAttribute(attr))update(node,attr)
      // Options without explicit values otherwise acquire a translated value.
      if(node.tagName==='OPTION'&&!node.hasAttribute('value'))node.value=node.text
      for(const child of node.childNodes)visit(child)
    }
  }
  const observer=new MutationObserver(records=>{
    for(const entry of records){
      if(!entry.target.isConnected)continue
      if(entry.type==='attributes'){
        if(!entry.target.closest(skip))update(entry.target,entry.attributeName)
      }else if(entry.type==='characterData')visit(entry.target)
      else for(const child of entry.addedNodes)if(child.isConnected)visit(child)
    }
  })
  function apply(value){
    observer.disconnect()
    root.lang=lang=value
    visit(root)
    if(lang==='en')observer.observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attributes})
    for(const btn of document.querySelectorAll('button.language'))btn.setAttribute('aria-pressed',String(lang==='en'))
    window.dispatchEvent(new Event('lancadelanguage'))
  }
  if(parent===window){
    document.addEventListener('click',event=>{
      if(!event.target.closest('button.language'))return
      apply(lang==='en'?'de':'en')
      try{localStorage.setItem(storageKey,lang)}catch{}
    })
  }
  window.lancadeText=translate
  if(parent!==window&&lang==='en'){
    // Games also draw instructions and scores on canvas. Measure the same
    // string we draw, including when lettering has both a stroke and a fill.
    for(const method of ['measureText','fillText','strokeText']){
      const original=CanvasRenderingContext2D.prototype[method]
      CanvasRenderingContext2D.prototype[method]=function(text,...args){
        const label=typeof text==='string'&&words.test(text)&&!parent.PARTY?.isPlayerName(text)?translate(text):text
        return original.call(this,label,...args)
      }
    }
  }
  document.addEventListener('DOMContentLoaded',()=>{
    if(lang==='en')apply(lang)
    else for(const btn of document.querySelectorAll('button.language'))btn.setAttribute('aria-pressed','false')
  },{once:true})
})()
