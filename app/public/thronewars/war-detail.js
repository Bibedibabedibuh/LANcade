// Values follow the local LANcade selector. Never let a background tab,
// an isolated hitch or a map change alter the shared simulation.
export class DetailLevel{
  constructor(){
    this.level=3
    this.reset()
  }
  reset(){this.samples=this.stalls=this.slow=this.good=this.bad=0}
  sample(setting,delta,active){
    if(setting!==this.setting){
      this.setting=setting
      this.level=setting||3
      this.reset()
    }
    if(setting)return
    if(!active){this.reset();return}
    if(!(delta>0))return
    // Do not wait for two 60-frame windows on severely limited devices.
    this.stalls=delta>80?this.stalls+1:0
    if(this.stalls===6){
      this.level=1
      this.reset()
      return
    }
    if(delta>24)this.slow++
    if(++this.samples<60)return
    this.bad=this.slow>=18?this.bad+1:0
    this.good=this.slow<=2?this.good+1:0
    this.slow=this.samples=0
    if(this.bad>=2&&this.level>1){
      this.level--
      this.reset()
    }else if(this.good>=12&&this.level<3){
      this.level++
      this.reset()
    }
  }
}
