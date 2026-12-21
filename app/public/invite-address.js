// Accept literal IPv4 only. Never copy credentials, arbitrary paths or fragments
// from a pasted invitation into a navigation or a reverse proxy configuration.
export function partyAddress(value,externalOnly=false){
  if(typeof value!=='string')throw Error('Adresse fehlt')
  const match=/^(?:(https?):\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::([0-9]{1,5}))?\/?(\?[^#]*)?$/i.exec(value.trim())
  if(!match)throw Error('Ungültige Adresse')
  const [,scheme,ip,port,query]=match,octets=ip.split('.').map(Number)
  const [a,b]=octets
  if(octets.some(n=>n>255)||octets.join('.')!==ip||a===0||a===127||a>=224||
    a===100&&b>=64&&b<=127||port&&(!Number(port)||Number(port)>65535))throw Error('Ungültige IPv4-Adresse')
  const local=a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254
  const protocol=local?'http':'https'
  if(scheme&&scheme.toLowerCase()!==protocol||externalOnly&&(local||query))throw Error('Ungültiger Zugang')
  return new URL(protocol+'://'+ip+':'+(port||(local?8787:443))+'/'+(query||''))
}
