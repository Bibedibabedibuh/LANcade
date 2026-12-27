import {imageFor} from './portraits.js'

// Lower outline from left to right on a 256×256 copy of each bust.
// The mask keeps the hair, chin and cap, leaving the team jersey visible.
// x and y anchor the head to the animated neck.
const cuts={
 ishizaki:    [125,183,'#ffc399','M0 154H76 L80 143 99 166 Q123 190 148 201 Q187 191 208 159H256'],
 ozora:       [128,188,'#ffcbac','M0 173H55 Q81 206 104 207 Q124 202 154 173 L165 148 170 148 183 181H256'],
 hyuga:       [130,174,'#ffaf72','M0 158H71 Q90 190 105 191 Q122 185 152 157 L162 140 164 160 177 188 206 202 230 195H256'],
 misaki:      [129,181,'#ffbf95','M0 130H73 Q85 178 115 203 Q161 195 173 167 L210 168H256'],
 misugi:      [118,181,'#ffd7bc','M0 174H63 L88 135 97 140 Q106 184 134 205 L153 198 201 164H256'],
 matsuyama:   [130,186,'#ffc29a','M0 161H58 L104 202 117 206 Q144 192 157 167 L171 147 187 190H256'],
 wakabayashi: [128,193,'#ffc396','M0 160H68 Q84 191 111 209 L131 209 Q160 187 176 156 L178 179H256'],
 schneider:   [129,170,'#ffd2b2','M0 147H68 L107 191 Q140 182 158 155 L166 136H256'],
 santana:     [131,178,'#ffc092','M0 165H83 L107 196 121 195 Q147 184 164 160 L170 146 187 193H256'],
 diaz:        [119,176,'#ffcfb1','M0 178H78 L86 151 Q103 181 135 195 Q163 186 175 168H256'],
 pierre:      [123,211,'#ffd4b8','M0 203H82 L117 234 Q141 221 159 197 L160 199 183 196H256'],
 gentile:     [124,179,'#ffd9bf','M0 193H68 L81 165 Q102 190 130 201 L146 200 169 178H256']
}

const masks=new Map()
export function headFor(portrait){
 if(!masks.has(portrait)){
  const [x,y,skin,outline]=cuts[portrait.file.split('/').pop().split('.')[0]]
  const mask=new Path2D(outline+' V0 H0 Z')
  masks.set(portrait,{x,y,skin,mask,image:imageFor(portrait),flip:!portrait.facesRight})
 }
 return masks.get(portrait)
}

export function drawHead(ctx,head,size){
 if(!head.image.naturalWidth)return
 ctx.save()
 const scale=size/head.y
 ctx.scale(head.flip?-scale:scale,scale)
 ctx.translate(-head.x,-head.y)
 ctx.clip(head.mask)
 ctx.drawImage(head.image,0,0,256,256)
 ctx.restore()
}
