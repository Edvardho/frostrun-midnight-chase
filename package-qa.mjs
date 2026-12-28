import {packageDir} from './temporary.mjs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync, mkdirSync, renameSync, rmSync, copyFileSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {strict as assert} from 'node:assert'

const {version,buildNumber}=JSON.parse(readFileSync('package.json'))
const id=version+'-'+String(buildNumber).padStart(3,'0')
const html=readFileSync('index.html')
assert(html.includes('<meta name="build" content="'+id+'">'), 'Build identifier mismatch')
assert(!html.includes('window.probe')&&!html.includes('{{BUILD}}'), 'Invalid production file')
const sum=createHash('sha256').update(html).digest('hex')
const files=['index.html','START-HERE.txt','BUILD.txt','qa/CHECKLIST.md','qa/RESULTS.md']
const dist=resolve('dist')
mkdirSync(dist,{recursive:true})
const stage=packageDir()
const dest=join(dist,'FrostRun-'+id+'-QA.zip')
try {
  mkdirSync(join(stage,'qa'))
  copyFileSync('index.html',join(stage,'index.html'))
  copyFileSync('qa/START-HERE.txt',join(stage,'START-HERE.txt'))
  for (const file of ['qa/CHECKLIST.md','qa/RESULTS.md']) {
    assert(readFileSync(file,'utf8').includes(id),file+' must describe '+id)
    copyFileSync(file,join(stage,file))
  }
  writeFileSync(join(stage,'BUILD.txt'),[
    'FrostRun '+id, 'Production / index.html', html.length+' bytes', 'SHA-256 '+sum, ''
  ].join('\n'))
  // Only the five listed files may ship. Verify the archived bytes before publishing locally.
  const archive=join(stage,'handoff.zip')
  execFileSync('zip',['-X','-q',archive,...files],{cwd:stage})
  execFileSync('unzip',['-t',archive])
  assert.deepEqual(execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n'),files)
  assert(html.equals(execFileSync('unzip',['-p',archive,'index.html'],{maxBuffer:html.length+1024})))
  renameSync(archive,dest)
  console.log(dest+'\nSHA-256 index.html  '+sum)
} finally {
  rmSync(stage,{recursive:true,force:true})
}
