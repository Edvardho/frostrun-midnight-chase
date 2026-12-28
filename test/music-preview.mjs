import {chromium} from 'playwright'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tempDir} from './workspace.mjs'

// One full phrase per phase. Render the original mix without normalizing it.
const edit = process.argv[3] && JSON.parse(readFileSync(process.argv[3],'utf8'))
const sections = edit?.sections || [
  {round:0, bars:16, label:'Run'},
  {round:1, bars:8, label:'Duel 1'},
  {round:2, bars:8, label:'Duel 2'},
  {round:3, bars:4, label:'Finale'}
]
const file = process.argv[2] || join(tempDir(),'fr-score.wav')
const rate = 44100
const bars = sections.reduce((n, s) => n+s.bars, 0)
const bundle = await build({
  entryPoints:[fileURLToPath(new URL('../src/audio.js', import.meta.url))],
  format:'iife', globalName:'Score', bundle:true, write:false
})
const browser = await chromium.launch(process.env.FROST_NATIVE ? {channel:'chrome'} : {})
let render
try {
  const page = await browser.newPage({offline:true})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  render = await page.evaluate(async ({sections, rate, bars, cues}) => {
    const tail=(cues||[]).find(c=>c.name==='midnight')
    const finale=tail?tail.time+5.25:0
    const ctx = new OfflineAudioContext(1, Math.ceil(Math.max(bars*2+2,finale)*rate), rate)
    const duration = window.Score.scheduleChasePreview(ctx, sections, cues)
    const length = Math.ceil(Math.max(duration+1.5,finale)*rate)
    if (length > ctx.length) throw Error('Music exceeds offline buffer')
    const samples = (await ctx.startRendering()).getChannelData(0).subarray(0,length)
    // Keep floating point samples intact until after the clipping check.
    const reader = new FileReader()
    const data = await new Promise((resolve,reject) => {
      reader.onload = () => resolve(reader.result.split(',')[1])
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(new Blob([samples]))
    })
    return {duration,data}
  }, {sections,rate,bars,cues:edit?.cues})
} finally {
  await browser.close()
}

const bytes = Buffer.from(render.data,'base64')
const samples = new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
const frame = bar => Math.round(bar*render.duration/bars*rate)
const level = x => x.toFixed(4)+' ('+(20*Math.log10(x)).toFixed(1)+' dBFS)'
function measure(label, start, end) {
  let peak=0, sum=0, block=0, quiet=Infinity
  const window = rate/4
  for (let i=start; i<end; i++) {
    const sample = samples[i]
    peak = Math.max(peak,Math.abs(sample))
    sum += sample*sample
    block += sample*sample
    if ((i+1-start)%window === 0) {
      quiet = Math.min(quiet,Math.sqrt(block/window))
      block = 0
    }
  }
  const rms = Math.sqrt(sum/(end-start))
  console.log(label, (start/rate).toFixed(2)+'s', 'peak',level(peak), 'RMS',level(rms),
    'quietest 250ms RMS',level(quiet))
  assert(peak < 1, label+' clipped or produced a non-finite value')
  assert(quiet > .0001, label+' contains a silent block')
}
let bar=0
for (const section of sections) {
  measure(section.label || 'Phase '+section.round,frame(bar),frame(bar+section.bars))
  bar += section.bars
}
measure('Total',0,frame(bars))
// Keep the final bell decay in the file but exclude it from the silence test.
for (let i=frame(bars); i<samples.length; i++) assert(Math.abs(samples[i])<1)

// Align the montage to the last video frame and fade its final half-second.
const length = edit ? Math.round(edit.frame*rate/60) : samples.length
if (edit) for (let i=0;i<rate/2;i++) samples[length-1-i] *= i*2/rate
const wav = Buffer.alloc(44+length*2)
wav.write('RIFF',0)
wav.writeUInt32LE(wav.length-8,4)
wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16)
wav.writeUInt16LE(1,20) // PCM
wav.writeUInt16LE(1,22) // mono
wav.writeUInt32LE(rate,24)
wav.writeUInt32LE(rate*2,28)
wav.writeUInt16LE(2,32)
wav.writeUInt16LE(16,34)
wav.write('data',36)
wav.writeUInt32LE(wav.length-44,40)
for (let i=0; i<length; i++) wav.writeInt16LE(Math.round(samples[i]*32767),44+2*i)
writeFileSync(file,wav)
console.log(file, (length/rate).toFixed(2)+' s, 44.1 kHz mono PCM16')
