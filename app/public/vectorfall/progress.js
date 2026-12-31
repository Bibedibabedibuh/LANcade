import {VERSION} from './rules.js'

// Keep the durable personal best separate from per-tab rematch comparisons.
// Persist no opponent names or replay inputs in the score history.
export function recordRun(state,id,profile,store,tab,soloBest=0){
  const me=state.players.find(p=>p.id===id)
  if(!me||state.phase!=='finished'||!me.rank||!Number.isFinite(me.metres))return
  const {tempo,mode,protect,sector,events}=state.settings
  const key='lancade.vectorfall.progress.'+JSON.stringify([VERSION,profile,mode,tempo,protect,sector,events])
  const read=db=>{try{return JSON.parse(db.getItem(key))}catch{return null}}
  const write=(db,x)=>{try{db.setItem(key,JSON.stringify(x))}catch{}}
  const run=[state.round,state.seed,id].join('/')
  const saved=read(tab)
  const validScore=score=>Array.isArray(score)&&score.length===3&&score.every(n=>Number.isSafeInteger(n)&&n>=0)
  const recent=Array.isArray(saved?.history)&&saved.history.every(entry=>Array.isArray(entry)&&validScore(entry[1]))&&
    Array.isArray(saved.summary?.pairs)&&saved.summary.pairs.every(pair=>validScore(pair?.score))&&
    [saved.summary.metres,saved.summary.clean,saved.summary.rank].every(Number.isFinite)?saved:null
  // Reconnect and repeated presentation snapshots must never score twice.
  if(recent?.run===run)return recent.summary
  const previous=recent?.summary
  const stored=read(store)
  const record=Number.isFinite(stored?.best)&&Number.isFinite(stored.topClean)?stored:null
  const metres=Math.floor(me.metres),clean=me.clean
  const best=Math.max(metres,record?.best||0,Math.floor(soloBest||0))
  const topClean=Math.max(clean,record?.topClean||0)
  const opponents=state.players.filter(q=>q.id!==id)
  const identity=q=>JSON.stringify([q.id,q.bot??null])
  const roster=opponents.map(identity).sort().join('|')
  const history=new Map(recent?.history||[])
  const pairs=opponents.map(q=>{
    const other=identity(q)
    const [wins,losses,ties]=history.get(other)||[0,0,0]
    const score=[wins+(me.rank<q.rank),losses+(me.rank>q.rank),ties+(me.rank===q.rank)]
    history.delete(other);history.set(other,score)
    return {id:q.id,score}
  })
  const summary={metres,clean,best,topClean,pairs,rank:me.rank,
    record:!!(record||soloBest)&&metres>Math.max(record?.best||0,Math.floor(soloBest||0)),
    delta:previous?metres-previous.metres:null,
    cleanDelta:previous?clean-previous.clean:null,
    places:previous&&roster&&roster===recent.roster?previous.rank-me.rank:null}
  write(store,{best,topClean})
  write(tab,{run,roster,summary,history:[...history].slice(-64)})
  return summary
}

const signed=x=>(x>0?'+':'')+x
export function progressView(summary,players,tr){
  if(!summary)return
  const {best,topClean,record,delta,cleanDelta,places,pairs}=summary
  const bestText=(record?tr('Neuer Rekord','New record'):tr('Bestweite','Best distance'))+'  '+best+' m'
  const deltaText=delta==null?tr('Erste Fahrt','First run'):tr('Zur letzten Fahrt ','Vs last run ')+signed(delta)+' m'
  const podium=pairs.filter(pair=>players.some(q=>q.id===pair.id)).map(({id,score:[wins,losses,ties]})=>{
    const q=players.find(p=>p.id===id)
    const name=q.name
    const tally=wins+' : '+losses+(ties?' · '+ties+tr(' Remis',' tied'):'')
    return {name,tally}
  })
  const bestClean=tr('Meiste saubere Manöver ','Most clean moves ')+topClean
  const gain=places?tr('Plätze ','Places ')+signed(places):bestClean
  const compact=podium.length===1?tr('Gegen ','Vs ')+podium[0].name+'  '+podium[0].tally:gain
  function fill(box,details){
    const row=document.createElement('div')
    row.className='vf-progress'
    for(const label of [bestText,deltaText,details?bestClean:compact]){
      const cell=document.createElement('span')
      cell.textContent=cell.title=label;row.append(cell)
    }
    box.append(row)
    if(!details)return
    const lines=[]
    if(cleanDelta!=null)lines.push(tr('Saubere Manöver zur letzten Fahrt ','Clean vs last run ')+signed(cleanDelta))
    if(places!=null)lines.push(tr('Plätze ','Places ')+signed(places))
    if(lines.length){
      const line=document.createElement('p');line.textContent=lines.join(' · ');box.append(line)
    }
    if(!podium.length)return
    const title=document.createElement('strong')
    title.textContent=tr('Direktvergleich · Siege : Niederlagen','Head-to-head · Wins : losses')
    box.append(title)
    const list=document.createElement('div');list.className='vf-pairs'
    for(const {name,tally} of podium){
      const pair=document.createElement('span')
      pair.textContent=name+'  '+tally;list.append(pair)
    }
    box.append(list)
  }
  return fill
}
