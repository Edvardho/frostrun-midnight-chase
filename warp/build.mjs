import '../temporary.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const text=f=>readFileSync(f,'utf8')
const embed=(f,type)=>'data:'+type+';base64,'+readFileSync(f).toString('base64')
const test=process.argv.includes('--test')
// Only the standalone experiment needs the extra longitudinal vertices
// on long shop walls and pavements. The regular builds stay untouched.
const out=await build({entryPoints:['warp/play.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
  define:{__TEST__:String(test)},plugins:[{
    name:'subdivide-street',
    setup(api){
      api.onLoad({filter:/[/]src[/]street\.js$/},args=>{
        const src=text(args.path)
        const marker='part(geo,col,x,y,z,w,h,d,angle=0,full=false){'
        if(!src.includes(marker))throw Error('Street mesh builder changed')
        const contents=src.replace('const box = new T.BoxGeometry()', 'const box = new T.BoxGeometry(), strips=[]')
          .replace(marker,marker+'\nif(geo===box && d>2){const n=Math.ceil(d);geo=strips[n]??=new T.BoxGeometry(1,1,1,1,1,n)}')
        return {contents,loader:'js'}
      })
    }
  }]})
const js=out.outputFiles[0].text.replace('assets/skyline.webp',()=>embed('assets/skyline.webp','image/webp')).replace(/<\/script/gi,'<\\/script')
const licenses=['three','@fontsource/nunito'].map(pkg=>text('node_modules/'+pkg+'/LICENSE')).join('\n')
const page=text('warp/page.html').replace('/* style */',()=>text('src/style.css').split('*{box-sizing')[0]+text('warp/style.css'))
  .replace(/assets\/(cyrillic|latin)\.woff2/g,(_,language)=>embed('node_modules/@fontsource/nunito/files/nunito-'+language+'-900-normal.woff2','font/woff2'))
  .replace('/* game */',()=>js).replace('</body>',()=>'<!--\n'+licenses+'\n-->\n</body>')
const file=test?'test/warp-preview.html':'warp.html'
if(test&&process.argv.includes('--stdout'))process.stdout.write(page)
else{
  const persist=!test||process.argv.includes('--keep-preview')
  if(persist)writeFileSync(file,page)
  console.log(persist?file:'Warp (в памяти)',Buffer.byteLength(page),'bytes')
}
