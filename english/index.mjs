import {basename} from 'node:path'
import {readFileSync} from 'node:fs'
import {menuEnglish} from './menu.mjs'
import {playEnglish} from './play.mjs'
import {townEnglish} from './town.mjs'

// Compile the contest edition from the same game sources. Translate before
// bundling so canvas signs, aria labels and dynamic hints are included.
const names={
  'Волна':'Wave','Переворот':'Flip','Спираль':'Spiral',
  'Торговый центр':'Mall','Ярмарка':'Market','Канализация':'Tunnel',
  'Вамдекс':'Vamdex','Хватун':'Gripper','визор':'visor',
  'захват улицы':'street grip','Осколки и посылки':'Debris and parcels'
}
export function localize(source,file){
  let s=source
  if(file==='main.js')s=playEnglish(source)
  else if(['chase-ui.js','shell.html'].includes(file))s=menuEnglish(source,file)
  else if(['rewards.js','town-ui.js','secrets.js'].includes(file))s=townEnglish(source,file)
  else for(const [a,b] of Object.entries(names))s=s.replaceAll(a,b)
  return s.replaceAll('ru-RU','en-US').replace('<html lang="ru">','<html lang="en">')
}
export const plugin={
  name:'contest-english',
  setup(build){
    build.onLoad({filter:/[/\\]src[/\\][^/\\]+\.js$/},({path})=>{
      const contents=localize(readFileSync(path,'utf8'),basename(path))
      return {contents,loader:'js'}
    })
  }
}
