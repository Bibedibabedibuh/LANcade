import {partyAddress} from './invite-address.js'
import {createHostSearch} from './desktop-search.js'

export function tvAddress(input){
  const value=input.trim().replace(/\/tv\/?$/,'')
  if(value.includes('?'))throw Error()
  const url=partyAddress(value)
  if(url.protocol!=='http:'||url.hostname.startsWith('169.254.'))throw Error()
  return url.origin+'/tv'
}

export function createTVPicker(send){
  const byId=id=>document.getElementById(id)
  const dialog=byId('tvPicker'),input=byId('tvAddress'),error=byId('tvInvalid')
  function watch(url){
    window.open(url,'_blank','noopener')
    dialog.close()
  }
  const search=createHostSearch(dialog,send,'findTV',host=>watch(tvAddress(host)))
  byId('ownTV').onclick=()=>watch('http://localhost:'+location.port+'/tv')
  byId('tvAddressForm').onsubmit=e=>{
    e.preventDefault()
    try{watch(tvAddress(input.value))}
    catch{error.textContent='Gib eine private IPv4-Adresse mit optionalem Port oder einen lokalen TV-Link ein.'}
  }
  input.oninput=()=>{error.textContent=''}
  return {...search,open(){
    error.textContent=''
    dialog.showModal()
    search.scan()
  }}
}
