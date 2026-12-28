import './temporary.mjs'
import {build} from 'esbuild'
import {readFileSync as file,writeFileSync as save} from 'node:fs'

const text = path=>file(path,'utf8')
const embed=(path,mime)=>'data:'+mime+';base64,'+file(path).toString('base64')
const test=process.argv.includes('--test')
const chase=process.argv.includes('--chase')
const en=process.argv.includes('--en')
if(en&&!chase)throw Error('Use --en with --chase')
const locale=en?await import('./english/index.mjs'):null
const source=name=>en?locale.localize(text('src/'+name),name):text('src/'+name)
const {version,buildNumber,chaseVersion}=JSON.parse(text('package.json'))
const buildId=(chase?chaseVersion:version+'-'+String(buildNumber).padStart(3,'0'))+(test?'-test':'')
const result=await build({
  plugins:en?[locale.plugin]:[],define:{__CHASE__:String(chase)},bundle:true,format:'iife',target:'es2020',minify:true,write:false,
  stdin:{
    contents:source('main.js')+(test?'\nwindow.probe={get mode(){return mode},get race(){return race},get info(){return view.info},get camera(){return view.camera},frame,get last(){return last}};':''),
    resolveDir:process.cwd()+'/src'
  }
})
const css=(text('src/style.css')+'\n'+text('src/qa.css')+(chase?'\n'+text('src/chase.css')+'\n'+text('src/town.css'):''))
  .replace('assets/chase.webp',()=>embed('assets/chase.webp','image/webp'))
  .replace(/assets\/(cyrillic|latin)\.woff2/g,(_,language)=>embed('node_modules/@fontsource/nunito/files/nunito-'+language+'-900-normal.woff2','font/woff2'))
const licenses=['three','@fontsource/nunito'].map(module=>text('node_modules/'+module+'/LICENSE')).join('\n')
const page=source('shell.html').replace('assets/logo.webp',()=>embed(en?'assets/logo-en.webp':'assets/logo.webp','image/webp'))
  .replaceAll('{{BUILD}}',buildId)
  .replace('/* CSS */',()=>css)
  .replace('/* JS */',()=>result.outputFiles[0].text.replace('assets/skyline.webp',()=>embed('assets/skyline.webp','image/webp')).replace(/<\/script/gi,'<\\/script'))
  .replace('</body>',()=>'<!--\n'+licenses+'\n-->\n</body>')
if(en){
  const leak=page.match(/[А-Яа-яЁё]|\\u04[0-5][0-9a-f]/i)
  if(leak)throw Error('Untranslated text in contest build: '+page.slice(leak.index-35,leak.index+62))
}
const output=en?(test?'test/english-preview.html':'chase-en.html'):chase?(test?'test/chase-preview.html':'chase.html'):(test?'test/preview.html':'index.html')
if(test&&process.argv.includes('--stdout'))process.stdout.write(page)
else{
  const persist=!test||process.argv.includes('--keep-preview')
  if(persist)save(output,page)
  console.log('Сборка '+buildId+', '+(Buffer.byteLength(page)/1048576).toFixed(2)+' МБ'+(persist?'':' (в памяти)'))
}
