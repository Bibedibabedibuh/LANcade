export const directions=['left','right','up','down']

// Each direction owns its deadline. A release at the deadline wins the tie.
export class HeldControls {
  keys=new Set()
  deadlines=new Map()
  last=null
  constructor(step){this.step=step}
  reset(){
    this.keys.clear()
    this.deadlines.clear()
    this.last=null
  }
  advance(now){
    if(this.last!==null&&now-this.last>250){
      this.reset()
      return false
    }
    this.last=Math.max(now,this.last??now)
    while(this.deadlines.size){
      let next=now,key
      for(const [k,t] of this.deadlines)if(t<next){key=k;next=t}
      if(!key)break
      this.deadlines.set(key,next+32)
      this.step(key,this.keys.has('fine'),this.keys.has('place'))
    }
    return true
  }
  press(key,now){
    this.advance(now)
    if(this.keys.has(key))return
    this.keys.add(key)
    if(directions.includes(key)){
      this.deadlines.set(key,now+240)
      this.step(key,this.keys.has('fine'),this.keys.has('place'))
    }
  }
  release(key,now){
    this.advance(now)
    this.keys.delete(key)
    this.deadlines.delete(key)
  }
}
