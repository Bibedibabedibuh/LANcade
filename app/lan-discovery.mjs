import {createSocket} from 'node:dgram'
import {isIPv4} from 'node:net'
import {networkInterfaces} from 'node:os'

// /1 is the original format. /2 adds only the current lobby display name.
// Always derive the destination address from the packet source.
const validName=name=>typeof name==='string'&&name.length>0&&name===name.trim()&&
  !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\ud800-\udfff\ufffd]/u.test(name)&&[...name].length<=24
export function announcement(url,version,tv=false,name){
  const match=/^http:\/\/([0-9.]+):([0-9]+)\/$/.exec(url)
  if(!match||!isIPv4(match[1])||!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(match[1]))return null
  const port=Number(match[2])
  if(port<8787||port>8816||!/^\d{1,4}\.\d{1,3}\.\d{1,3}$/.test(version))return null
  const tag=tv?'LANcadeTV':'LANcade'
  const named=validName(name)
  return {address:match[1],data:tag+(named?'/2 ':'/1 ')+port+' '+version+(named?' '+name:'')}
}

// Only the datagram source can supply the address. Reuse the sender's exact
// format and port restrictions, and accept only directly connected subnets.
export function lanHost(source,message,interfaces,tv=false){
  if(!isIPv4(source)||message.length>128)return null
  const [,port,version,name]=/^\S+ ([0-9]{4}) (\S+)(?: (.+))?$/.exec(message)??[]
  if(!port)return null
  const host=source+':'+port
  if(announcement('http://'+host+'/',version,tv,name)?.data!==message)return null
  const ip=source.split('.').map(Number)
  for(const {address,netmask,internal,family} of interfaces){
    if(internal||family!=='IPv4'||!isIPv4(netmask)||netmask==='0.0.0.0')continue
    const mask=netmask.split('.').map(Number)
    if(address.split('.').every((part,i)=>!((part^ip[i])&mask[i])))return name?{host,version,name}:{host,version}
  }
  return null
}

export function findHosts(ownPort,tv,report){
  const udp=createSocket({type:'udp4',reuseAddr:true})
  const interfaces=Object.values(networkInterfaces()).flat()
  const seen=new Map()
  const timer=setTimeout(()=>finish(false),10000).unref()
  let closed=false
  function stop(){
    if(closed)return
    closed=true
    clearTimeout(timer)
    udp.close()
  }
  function finish(error){
    if(closed)return
    stop()
    report({done:true,error})
  }
  udp.on('error',()=>finish(true))
  udp.on('message',(packet,{address})=>{
    if(closed||packet.length>128)return
    const result=lanHost(address,packet.toString('utf8'),interfaces,tv)
    if(!result)return
    if(seen.has(result.host)&&(!result.name||seen.get(result.host)===result.name))return
    if(result.host===address+':'+ownPort&&interfaces.some(n=>n.address===address))return
    seen.set(result.host,result.name)
    report(result)
    if(seen.size===12)finish(false)
  })
  udp.bind(47877,'0.0.0.0')
  return stop
}

export function advertise(server,guestUrl,version,tvAvailable,hostName){
  let socket,address
  function close(){
    if(socket)socket.close()
    socket=address=undefined
  }
  function send(){
    const url=guestUrl()
    const next=announcement(url,version)
    if(!next)return close()
    if(address!==next.address){
      close()
      const udp=socket=createSocket('udp4')
      address=next.address
      udp.unref()
      udp.on('error',()=>{if(socket===udp)close()})
      udp.bind(0,address,()=>{
        if(socket!==udp)return
        try{udp.setBroadcast(true)}catch{close();return}
        send()
      })
      return
    }
    const name=hostName()
    // Send the named packet first, followed by the legacy packet for old clients.
    for(const tv of tvAvailable?.()?[false,true]:[false]){
      if(validName(name))socket.send(announcement(url,version,tv,name).data,47877,'255.255.255.255')
      socket.send(announcement(url,version,tv).data,47877,'255.255.255.255')
    }
  }
  const timer=setInterval(send,2000).unref()
  server.once('close',()=>{clearInterval(timer);close()})
  send()
}
