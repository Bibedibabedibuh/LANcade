import * as T from '../triggerfriends/three.module.min.js'

// Albedo references for the atlas and every vehicle, including the garage.
// Base shading uses linear vertex colour. The track shader layers weathering
// and the three sector grades over the shared base colour atlas.
export const finish={
  asphalt:'#252931',concrete:'#777c7d',oxide:'#654138',
  ceramic:'#d2d1c5',soot:'#141925',steel:'#46515c',alloy:'#d4dcdc'
}
const matte=[.34,.53,.73,.97,.89,.58],metal=[.26,.41,.69,1,.76,.44]
export const facet=(face,bare)=>(bare?metal:matte)[face]
export function surface(map){
  return new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true})
}
