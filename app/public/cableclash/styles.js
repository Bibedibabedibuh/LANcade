// Stable values for profile storage and the two public appearance fields.
export const choices={
  cableStyle:{classic:'Classic',neon:'Neon',industrial:'Industrial',pixel:'Pixel',glitch:'Glitch'},
  plugStyle:{rj45:'RJ45',usb:'USB',hdmi:'HDMI',fiber:'Glasfaser'},
  highlight:{normal:'Normal',glow:'Leuchtkontur',pulse:'Pulsierend'},
  nameTags:{own:'Nur eigener Name',all:'Alle Namen',off:'Aus'},
  gridStyle:{subtle:'Dezent',contrast:'Kontrastreich',off:'Aus'}
}
export const validStyle=(key,value)=>typeof value==='string'&&Object.hasOwn(choices[key],value)
export const publicStyles=['cableStyle','plugStyle']
