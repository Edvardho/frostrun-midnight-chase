// FROST_NATIVE=1 node test/trailer-score.mjs <score.json> <output.wav>
// 13 bars at 156 BPM. Render the game's instruments offline with an extra
// orchestral layer, stereo motion and a short FrostRun cadence.
import './workspace.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

const [input,output]=process.argv.slice(2)
assert(input && output,'Specify the cue sheet and a fresh WAV path')
const {cues}=JSON.parse(readFileSync(input,'utf8'))
const audio=readFileSync(new URL('../src/audio.js',import.meta.url),'utf8')
const script=await build({format:'iife',globalName:'Synth',bundle:true,write:false,
  stdin:{contents:audio+'\nexport {instruments, sampler, playEffect, chaseBeat, chaseEighth, hz}'}})
const rate=48000, frames=20*rate
const browser=await chromium.launch(process.env.FROST_NATIVE?{channel:'chrome'}:{})
let raw
try{
  const page=await browser.newPage({offline:true})
  await page.addScriptTag({content:script.outputFiles[0].text})
  raw=await page.evaluate(async({rate,frames,cues})=>{
    const {instruments,sampler,playEffect,chaseBeat,chaseEighth:e,hz}=window.Synth
    const {sin,cos,PI,exp,min,max,tanh}=Math
    const TAU=PI*2
    let seed=120026
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const random=()=>Math.random()*2-1
    const ctx=new OfflineAudioContext(2,frames,rate)
    const start=(source,t)=>source.start(Math.max(0,t))
    const samplerVoice=sampler(ctx,instruments(ctx,true),start)
    function bus(pan,gain=1){
      const p=ctx.createStereoPanner()
      const a=ctx.createGain()
      p.pan.value=pan
      a.gain.value=gain
      a.connect(p).connect(ctx.destination)
      return a
    }
    const pans=Array.from({length:15},(_,i)=>bus((i-7)*.1))
    function hit(name,note,level,t,pan=0){
      samplerVoice(pans[Math.round(7+7*pan)],name,note,level,t)
    }
    const bed=[new Float32Array(frames),new Float32Array(frames)]
    function layer(t,len,pan,amp,voice){
      const offset=Math.round(t*rate)
      const n=Math.min(frames-offset,Math.ceil(len*rate))
      const angle=(pan+1)*PI/4,gL=amp*cos(angle),gR=amp*sin(angle)
      for(let i=0;i<n;i++){
        const s=i/rate
        const v=voice(s,s/len)*min(1,i/60,(n-i)/640)
        if(i+offset>=0){bed[0][i+offset]+=gL*v;bed[1][i+offset]+=gR*v}
      }
    }
    function drum(t,gain=1,pitch=53){
      layer(t,.58,0,.42*gain,s=>{
        const ph=TAU*(pitch*s+2.9*(1-exp(-46*s)))
        return tanh(sin(ph)*1.6+.43*sin(ph*1.988)+.28*random()*exp(-147*s))*exp(-7.3*s)
      })
    }
    function bass(t,key,len,gain=.21){
      const f=TAU*hz(key)
      layer(t,len,0,gain,(s,k)=>{
        const x=s*f
        return (sin(x)+.34*sin(x*2)+.18*sin(x*3))*(1-exp(-64*s))*min(1,(1-k)*4)
      })
    }
    function orchestra(t,key,len,gain,pan,stacc=false){
      const f=TAU*hz(key)
      layer(t,len,pan,gain,(s,k)=>{
        const x=f*s+.046*sin(32*s)
        const a=sin(x)+.46*sin(x*2)+.27*sin(x*3)+.19*sin(x*4)+.09*sin(x*6)+.06*sin(x*7)
        const b=sin(x*1.005)+.36*sin(x*1.994)+.17*sin(x*3.012)+.23*sin(x*2.983)
        const env=stacc?(1-exp(-105*s))*exp(-3.3*k):min(s*10,1,(1-k)*3)*(.57+.43*sin(PI*k))
        return env*tanh(.81*a+.68*b)
      })
    }
    function chord(t,keys,len,gain,short=false){
      keys.forEach((note,i)=>orchestra(t+i*.004,note,len,gain*(i?1:.86),i%2?.54:-.53,short))
    }
    function wind(t,len,gain,sense,up=false){
      for(const side of [-1,1]){
        let lo=0,hi=0
        layer(t,len,side*.85,gain,(s,k)=>{
          const bend=up?k:sin(PI*k)
          const n=random()
          lo+=(n-lo)*(.018+.35*bend**4)
          hi+=(lo-hi)*.012
          return (lo-hi)*(.72+.6*(k-.5)*side*sense)*(up?k*k:sin(PI*k)**1.39)
        })
      }
    }
    function crash(t,gain){
      for(const side of [-1,1]){
        let lo=0
        layer(t,1.08,side*.72,gain,s=>{
          const v=random()
          lo+=(v-lo)*.62
          return (v-lo)*exp(-4.6*s)
        })
      }
    }
    // Incoming cables and inverted street, then two bars of rising spiral.
    const pitches={bell:-.24,reed:.28,hat:.44,jingle:-.68,glass:.63,pluck:-.51,tick:-.39}
    const bars=[[5,0,28],[5,1,35],[6,2,38],[6,3,35],[2,0,28],[2,1,36],[2,2,38],[2,3,35],[3,0,31]]
    const midnight=cues.find(c=>c.name==='midnight')?.time??13.2
    const endcard=18.08
    const impact=cues.find(c=>c.name==='grip'&&c.time<.9)?.time??.2
    const finish=cues.find(c=>c.name==='rescued')?.time??11.76
    for(const [i,[phase,bar,root]] of bars.entries()){
      const begin=i*8*e
      for(let n=0;n<8;n++){
        const time=begin+n*e
        // Let the rescue flourish resolve the B7 before the sprint restarts.
        if(time>=midnight-.056 || (i<8 && time>=finish-.085))break
        const gain=i<2?.83:i<4?.81:.91
        chaseBeat(bar*8+n,phase,(name,note,level,lag=0)=>{
          const tonal=name==='bell'||name==='reed'
          hit(name,note,gain*level*(tonal?1.14:.95),time+lag,pitches[name]||0)
        })
      }
      if(i<8 && begin<finish-.085){
        bass(begin,root,.62)
        if(begin+4*e<finish-.085)bass(begin+4*e,root+7,.405,.159)
        const notes=[root+12,root+19,root+24,root+(root===28?27:28)]
        chord(begin,notes,.69,.077)
        if(i<2)chord(begin+4*e,notes.slice(1),.42,.09,true)
        for(const n of i<2?[0,5]:[0,3,6]){
          if(begin+n*e>=finish-.085)break
          drum(begin+n*e,n?.33:.63)
          if(i>=2)chord(begin+n*e,notes.slice(1),.316,.109,true)
        }
        if(i>=4)for(const n of [1,3,5,7]){
          if(begin+n*e>=finish-.085)break
          const note=notes[n===3?3:n===7?2:1]+12
          orchestra(begin+e*n+.017,note,.174,.098,n%4===1?.71:-.64,true)
        }
      }
    }
    drum(impact,.87,42)
    crash(impact,.203)
    hit('toll',52,.21,0)
    wind(-.04,.81,.29,-1)
    wind(.72,2.38,.214,1)
    wind(2.31,.76,.22,1,true)
    crash(16*e,.28)
    wind(16*e-.21,1.02,.306,-1)
    wind(24*e+.14,1.4,.225,1,true)
    for(const [i,key] of [59,62,64,67,71,74,78,83].entries()){
      hit('glass',key,.111,24*e+.192*i,i*.23-.82)
    }
    for(const off of [30,30.5,31,31.5]){
      hit('snap',58+(off-30)*4,.16,off*e,.36)
    }
    crash(32*e,.27)
    drum(32*e,.61,45)
    wind(32*e-.255,.66,.205,-1)
    wind(finish-.73,.735,.17,1,true)
    crash(finish,.236)
    drum(finish,.88,46)
    chord(finish,[43,50,59,62,67],.78,.094)
    // Let sparse game effects sit in front of the score. Skip pickup
    // cascades that would mask the melody and the large clock strike.
    const level={grip:.89,flip:.63,boulder:.63,throw:.76,bossHit:.97,rescued:.86,
      charge:.32,clear:.54,storm:.58,clock:.54,clockHit:.61,shield:.47,midnight:1.04,
      breakaway:.74,bell:.45,duel:.58,jump:.52,pulseWarn:.37,coin:.208,rescueShot:.84}
    let hitIdx=0
    for(const {name,index,time} of cues){
      if(!level[name]||time>=20)continue
      const side=hitIdx%2?1:-1
      const pan=name==='throw'?side*.44:name==='bossHit'?-side*.27:name==='coin'?random()*.5:0
      playEffect(ctx,bus(pan,level[name]),samplerVoice,start,true,name,index||0,time)
      if(name==='bossHit'){
        hitIdx++
        drum(time,.55,66)
        crash(time,.083)
        hit('snow',47,.231,time+.011,side*.69)
      }
      if(name==='throw')wind(time,.434,.183,side)
    }
    // An airy break for the ticking escapement. Re-enter on the chime.
    const toll=midnight+1.25
    bass(64*e,31,.65)
    drum(64*e,.74,49)
    chord(64*e,[55,59,62,67],.68,.083)
    wind(toll-.662,.663,.205,1,true)
    drum(toll,.888,46)
    hit('toll',43,.128,toll+.047,-.56)
    bass(toll,31,1.34,.182)
    chord(toll,[50,59,62,67],1.22,.079)
    for(const [i,t] of [1.43,2.22,3.4,4.27].entries()){
      const at=midnight+t
      hit('firework',50+i,.151,at+.044,i%2?-.83:.84)
      crash(at,.081)
    }
    const gift=midnight+3.1
    drum(gift,.76,51)
    bass(gift,31,1.05,.17)
    chord(gift,[43,50,59,62,67],1.4,.08)
    for(let i=0;i<8;i++){
      const n=[55,59,62,67,71,74,79,81][i]
      hit('jingle',58+i,.075,gift+i*e,i%2?-.65:.65)
      orchestra(gift+i*e,n,.24,.106,i%2?-.51:.49,true)
    }
    // Final two-note pickup, then a short, wide G6/9 tag.
    wind(endcard-.676,.68,.295,-1,true)
    chord(endcard-.28,[50,57,62,66],.282,.133,true)
    hit('snap',62,.133,endcard-.21)
    hit('inhale',67,.2,endcard-.185)
    crash(endcard,.303)
    drum(endcard,1.18,49)
    bass(endcard,31,1.33,.177)
    chord(endcard,[43,50,59,62,67],1.53,.1)
    for(const [i,n] of [67,71,74,79,86,91].entries()){
      hit('bell',n,.128,endcard+.076*i,i*.267-.69)
      hit('glass',n+7,.062,endcard+.076*i+.05,.69-i*.267)
    }
    hit('toll',55,.221,endcard)
    hit('toll',67,.115,endcard+.392,.4)
    for(const s of [-1,1])hit('jingle',56,.124,endcard+.32+.102*s,s)
    const result=await ctx.startRendering()
    const channels=bed.map((a,i)=>{
      const x=result.getChannelData(i)
      for(let j=0;j<a.length;j++)a[j]+=x[j]
      return a
    })
    // Small stereo hall, deterministic, with early reflections and tail.
    for(const [delay,gain] of [[.031,.118],[.047,.118],[.079,.088],[.131,.076],[.173,.052],[.223,.044]]){
      const offset=Math.round(delay*rate)
      for(let i=offset+101;i<frames;i++){
        channels[0][i]+=gain*channels[1][i-offset]
        channels[1][i]+=gain*channels[0][i-offset-101]
      }
    }
    return await new Promise(resolve=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.readAsDataURL(new Blob(channels))
    })
  },{rate,frames,cues})
}finally{await browser.close()}

const bytes=Buffer.from(raw,'base64')
assert.equal(bytes.length,frames*2*4)
const signal=new Float32Array(bytes.buffer,bytes.byteOffset,2*frames)
const file=Buffer.alloc(44+frames*4)
file.write('RIFF',0)
file.writeUInt32LE(file.length-8,4)
file.write('WAVEfmt ',8)
file.writeUInt32LE(16,16)
file.writeUInt16LE(1,20)
file.writeUInt16LE(2,22)
file.writeUInt32LE(rate,24)
file.writeUInt32LE(rate*4,28)
file.writeUInt16LE(4,32)
file.writeUInt16LE(16,34)
file.write('data',36)
file.writeUInt32LE(file.length-44,40)
let peak=0,sum=0,stereo=0,window=0,blocks=[],power=0
for(let i=0;i<frames;i++){
  const energy=(signal[i]**2+signal[i+frames]**2)*.5
  power+=(energy-power)*(energy>power?.001:.00009)
  const comp=1/Math.sqrt(1+power*7.6)
  const tail=Math.min(1,Math.max(0,(frames-i-75)/(.595*rate)))
  const fade=.5-.5*Math.cos(tail*Math.PI)
  let left
  for(let n=0;n<2;n++){
    const v=.842*fade*Math.tanh(1.48*signal[i+n*frames]*comp)
    if(!n)left=v
    else stereo+=(v-left)**2
    sum+=v*v
    window+=v*v
    peak=Math.max(peak,Math.abs(v))
    file.writeInt16LE(Math.round(v*32767),44+4*i+n*2)
  }
  if((i+1)%rate===0){
    blocks.push(Math.round(10*Math.log10(window/(rate*2))))
    window=0
  }
}
assert(peak<.85 && peak>.4 && sum>0 && stereo>.01*sum,'Invalid peaks or stereo image')
assert(blocks.every(v=>v> -39),'Unexpected gap')
assert.equal(file.readUInt32LE(file.length-4),0)
writeFileSync(output,file,{flag:'wx'})
console.log('Stereo 48 kHz,',frames,'sample pairs. RMS dBFS per second:',blocks.join(' '))
console.log('Peak dBFS',(20*Math.log10(peak)).toFixed(2),'RMS dBFS',(10*Math.log10(sum/(2*frames))).toFixed(2),'L/R correlation',(1-stereo/sum).toFixed(3))
