// Generate a portable, offline copy of the icon catalogue and its icon sheets.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {entries,choices} from './castle-icons/symbol-catalog.mjs'
import {createAssignments,mountEditor} from './castle-icons/symbol-editor.mjs'

const base=new URL('../app/public/castle/',import.meta.url)
const style=readFileSync(new URL('./castle-icons/symbol-editor.css',import.meta.url),'utf8').replace(/url\((art\/[\w-]+\.png)\)/g,
 (_,file)=>'url(data:image/png;base64,'+readFileSync(new URL(file,base)).toString('base64')+')')
const output=new URL('../out/Castle-Carnage-Symbole.html',import.meta.url)
mkdirSync(new URL('.',output),{recursive:true})
writeFileSync(output,`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Castle Carnage · Symbolbelegung</title><style>${style}</style></head>
<body><main></main><script type="module">
const entries=${JSON.stringify(entries)},choices=${JSON.stringify(choices)}
${createAssignments}
${mountEditor}
mountEditor(document.querySelector('main'),entries,choices,createAssignments(entries,choices))
</script></body></html>`)
console.log(output.pathname,entries.length,'Zuordnungen,',choices.length,'Motive')
