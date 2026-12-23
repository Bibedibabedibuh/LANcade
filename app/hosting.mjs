import { partyAddress } from './public/invite-address.js';

// Only the fixed lookup endpoint is contacted. A pasted address is never fetched.
export async function publicIPv4(request=fetch){
  const response=await request('https://api.ipify.org?format=json',{
    signal:AbortSignal.timeout(5000),redirect:'error'
  });
  if(!response.ok)throw Error('IP lookup failed');
  const {ip}=await response.json();
  if(partyAddress(ip,true).hostname!==ip)throw Error('Invalid public IP');
  return ip;
}

export function hostingConfig(mode,address){
  if(mode==='lan')return {mode,externalHost:''};
  if(mode!=='internet'&&mode!=='both')throw Error('Invalid hosting mode');
  return {mode,externalHost:partyAddress(address,true).host};
}
