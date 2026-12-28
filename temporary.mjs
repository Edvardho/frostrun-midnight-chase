// Build and QA scratch space. Only reap directories created by this checkout.
// In particular, never infer ownership from a user-supplied output path.
import {createHash} from 'node:crypto'
import {lstatSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {basename,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const project=fileURLToPath(new URL('.',import.meta.url))
const id=createHash('sha256').update(project).digest('hex').slice(0,12)
const prefix='.frostrun-'+id+'-'
const ownsName=new RegExp('^'+prefix.replace('.','\\.')+'([1-9][0-9]{0,9})-[a-zA-Z0-9]{6}$')
const stamp='.frostrun-owner'
const base=resolve(tmpdir())
const dist=join(project,'dist')
const owned=new Set()

function isOwner(dir,name){
  const stat=lstatSync(dir,{throwIfNoEntry:false})
  if(!stat?.isDirectory()||(process.getuid&&stat.uid!==process.getuid()))return false
  const tag=join(dir,stamp)
  const info=lstatSync(tag,{throwIfNoEntry:false})
  return info?.isFile()&&info.size<4096&&readFileSync(tag,'utf8')===project+'\n'+name
}
function remove(dir,name){
  if(isOwner(dir,name))rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:50})
}
function reap(parent){
  if(!lstatSync(parent,{throwIfNoEntry:false})?.isDirectory())return
  for(const name of readdirSync(parent)){
    const match=ownsName.exec(name)
    if(!match)continue
    // A kill -9 or power loss skips exit handlers. A running process,
    // a recycled PID or an inaccessible owner must always win the race.
    try{process.kill(Number(match[1]),0)}catch(e){
      if(e.code!=='ESRCH')continue
      try{remove(join(parent,name),name)}
      catch(err){if(err.code!=='ENOENT')console.warn('FrostRun cleanup:',err.message)}
    }
  }
}

reap(base)
reap(dist)

function allocate(parent){
  const dir=mkdtempSync(join(parent,prefix+process.pid+'-'))
  const name=basename(dir)
  try{writeFileSync(join(dir,stamp),project+'\n'+name,{flag:'wx',mode:0o600})}
  catch(err){rmSync(dir,{recursive:true,force:true});throw err}
  if(!owned.size){
    process.once('exit',()=>{
      for(const path of owned){
        try{remove(path.dir,path.name)}
        catch(err){console.error('FrostRun cleanup:',err.message);process.exitCode ||= 1}
      }
    })
    for(const [signal,code] of [['SIGHUP',129],['SIGINT',130],['SIGTERM',143]]){
      process.once(signal,()=>{
        process.exitCode=code
        // Let Playwright close its browser before removing the profile.
        if(process.listenerCount(signal))setTimeout(()=>process.exit(code),2500).unref()
        else process.exit(code)
      })
    }
  }
  owned.add({dir,name})
  return dir
}

let run
export function tempDir(){return run??=allocate(base)}
// ZIP staging stays on the destination volume for an atomic rename.
export function packageDir(){return allocate(dist)}
