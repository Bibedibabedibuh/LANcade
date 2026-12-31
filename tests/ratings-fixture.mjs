// Isolated LANdash accounts for the loopback test server. No network or disk.
import {mock} from 'node:test'
import {Dashboard,profileColor} from '../app/dashboard.mjs'

const accounts=new Map()
async function request(data,token){
  if(data.action==='status'&&token==='a'.repeat(32)+'.'+'b'.repeat(64))
    return {connectionId:token.split('.')[0],eventId:1,title:'Synthetic debug event'}
  if(data.action==='pair'){
    const id=data.code.at(-1)
    const profileToken=id.repeat(64)
    const profile={profileId:id.repeat(32),nickname:'Player'+id}
    if(!accounts.has(profileToken))accounts.set(profileToken,{profile,ratingId:id.repeat(32),votes:{}})
    return {profile,profileToken}
  }
  const account=accounts.get(token)
  if(!account||token.startsWith('9'))throw Object.assign(Error('Expired'),{status:401})
  if(data.action==='profile')return {profile:account.profile}
  if(data.action==='rateGame')account.votes[data.game]=data.stars
  if(['ratings','rateGame'].includes(data.action))return {ratingId:account.ratingId,votes:{...account.votes}}
  throw Error('Unexpected request')
}
class LocalDashboard extends Dashboard{
  constructor(options){super({...options,request})}
}
mock.module('../app/dashboard.mjs',{exports:{Dashboard:LocalDashboard,profileColor}})
