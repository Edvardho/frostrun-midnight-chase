import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,symlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tempDir} from '../temporary.mjs'

// Redirect every child into this test's own workspace, including failure cases.
const root=tempDir()
const env={...process.env,TMPDIR:root,TEMP:root,TMP:root}
const entry=new URL('../temporary.mjs',import.meta.url).href
const keep=join(root,'explicit-result.png')
writeFileSync(keep,'keep')
const script=`
  import {tempDir} from ${JSON.stringify(entry)}
  import {writeFileSync} from 'node:fs'
  const dir=tempDir()
  writeFileSync(dir+'/frame.jpg','test')
  writeFileSync(1,dir)
`
function run(code=''){
  const r=spawnSync(process.execPath,['--input-type=module','-e',script+code],{
    env,encoding:'utf8',timeout:10000
  })
  assert.ifError(r.error)
  assert(r.stdout.startsWith(root),r.stderr)
  return r
}
function gone(r,code){
  assert.equal(r.status,code,r.stderr)
  assert(!existsSync(r.stdout),'leftover '+r.stdout)
  assert.equal(readFileSync(keep,'utf8'),'keep')
}
gone(run(),0)
gone(run('throw Error("intentional failure")'),1)
if(process.platform!=='win32'){
  for(const [signal,status] of [['SIGINT',130],['SIGTERM',143],['SIGHUP',129]]){
    gone(run(`process.kill(process.pid,'${signal}');setTimeout(()=>{},5000)`),status)
  }
  const dead=run('process.kill(process.pid,"SIGKILL")')
  assert.equal(dead.signal,'SIGKILL')
  const dir=dead.stdout
  assert(existsSync(dir))
  // Similar names, invalid markers, and symlinks do not confer ownership.
  const fake=dir.slice(0,-6)+'badTag',link=dir.slice(0,-6)+'isLink'
  mkdirSync(fake)
  writeFileSync(join(fake,'.frostrun-owner'),'foreign')
  symlinkSync(fake,link)
  symlinkSync(keep,join(dir,'saved.png'))
  gone(run(),0)
  assert(!existsSync(dir))
  assert(existsSync(fake)&&existsSync(link))
}

// A second process with the same temp root must not reap a live run.
const nested=run(`
  import {execFileSync} from 'node:child_process'
  import {accessSync} from 'node:fs'
  execFileSync(process.execPath,['--input-type=module','-e',${JSON.stringify(script)}])
  accessSync(dir+'/frame.jpg')
`)
gone(nested,0)
console.log('Cleanup passed: success, failure, signals, abandoned runs, concurrent work and saved outputs.')

