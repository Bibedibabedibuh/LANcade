// Both Windows pickers listen only while their dialog is open. The server
// filters player and TV announcements separately even on the same host.
export function createHostSearch(dialog,send,type,select){
  const tv=type==='findTV'
  const hosts=dialog.querySelector('.lanHosts')
  const status=dialog.querySelector('.hostSearchState')
  const retry=dialog.querySelector('.hostSearchBar button')
  const rows=new Map()
  function scan(){
    rows.clear()
    hosts.replaceChildren()
    status.textContent=tv?'Suche nach TV-Übertragungen …':'Suche nach Partys im LAN …'
    retry.disabled=true
    send({type,start:true})
  }
  function receive({host,version,name,done,error}){
    if(!dialog.open||!retry.disabled)return
    if(done){
      retry.disabled=false
      if(error)status.textContent=tv?'Suche nicht verfügbar. Gib den TV-Link ein.':'Suche nicht verfügbar. Gib die Adresse des Hosts ein.'
      else if(hosts.childElementCount)status.textContent=''
      else status.textContent=tv?'Kein TV-Host gefunden. Prüfe die TV-Freigabe oder gib den Link ein.':'Keine Party gefunden. Prüfe die LAN-Verbindung oder gib die Adresse ein.'
      return
    }
    let row=rows.get(host)
    if(!row){
      row=document.createElement('button')
      row.className='soft'
      row.translate=false
      row.onclick=()=>select(host)
      rows.set(host,row)
      hosts.append(row)
    }
    const label=document.createElement('b')
    if(name){
      const nick=document.createElement('bdi')
      nick.textContent=name
      const address=document.createElement('small')
      address.textContent=host
      label.append(nick,address)
    }else label.textContent=host
    const info=document.createElement('span')
    info.textContent='v'+version+'   ↗'
    row.replaceChildren(label,info)
  }
  retry.onclick=scan
  dialog.addEventListener('close',()=>{
    if(retry.disabled&&!dialog.open)send({type,start:false})
  })
  return {receive,scan,close(){retry.disabled=false;dialog.close()}}
}
