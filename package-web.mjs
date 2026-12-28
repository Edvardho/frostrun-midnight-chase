import {packageDir} from './temporary.mjs'
import './test/workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs'

const text=path=>readFileSync(path,'utf8')
const {chaseVersion}=JSON.parse(text('package.json'))
mkdirSync('dist',{recursive:true})
const stage=packageDir()
const files=[]
const hash=createHash('sha256')
function add(name,content){
  writeFileSync(join(stage,name),content)
  files.push(name)
  hash.update(content)
}
const icons=[192,512].map(size=>({src:'icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any maskable'}))
add('manifest.webmanifest',JSON.stringify({
  id:'./',name:'FrostRun: Midnight Chase',short_name:'FrostRun',lang:'en',
  description:'Race through a twisting winter city and save the gifts before midnight.',
  categories:['games'],start_url:'./',scope:'./',display:'standalone',
  background_color:'#0642a4',theme_color:'#0642a4',icons
},null,2))

// Render the gift already used by the distance meter, inside the safe area of a maskable icon.
const browser=await chromium.launch(process.env.FROST_NATIVE?{channel:'chrome'}:{})
try{
  const page=await browser.newPage({offline:true})
  const shell=text('src/shell.html')
  const gift=shell.match(/<symbol id="gift".*?<\/symbol>/)[0]
  const gradients=shell.match(/<linearGradient id="(?:gold|red)".*?<\/linearGradient>/g)
  await page.setContent(`<style>body{margin:0;background:radial-gradient(circle at 45% 28%,#51ebff,#107be5 53%,#061d80)}
    svg{width:100%;height:100%;display:block}use{filter:drop-shadow(0 3px #07246b) drop-shadow(0 3px 4px #06297e99)}</style>
    <svg viewBox="0 0 100 100"><defs>${gradients.join('')}${gift}</defs>
    <path fill="#fffdf3" d="M25 14l2 7 6 2-6 2-2 7-2-7-6-2 6-2z M77 76l2 5 5 2-5 2-2 6-2-6-5-2 5-2z"/>
    <use href="#gift" x="17" y="16" width="66" height="66" transform="rotate(-10 50 50)"/></svg>`)
  for(const icon of icons){
    const size=parseInt(icon.sizes)
    await page.setViewportSize({width:size,height:size})
    add(icon.src,await page.screenshot())
  }
}finally{await browser.close()}

for(const en of [true,false]){
  const game=text(en?'chase-en.html':'chase.html')
  assert(game.includes('<meta name="build" content="'+chaseVersion+'">')&&!game.includes('window.probe'))
  assert(game.includes('<html lang="'+(en?'en':'ru')+'">'))
  const head=`<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" href="./icon-192.png">
<link rel="apple-touch-icon" href="./icon-192.png">
<style>#language{display:flex;order:1;align-items:center;justify-content:center;min-width:40px;padding:0 .6em;border:1px solid #97cfff9c;border-radius:3em;font-size:clamp(14px,2vmin,22px);background:#082264cc;color:white;text-decoration:none}
@media(max-width:370px){#options{gap:4px}#language{min-width:34px;padding:0 6px}}
@media(min-aspect-ratio:101/100){
  #options{width:max-content;max-width:45vw}
}
@media(min-aspect-ratio:101/100) and (max-height:370px){
  .midnight .start{top:54%}
  .midnight h1{width:min(82%,52vh)}
}
@media(orientation:landscape) and (max-width:740px){
  #options{gap:5px}
  #options button{font-size:12px;padding:.3em .45em;min-height:36px}
  #language{min-width:36px;padding:0 6px;font-size:13px}
  #myTown svg{display:none}
}
@media(orientation:landscape) and (max-width:620px){#myTown b{display:none}}
</style>`
  const hook=`<script>
  {
    const link=document.createElement('a')
    link.id='language'
    link.lang='${en?'ru':'en'}'
    link.textContent='${en?'RU':'EN'}'
    link.setAttribute('aria-label','${en?'Русский':'English'}')
    link.href='${en?'./ru.html':'./'}'+location.search
    document.getElementById('options').append(link)
    if('serviceWorker' in navigator&&window.isSecureContext)
      navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline mode unavailable',error))
  }
  </script>`
  add(en?'index.html':'ru.html',game.replace('</head>',()=>head+'</head>').replace('</body>',()=>hook+'</body>'))
}
const sw=text('web/sw.js')
add('sw.js',sw.replace('__CACHE_VERSION__',hash.copy().update(sw).digest('hex').slice(0,20)))
const dest=resolve('dist','FrostRun-'+chaseVersion+'-Web.zip')
const zip=join(stage,'web.zip')
execFileSync('zip',['-q','-X',zip,...files],{cwd:stage})
execFileSync('unzip',['-t',zip])
assert.deepEqual(execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n'),files)
renameSync(zip,dest)
console.log('Packaged',dest)
