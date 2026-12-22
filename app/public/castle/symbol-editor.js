// The same model and interface run inside Castle Carnage and in the offline overview.
export function createAssignments(entries,choices,storageKey='castle.symbols.v1'){
 const defaults=entries.map(e=>e.id),valid=new Set(choices.map(c=>c.id))
 let changes=new Map(),history=[],saved=true
 const current=id=>changes.get(id)??id
 const code=()=>'CC1'+[...changes].map(([a,b])=>' '+a+'='+b).join('')
 function decode(text){
  const [version,...pairs]=text.trim().split(/\s+/)
  if(version!=='CC1'||pairs.length>entries.length)throw Error('Kein gültiger Castle-Carnage-Code.')
  const map=new Map()
  for(const pair of pairs){
   const [old,image]=pair.split('=').map(Number)
   const id=({86:210,1040:117,12:2,209:214})[old]??old
   if(!/^\d{1,4}=\d{1,4}$/.test(pair)||!defaults.includes(id)||!valid.has(image)||map.has(id)||image===id)
    throw Error('Unbekannte oder ungültige Zuordnung.')
   map.set(id,image)
  }
  if(new Set(defaults.map(id=>map.get(id)??id)).size!==defaults.length)throw Error('Ein Symbol ist doppelt belegt.')
  return map
 }
 try{
  const stored=localStorage.getItem(storageKey)
  if(stored)changes=decode(stored)
 }catch{saved=false}
 function commit(next,remember=true){
  if(remember){
   history.push(changes)
   if(history.length>100)history.shift()
  }
  changes=next
  try{localStorage.setItem(storageKey,code());saved=true}catch{saved=false}
 }
 function assign(id,image){
  if(!defaults.includes(id)||!valid.has(image)||current(id)===image)return
  const next=new Map(changes)
  const set=(a,b)=>a===b?next.delete(a):next.set(a,b)
  const other=defaults.find(k=>current(k)===image)
  if(other!==undefined)set(other,current(id))
  set(id,image)
  commit(next)
 }
 return {current,assign,code,restore:text=>commit(decode(text)),reset:()=>commit(new Map()),
  undo:()=>{if(history.length)commit(history.pop(),false)},
  get canUndo(){return !!history.length},get count(){return changes.size},get saved(){return saved}}
}

export function mountEditor(root,entries,choices,model,onChange,close){
 const byId=new Map(choices.map(c=>[c.id,c]))
 const groups=[...new Set(entries.map(e=>e.group))]
 const $=sel=>root.querySelector(sel)
 const label=e=>e.group+' · '+e.name+(/Rang/.test(e.note)?' · '+e.note:'')
 const title=c=>c.code+(c.name?' · '+c.name:'')
 const matches=(query,...values)=>query.trim().toLowerCase().split(/\s+/).every(q=>values.join(' ').toLowerCase().includes(q))
 function icon({x,y,cols,rows,sheet}){
  return '<i aria-hidden="true" class="'+sheet+'" style="background-size:'+cols*100+'% '+rows*100+
   '%;background-position:'+x*100/Math.max(1,cols-1)+'% '+y*100/Math.max(1,rows-1)+'%"></i>'
 }
 root.innerHTML=`
 <div class="book">
  <header><div><b>CASTLE CARNAGE</b><h1>Symbolbelegung</h1></div>
   <div class="tools"><button id="undo">Rückgängig</button><button id="transfer">Code übertragen</button>
    <button id="reset">Zurücksetzen</button>`+(close?'<button class="mint" id="done">Fertig</button>':'')+`</div>
  </header>
  <div class="filters"><input type="search" id="query" placeholder="Name, Klasse oder Nummer suchen" aria-label="Zuordnung suchen">
   <select id="group" aria-label="Bereich"><option value="">Alle Bereiche</option><option value="crests">Neue Motive</option><option value="commands">Befehle und Sternenregen</option><option value="warrior">Kriegerporträt</option>`+groups.map(g=>'<option>'+g+'</option>').join('')+`</select>
   <button id="zoom" aria-pressed="false" title="Symbole doppelt so groß anzeigen">2×</button>
   <button id="changed" aria-pressed="false"></button><output id="count"></output></div>
  <div id="list"></div>
  <footer><span id="bookStatus" role="status"></span><span>`+(close?'Gilt nur für deine Ansicht.':'Zum Übernehmen in LANcade „Code übertragen“ wählen.')+`</span></footer>
 </div>
 <dialog id="picker" aria-labelledby="job">
  <header><div><b id="section"></b><h2 id="job"></h2></div><button data-close>Abbrechen</button></header>
  <div class="compare"><div id="before"></div><span>→</span><div id="after"></div></div>
  <div class="filters"><input type="search" id="find" placeholder="Motiv, Belegung oder Nummer" aria-label="Ersatz suchen">
   <select id="pool" aria-label="Bildquelle"><option value="">Alle Motive</option><option value="free">Nur freie</option><option value="used">Belegte</option>
   <option value="crests">Neue Motive</option><option value="commands">Befehle und Sternenregen</option><option value="warrior">Kriegerporträt</option><option value="symbols">Galerie</option><option value="portrait">Grundset</option><option value="goods-hd">Verbrauchsgüter</option></select>
   <button id="original">Standardmotiv</button></div>
  <div id="options"></div>
  <footer><span id="conflict" role="status"></span><button class="mint" id="apply">Zuweisen</button></footer>
 </dialog>
 <dialog id="exchange" aria-labelledby="exchangeLabel">
  <h2 id="exchangeLabel">Belegung übertragen</h2>
  <p>Den Code hier kopieren und im anderen Fenster unter „Symbole“ → „Code übertragen“ einfügen. Beim Laden wird die gesamte persönliche Belegung ersetzt.</p>
  <textarea id="code" aria-label="Belegungscode" spellcheck="false"></textarea>
  <p id="message" role="status"></p><div class="tools"><button data-close>Schließen</button><button id="copy">Kopieren</button><button class="mint" id="load">Code laden</button></div>
 </dialog>
 <dialog id="confirm" aria-labelledby="resetLabel"><h2 id="resetLabel">Standardbelegung wiederherstellen?</h2>
  <p>Alle persönlichen Zuordnungen werden zurückgesetzt.</p>
  <div class="tools"><button data-close>Abbrechen</button><button id="all" class="mint">Zurücksetzen</button></div></dialog>`
 const list=$('#list'),picker=$('#picker'),options=$('#options'),exchange=$('#exchange')
 const image=e=>byId.get(model.current(e.id))
 let slot,picked,changedOnly=false
 function render(){
  const group=$('#group').value
  const rows=entries.filter(e=>(!group||e.group===group||image(e).sheet===group)&&(!changedOnly||e.id!==model.current(e.id))
    &&matches($('#query').value,label(e),e.note,title(image(e))))
  $('#changed').textContent='Geändert · '+model.count
  $('#changed').setAttribute('aria-pressed',String(changedOnly))
  $('#count').textContent=rows.length+' / '+entries.length
  $('#undo').disabled=!model.canUndo
  $('#reset').disabled=!model.count
  list.innerHTML=groups.map(group=>{
   const set=rows.filter(e=>e.group===group)
   if(!set.length)return ''
   return '<section><h3>'+group+'</h3><div class="cards">'+set.map(e=>{
    const pic=image(e)
    return '<button data-slot="'+e.id+'" title="'+[e.detail,title(pic)].filter(Boolean).join(' · ')+'" class="'+(pic.id===e.id?'':'custom')+'">'+
     icon(pic)+'<span><strong>'+e.name+'</strong><small>'+(e.note?e.note+' · ':'')+pic.code+'</small></span></button>'
   }).join('')+'</div></section>'
  }).join('')||'<p class="empty">Keine passenden Zuordnungen. Ändere die Filter oder die Suche.</p>'
  $('#bookStatus').textContent=!model.saved?'Nur für diese Sitzung aktiv. Sichere den Code.':model.count?'Lokal gespeichert · '+model.count+' geändert':'Wähle ein Symbol zum Ändern.'
 }
 function update(){
  render()
  onChange?.()
 }
 function filter(){list.scrollTop=0;render()}
 $('#query').oninput=$('#group').onchange=filter
 $('#zoom').onclick=()=>$('#zoom').setAttribute('aria-pressed',String(list.classList.toggle('large')))
 $('#changed').onclick=()=>{changedOnly=!changedOnly;filter()}
 $('#undo').onclick=()=>{model.undo();update()}
 $('#reset').onclick=()=>$('#confirm').showModal()
 $('#all').onclick=()=>{model.reset();$('#confirm').close();changedOnly=false;update()}
 if(close)$('#done').onclick=close
 for(const button of root.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close()
 const owner=id=>entries.find(e=>model.current(e.id)===id)
 function preview(){
  const other=owner(picked)
  const same=other===slot
  $('#after').innerHTML=icon(byId.get(picked))+'<span>'+title(byId.get(picked))+'</span>'
  $('#conflict').textContent=same?'Goldener Punkt = belegt. Mit „Tauschen“ wechseln beide Motive den Platz.':other?
   label(other)+' erhält '+image(slot).code+'.':'Freies Motiv · '+image(slot).code+' wird frei.'
  $('#apply').disabled=same
  $('#apply').textContent=other&&!same?'Tauschen':'Zuweisen'
  for(const el of options.querySelectorAll('button'))el.setAttribute('aria-pressed',String(+el.dataset.pick===picked))
 }
 function pool(){
  const source=$('#pool').value
  let html=''
  for(const pic of choices){
   const taken=owner(pic.id),use=taken?label(taken):'Frei'
   if(source==='used'?!taken:source==='free'?taken:source&&source!==pic.source&&source!==pic.sheet)continue
   if(!matches($('#find').value,title(pic),use))continue
   const tip=title(pic)+' · '+use
   html+='<button data-pick="'+pic.id+'" title="'+tip+'" aria-label="'+tip+'" class="'+(taken?'taken':'')+'">'+icon(pic)+'<small>'+pic.code+'</small></button>'
  }
  options.innerHTML=html||'<p class="empty">Keine passenden Motive.</p>'
  options.scrollTop=0
  preview()
 }
 list.onclick=event=>{
  const card=event.target.closest('button[data-slot]')
  if(!card)return
  slot=entries.find(e=>e.id===+card.dataset.slot)
  picked=model.current(slot.id)
  $('#section').textContent=slot.group+(slot.note?' · '+slot.note:'')
  $('#job').textContent=slot.name
  $('#before').innerHTML=icon(image(slot))+'<span>'+title(image(slot))+'</span>'
  $('#original').disabled=picked===slot.id
  $('#find').value=$('#pool').value=''
  picker.showModal()
  pool()
 }
 $('#original').onclick=()=>{picked=slot.id;preview()}
 $('#pool').onchange=$('#find').oninput=pool
 options.onclick=e=>{
  const item=e.target.closest('button[data-pick]')
  if(item){picked=+item.dataset.pick;preview()}
 }
 $('#apply').onclick=()=>{
  model.assign(slot.id,picked)
  picker.close()
  update()
  list.querySelector('[data-slot="'+slot.id+'"]')?.focus({preventScroll:true})
 }
 $('#transfer').onclick=()=>{
  $('#code').value=model.code()
  $('#message').textContent=''
  exchange.showModal()
  $('#code').select()
 }
 $('#copy').onclick=async()=>{
  $('#code').select()
  try{await navigator.clipboard.writeText($('#code').value);$('#message').textContent='Code kopiert.'}
  catch{$('#message').textContent='Mit Strg+C kopieren.'}
 }
 $('#load').onclick=()=>{
  try{model.restore($('#code').value)}catch(e){$('#message').textContent=e.message;return}
  exchange.close()
  changedOnly=false
  update()
 }
 render()
}
