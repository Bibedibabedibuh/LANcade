import {Battle} from '../app/games/castle/battle.mjs'

// A single straight river crossing and an open square for deterministic
// distance, collision and command tests. Never loaded by the application.
export function testGround(_,land){
 const end={x:1000,y:600}
 return {W:2000,H:1200,land,end,perAlly:.58,paths:[[{x:0,y:264},{x:1000,y:264},end]]}
}
export class FieldBattle extends Battle{
 constructor(config,seats){
  super(config,seats,testGround)
  // Isolated mechanics tests begin with a completed outpost.
  for(const t of this.teams)t.castle=1
 }
}
