const key='castle.graphics'
const modes=['auto','low','medium','high']
export class GraphicsQuality{
 mode='auto'
 level=2
 constructor(){
  let mode
  try{mode=globalThis.window?.localStorage.getItem(key)}catch{}
  this.set(mode)
 }
 set(mode,persist=false){
  this.mode=modes.includes(mode)?mode:'auto'
  this.level=this.mode==='auto'?2:modes.indexOf(this.mode)-1
  this.count=this.late=this.good=0
  if(persist)try{localStorage.setItem(key,this.mode)}catch{}
 }
 // Adapt decoration only. Ignore resuming from the background, pauses and
 // one-off loads. Slow recovery avoids toggling at the edge of the budget.
 sample(ms){
  if(this.mode!=='auto'||!(ms>0)||ms>150)return
  if(ms>22)this.late++
  if(++this.count<90)return
  if(this.late>=18)this.level=Math.max(0,this.level-1)
  this.good=this.late<=3?this.good+1:0
  if(this.good===5){this.level=Math.min(2,this.level+1);this.good=0}
  this.count=this.late=0
 }
}
export function qualityControl(mode){
 const labels=['Automatisch','Niedrig','Mittel','Hoch']
 return '<label class="row"><strong>Grafikdetails</strong><select id="castleGraphics">'+
  modes.map((m,i)=>'<option value="'+m+'"'+(mode===m?' selected':'')+'>'+labels[i]+'</option>').join('')+
  '</select></label><small>Nur auf diesem Gerät. Automatisch passt Landschaft und Wetter an die Bildrate an. Hoch zeigt Spiegelungen, Mittel Lichtreflexe. Niedrig reduziert Wetter und Vegetationsbewegung.</small>'
}
