// Read the indexed frames from an extracted War2Patch. Position offsets and
// transparent runs are part of the animation, including on mirrored frames.
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs')

function decode(bytes,palette){
 const word=offset=>bytes.readUInt16LE(offset)
 const n=word(0),w=word(2),h=word(4)
 if(!n||!w||!h||n*w*h>16000000||6+n*8>bytes.length)throw Error('Invalid GRP dimensions')
 const cols=n===196?14:n%5===0?5:1
 const sheet=new PNG({width:w*cols,height:h*(n/cols)})
 Object.assign(sheet,{n,w,h})
 for(let i=0;i<n;i++){
  const p=6+i*8,base=bytes.readUInt32LE(p+4)
  const left=bytes[p],top=bytes[p+1],width=bytes[p+2],height=bytes[p+3]
  if(left+width>w||top+height>h)throw Error('GRP bounds '+i)
  const x=i%cols*w+left,y=Math.floor(i/cols)*h+top
  for(let row=0;row<height;row++){
   let at=base+word(base+row*2),offset=4*((row+y)*sheet.width+x)
   for(let j=0;j<width;){
    const command=bytes[at++]
    const len=command&128?command&127:command&63
    if(!len||j+len>width)throw Error('GRP run '+i+'/'+row+'/'+j+' '+command)
    j+=len
    if(command&128){offset+=4*len;continue}
    const repeat=command&64?bytes[at++]:null
    for(let k=0;k<len;k++){
     const index=repeat??bytes[at++]
     if(index===undefined)throw Error('Missing GRP index')
     const a=3*index
     sheet.data[offset++]=palette[a]
     sheet.data[offset++]=palette[a+1]
     sheet.data[offset++]=palette[a+2]
     sheet.data[offset++]=255
    }
   }
  }
 }
 return sheet
}
function patchSprites(base,patch){
 const themes=['forest','iceland','swamp','xswamp']
 const palettes=themes.map((name,i)=>{
  const palette=fs.readFileSync(path.join(base,'Paletten',name+'.pal'))
  if(i<2)return palette
  const data=fs.readFileSync(path.join(patch,'art','bgs',name,name+'.ppl'))
  if(data.length!==768)throw Error('Invalid PPL')
  // Keep the four reserved team shades for playerTile.
  return data.map((v,j)=>j>=208*3&&j<212*3?palette[j]:(v&63)*4)
 })
 const files=new Map()
 const root=path.join(patch,'art','unit')
 for(const rel of fs.readdirSync(root,{recursive:true}).sort()){
  if(!rel.endsWith('.grp'))continue
  const name='unit/'+rel.replaceAll(path.sep,'/').slice(0,-4)
  const theme=({s_:1,l_:2,x_:3})[path.basename(name).slice(0,2)]??0
  try{
   files.set(name,decode(fs.readFileSync(path.join(root,rel)),palettes[theme]))
  }catch(error){throw Error(name+': '+error.message)}
 }
 if(files.size!==56)throw Error('Incomplete patch: '+files.size+' GRPs')
 return files
}
module.exports={patchSprites,decode}
