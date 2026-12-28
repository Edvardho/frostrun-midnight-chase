import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {tempDir} from '../temporary.mjs'
export {tempDir}

// Keep Playwright profiles and any incidental tool output inside this run.
const dir=tempDir()
process.env.TMPDIR=process.env.TEMP=process.env.TMP=dir

const project=fileURLToPath(new URL('../',import.meta.url))
const builds={
  classic:['build.mjs','--test'],
  chase:['build.mjs','--chase','--test'],
  english:['build.mjs','--chase','--en','--test'],
  warp:['warp/build.mjs','--test']
}
const urls=new Map()
export function previewURL(game){
  if(!urls.has(game)){
    const file=join(dir,game+'.html')
    const html=execFileSync(process.execPath,[...builds[game],'--stdout'],{
      cwd:project,maxBuffer:32*1024*1024
    })
    if(!html.includes('window.probe'))throw new Error('Missing test interface: '+game)
    writeFileSync(file,html,{flag:'wx'})
    urls.set(game,pathToFileURL(file).href)
  }
  return urls.get(game)
}
