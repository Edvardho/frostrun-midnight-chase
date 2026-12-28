// A 32-bar sleigh ride in G major. Each digit is one eighth-note slot:
// 1–9 run from G4 to A5, 0 leaves the preceding bell ringing.
const scale = [0,67,69,71,72,74,76,78,79,81]
const chords = {
  G:  [43,50,59,62,67], D: [38,45,57,62,66], F: [42,45,57,62,66],
  E:  [40,47,55,59,64], C: [36,43,55,60,64], A: [45,52,57,60,64],
  B:  [47,54,59,62,66], D7:[38,45,60,62,66]
}
const score = [
  ['G','30560853'], ['F','20550752'], ['E','30156050'], ['C','40060843'],
  ['A','20460986'], ['D','75020457'], ['G','80530506'], ['D7','70052045'],
  ['G','30560853'], ['B','70503070'], ['E','80668059'], ['C','80064032'],
  ['A','24609086'], ['D','75205079'], ['G','85038050'], ['D7','70020057'],
  ['C','60840068'], ['D','90750079'], ['B','70530057'], ['E','80360503'],
  ['A','40692046'], ['D','70907579'], ['G','80503013'], ['D7','20000503'],
  ['E','60350865'], ['B','70530753'], ['C','80460864'], ['D','90790057'],
  ['A','69860420'], ['D7','57095790'], ['G','80030580'], ['D','75020005']
]
const eighth = 30 / 134
const hz = note => 440 * 2 ** ((note - 69) / 12)

// Chase score, 156 BPM. The bell hook leaps up a sixth, then the
// little train of descending notes answers on the backbeat.
const chaseEighth = 30 / 156
const chaseScale = {...scale, a:83, b:84, c:86, x:75}
const chaseChords = {...chords, B7:[47,54,57,63,66]}
const chaseLines = [
  // Boulevard: two eight-bar phrases, the second answered an octave higher.
  [
    ['G','30808531'], ['F','20570205'], ['E','30606531'], ['C','40680806'],
    ['G','30808531'], ['B','20705203'], ['A','40690564'], ['D7','50790205'],
    ['C','6080b086'], ['D','7090c097'], ['G','a0850385'], ['E','60310356'],
    ['A','90406906'], ['B','70503705'], ['C','40686543'], ['D7','20570250']
  ],
  // The thief interrupts the tune in E minor.
  [
    ['E','60630863'], ['C','40460864'], ['A','20240642'], ['B7','30x70x03'],
    ['E','608a0863'], ['G','508a0853'], ['C','408b0864'], ['B7','30x7070x']
  ],
  // The same pursuit motif, compressed and climbing to a higher register.
  [
    ['E','603668a8'], ['C','604668b8'], ['D','705779c9'], ['B7','70x737ax'],
    ['E','8068a868'], ['C','b068b864'], ['A','90694246'], ['D7','70579257']
  ],
  [['G','a0850385'], ['C','608b0864'], ['D','709c0975'], ['G','80350800']],
  // The street bends. A lilting 3+3+2 accent against the sleigh's steady pulse.
  [
    ['G','30850835'], ['D','20570975'], ['E','30680563'], ['C','40680432'],
    ['G','30580385'], ['B','20750732'], ['A','40690468'], ['D7','50790205'],
    ['G','80a50853'], ['F','70950752'], ['E','608a0685'], ['C','40680468'],
    ['A','90640964'], ['C','80b60864'], ['D','709c0975'], ['D7','20570452']
  ],
  // The bells draw breath backwards, then the melody retraces its steps.
  [
    ['E','80630536'], ['B7','70x30730'], ['C','80640460'], ['D','90750570'],
    ['C','40680864'], ['B','30750573'], ['A','20640462'], ['B7','30x707x3'],
    ['E','60a808a6'], ['G','508a0a85'], ['C','608b0b86'], ['F','709c0c97'],
    ['A','90640964'], ['B','a0750375'], ['C','b0860468'], ['B7','a07x073x']
  ],
  // Three rising turns tighten into a dominant seventh before the last duel.
  [
    ['E','30680863'], ['C','40680864'], ['D','50790975'], ['B7','30x707x3'],
    ['A','40690964'], ['B','507a0a75'], ['C','608b0b86'], ['D','709c0c97'],
    ['E','608a0868'], ['G','508a0a85'], ['A','609b0969'], ['D','709c079c'],
    ['C','806408b8'], ['A','906409b9'], ['B7','a07307a7'], ['B7','70x737ax']
  ]
]

// Phase numbers 0–3 are shared with the standalone arcade and music previews.
const racePhase = (progress,round,chapter) => round === 1 || round === 2 ? round :
  chapter >= 1 && chapter <= 3 ? 3 + chapter : progress >= .95 ? 3 : 0

function loopBeat(phase,bar,p,notes,lead,hit) {
  const arch=phase===4, reverse=phase===5
  const off=p%2, back=p===2||p===6, accent=p===0||p===3||p===6
  const answer=bar>=8, fill=bar%4===3
  const half=chaseEighth/2
  // Alternate a wooden escapement and a bright metal tick. The two sides
  // keep marking time even when the downbeat disappears in the inversion.
  if(!off)hit('tick',p%4?64:57,reverse?.115:.076)
  if(arch){
    if(lead) {
      hit('bend',lead-12,accent?.152:.107)
      hit('bell',lead,accent?.13:.084,.014)
    }
    if(accent)hit('punch',60,.26)
    if(back)hit('snap',61,.181)
    if(off)hit('jingle',63,.073)
    if(!lead||answer&&p===7)hit('pluck',notes[p===4?4:3]+12,.118)
    hit('bounce',notes[accent?0:1]+(p===2||p===5?12:0),accent?.22:.111,.012)
  }else if(reverse){
    // Ring the next chord into the bar line. During the first two bars of
    // each phrase a half-time drum break leaves room for the flip.
    const suspended=bar%8<2
    if(lead){
      hit('glass',lead,.167)
      hit('reed',lead-12,.088,.012)
    }
    if(p===1||p===4||p===7){
      const pitch=notes[p===4?4:3]+12
      hit('inhale',pitch,.142,chaseEighth-.19*2**((67-pitch)/12))
    }
    if(p===0||p===5||!suspended&&p===3)hit('punch',60,.29)
    if(suspended?p===4:back)hit('snap',59,.224)
    if(off)hit('hat',58,.105)
    if(answer&&!off)hit('jingle',61,.053)
    if(!off||p===5)hit('bounce',notes[p===6?1:0]+(p===2?12:0),.216,.018)
    else hit('pluck',notes[p===3?4:2],.121)
  }else{
    if(lead){
      hit('bell',lead,off?.091:.132)
      hit('reed',lead-12,.092)
    }
    if(!off||fill&&p===7)hit('punch',60,back?.213:.273)
    if(back)hit('snap',62,.214)
    if(off)hit('hat',62,.09)
    if(!off)hit('jingle',59,.047)
    hit('bounce',notes[p===4?1:0]+(off?12:0),off?.133:.194,.014)
    // The broken chord spirals upward between the eighth notes.
    if(answer||off)hit('glass',notes[2+(p+bar)%3]+12,.079,half)
    if(accent)hit('brass',notes[2],.108)
  }
  if(fill&&p>=6)hit('snap',62+4*(p-6),p===7?.108:.058,half)
}

function chaseBeat(step, phase, hit) {
  const phrase = chaseLines[phase]
  const bar = Math.floor(step / 8) % phrase.length, p = step % 8
  const [chord,line] = phrase[bar]
  const notes = chaseChords[chord], lead = chaseScale[line[p]]
  if(phase>=4)return loopBeat(phase,bar,p,notes,lead,hit)
  const battle = phase === 1 || phase === 2, final = phase === 2
  const bridge = phase === 0 && bar >= 8 && bar < 12
  const off = p % 2, backbeat = p === 2 || p === 6
  if (lead) {
    hit('bell', lead, off ? .112 : .148)
    if (!bridge) hit('reed', lead-12, battle ? .10 : .075, .008)
  }
  // Leave rests for the bass to bounce against a syncopated kick.
  if (!off || battle && p === 3 || final && p === 7) {
    const bass = p === 4 ? notes[1] : notes[0] + (p === 2 || p === 7 ? 12 : 0)
    hit('bounce', bass, off ? .142 : .217, .018)
  }
  // Four-on-the-floor under the sleigh bells, then break the pattern on
  // the robot's arrival. Off-beat octaves keep the bass clear of the kick.
  if (!off && (!bridge || !backbeat) || battle && p === 3 || final && p === 7)
    hit('punch',60,backbeat?.225:.29)
  if (backbeat) hit('snap',bar % 4 === 3 ? 62 : 60,.214)
  if (!bridge && off) hit('bounce',notes[0]+(p===5?12:0),battle?.14:.109)
  if (battle && (p === 0 || p === 3 || p === 6)){
    hit('brass',notes[2],.085)
    hit('brass',notes[3],.052,.008)
  }
  if (off || battle) hit('hat',off?61:64,off?.073:.034)
  if (final || bar%4===3) hit('hat',69,.035,chaseEighth*.5)
  if (off) {
    hit('jingle',63 + p % 4, .061)
    if (bridge) {
      hit('pluck',notes[2 + ((p-1)/2)%3],.125)
    } else {
      hit('pluck',notes[2],.067)
      hit('pluck',notes[p === 3 ? 3 : 4],.065,.012)
    }
  }
  if (battle && !off) hit('jingle',56,.033)
  if (final && off) hit('pluck',notes[3]+12,.061,chaseEighth/2)
  if (final && bar===0) {
    if (p===0) hit('toll',52,.108)
    if (p%2===0) hit('tick',55+p,.123)
  }
  if (bar % 4 === 3 && p === 7) {
    hit('snap',65,.077)
    hit('snap',69,.067,chaseEighth/2)
  }
}

// Synthesize short reusable samples once. The sequencer only transposes them.
function instruments(ctx, pursuit) {
  const rate = 32000
  const {sin, exp, PI} = Math
  const bank = {}
  function make(name, seconds, note, wave) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate)
    const data = buffer.getChannelData(0)
    const frequency = 2 * PI * hz(note)
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      data[i] = wave(t, t * frequency) * Math.min(1, t * 420, (seconds - t) * 55)
    }
    bank[name] = {buffer, note}
  }
  make('bell', 1.24, 76, (t, a) =>
    (.78*sin(a) + .18*sin(2.003*a)) * exp(-4.3*t) +
    (.28*sin(3.018*a) + .12*sin(5.41*a)) * exp(-14*t))
  make('pluck', .43, 62, (t, a) =>
    .82*sin(a)*exp(-10*t) + (.36*sin(2*a) + .23*sin(3*a) + .08*sin(4*a))*exp(-27*t))
  make('bass', .58, 43, (t, a) =>
    .82*sin(a)*exp(-7*t) + (.42*sin(2*a) + .2*sin(3*a))*exp(-12*t))
  make('kick', .27, 60, t => sin(2*PI*(65*t + 2.8*(1-exp(-47*t)))) * exp(-16*t))
  // Two metal shakers followed by the loose clapper of a sleigh bell.
  make('jingle', .22, 60, (t, a) => {
    const bounce = t < .035 ? .55 : 1
    const decay = exp(-24*(t < .035 ? t : t - .035))
    return bounce*decay*(.32*sin(a*13.9) + .32*sin(a*17.61) + .19*sin(a*21.2) + .32*(Math.random()-.5))
  })
  let low = 0
  make('snow', .29, 60, t => {
    low += .24*(Math.random()*2 - 1 - low)
    return low*1.7*exp(-16*t)
  })
  make('wind', .3, 60, t => {
    low += .11*(Math.random()*2 - 1 - low)
    return low*2*sin(PI*t/.3)**2
  })
  // A dented metal panel flexes, rings and springs back into shape.
  make('boing',.32,60,t => {
    const a=2*PI*157*t + 7*sin(2*PI*7*t)*exp(-9*t)
    return (.74*sin(a)+.21*sin(2.42*a)+.14*sin(4.17*a)*exp(-23*t))*exp(-10*t)
  })
  // The skate squeals in three diminishing sweeps, with a scratchy edge.
  let skate=0, grit=0
  make('skid',.79,60,t => {
    const wobble=sin(2*PI*(3*t+1.25*t*t))
    const noise=Math.random()*2-1
    grit+=.32*(noise-grit)
    skate+=2*PI*(970-580*t+290*wobble)/rate
    const bite=.61+.39*wobble*wobble
    return (.48*sin(skate)+.16*sin(skate*2)+.55*(noise-grit))*bite*(1-.83*t)
  })
  // Rubber brake, squeeze horn and a clipped little delivery-robot speaker.
  make('brake',.315,60,t => {
    const a=2*PI*(1090*t-1150*t*t)+.85*sin(153*t)
    return (.52*sin(a)+.21*sin(2.07*a)+.25*(Math.random()*2-1))*sin(PI*t/.315)**.65
  })
  make('honk',.165,69,(t,a) => {
    const w=a+2.3*sin(31*t)
    return (.65*sin(w)+.2*sin(2*w)+.15*sin(3*w))*sin(PI*t/.165)
  })
  make('beep',.086,76,(t,a) =>
    (.72*sin(a)+.18*sin(3*a))*Math.min(1,(.086-t)*41))
  make('powerDown',.405,60,t => {
    // Drop a staircase of pitches as the motor runs out of charge.
    const step=Math.floor(t/.045)
    const phase=2*PI*(t%.045)*880*.73**step
    return Math.tanh(1.7*sin(phase))*sin(PI*(t%.045)/.045)*(1-1.6*t)
  })
  if (pursuit) {
    make('punch',.32,60,t=>{
      const phase=2*PI*(55*t+2.42*(1-exp(-68*t)))
      const kick=Math.tanh(1.46*sin(phase)+.28*sin(2*phase))
      return kick*exp(-11*t)+.18*(Math.random()*2-1)*exp(-185*t)
    })
    let lastNoise=0
    make('hat',.145,60,t=>{
      const n=Math.random()-.5
      const high=n-lastNoise
      lastNoise=n
      return high*exp(-32*t)
    })
    make('brass',.265,55,(t,a)=>{
      const w=a+.13*sin(t*34)
      return Math.tanh(1.4*sin(w)+.6*sin(w*2.013)+.4*sin(w*3)+.25*sin(w*4.02))*exp(-7.3*t)
    })
    make('bounce',.30,43,(t,a) => {
      const b = a + .31*(1-exp(-84*t))
      return Math.tanh(1.2*sin(b)+.54*sin(2*b)+.37*sin(3*b)*exp(-7*t))*exp(-8.1*t)
    })
    make('reed',.29,62,(t,a) =>
      (.71*sin(a)+.21*sin(a*2.004)+.17*sin(a*3.001)+.09*sin(a*5))*exp(-7*t))
    make('snap',.185,60,(t,a) => {
      const noise = Math.random()*2-1
      low += .41*(noise-low)
      return .68*sin(a*.74)*exp(-24*t)+(noise-low)*.99*exp(-17*t)
    })
    make('bend',.36,62,(t,a)=>{
      // Slide gently up to the note before the higher harmonics settle.
      const w=a+2.6*exp(-24*t)+.21*sin(t*34)
      return (.82*sin(w)+.26*sin(w*2.013)+.17*sin(w*3))*exp(-7.3*t)
    })
    make('glass',.54,76,(t,a)=>
      .78*sin(a)*exp(-8.1*t)+(.42*sin(2.713*a)+.17*sin(4.12*a))*exp(-28*t))
    make('inhale',.19,67,(t,a)=>
      (.8*sin(a)+.21*sin(2*a)+.15*sin(3.017*a))*exp(-20*(.19-t)))
    make('tick',.082,60,(t,a)=>
      (.74*sin(4.32*a)+.5*sin(7.21*a)+.38*(Math.random()*2-1))*exp(-77*t) +
      .39*sin(2.76*a)*exp(-135*Math.abs(t-.026)))
    make('toll',1.69,55,(t,a)=>
      (.52*sin(a)+.23*sin(2.003*a)+.3*sin(3*a))*exp(-2.39*t) +
      (.38*sin(2.39*a)+.16*sin(4.1*a)+.14*sin(6.26*a))*exp(-8.24*t))
    // Two slightly detuned bows swell together, then release slowly.
    make('strings',1.38,62,(t,a)=>{
      const w=a+.14*sin(32*t)
      const bow=.42*sin(w)+.37*sin(1.004*a)+.25*sin(2*w)+.17*sin(3.008*a)+.09*sin(5*w)
      return bow*(1-exp(-11*t))*sin(PI*t/1.38)**.74
    })
    // Each firework has a single boom and a trail of smaller crackles.
    let rumble=0
    make('firework',.69,60,t=>{
      const n=Math.random()*2-1
      rumble+=.038*(n-rumble)
      const sparks=sin(t*82+1.6*sin(t*63))**14
      return (rumble*3.2+.49*sin(2*PI*(58*t+1.42*(1-exp(-70*t)))))*exp(-10*t) +
        n*(.33+.53*sparks)*exp(-4.3*t)
    })
  }
  return bank
}

function sampler(ctx, bank, startVoice) {
  return (bus, name, note, volume, time) => {
    const sample = bank[name]
    const source = ctx.createBufferSource()
    source.buffer = sample.buffer
    source.playbackRate.value = 2 ** ((note - sample.note) / 12)
    const amp = ctx.createGain()
    amp.gain.value = volume
    source.connect(amp).connect(bus)
    startVoice(source, time)
  }
}

function playEffect(ctx,effects,sound,startVoice,pursuit,name,index,now) {
  const s = (key, note, volume, delay = 0) => sound(effects, key, note, volume, now + delay)
  const roll = (notes, gap, volume) => notes.forEach((note,i) => s('bell', note, volume, i*gap))
  function swoop(from, to, length, volume, delay = 0) {
    const start = now + delay
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.frequency.setValueAtTime(from, start)
    osc.frequency.exponentialRampToValueAtTime(to, start + length)
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(volume, start + .012)
    amp.gain.exponentialRampToValueAtTime(.0001, start + length)
    osc.connect(amp).connect(effects)
    startVoice(osc, start)
    osc.stop(start + length)
  }
  function collision(smash, parcels) {
    // Same first beat across characters: a bright rising bat crack or
    // the dull descending thump of a lost heart.
    if (smash) {
      s('kick',68,.19)
      s('pluck',86,.165)
      swoop(225,880,.19,.12)
      s('bell',91,.119,.065)
    } else {
      s('kick',54,.233)
      s('snow',49,.225)
      swoop(314,58,.38,.174)
    }
    if (parcels) {
      for (const [i,delay] of [.085,.174,.273].entries()) {
        s('snow',61+i*4,.133-.018*i,delay)
        s('pluck',57+5*i,.078-.009*i,delay)
      }
    }
  }
  switch (name) {
    case 'click': s('pluck',74,.19); s('pluck',79,.12,.038); break
    case 'start': roll([62,67,71,74],.073,.16); s('jingle',55,.085); break
    case 'lane': s('wind',67,.14); break
    case 'jump':
      s('wind',59,.15)
      swoop(285,1150,.36,.15)
      swoop(570,1820,.23,.05)
      break
    case 'dive': swoop(640,105,.17,.13); s('wind',69,.11); break
    case 'bat': roll([71,76,83],.063,.19); s('jingle',63,.13); break
    case 'magnet': swoop(370,1480,.29,.12); roll([76,80,83,88],.055,.15); break
    case 'heal': roll([72,76,79,84],.083,.2); s('jingle',66,.13,.2); break
    case 'swing': s('wind',75,.32); swoop(680,145,.16,.16); break
    case 'smash':
      s('kick',54,.34); s('snow',71,.23); s('pluck',87,.31)
      swoop(168,725,.21,.17)
      roll([76,83],.06,.17)
      break
    case 'land': s('snow',59,.18); s('kick',62,.13); break
    case 'coin': {
      const n = [76,79,81,83,86,88,86,83][Math.abs(index | 0) % 8]
      s('pluck',n-12,pursuit?.09:.12)
      s('bell',n,pursuit?.123:.18,.024)
      break
    }
    case 'hit':
      s('snow',49,.4)
      s('kick',56,.32)
      swoop(325,45,.48,.29)
      break
    case 'yellowBump':
      collision(false,true)
      s('brake',60,.157,.042)
      s('boing',65,.132,.339)
      s('kick',66,.091,.545)
      break
    case 'yellowSmash':
      collision(true,true)
      swoop(280,1175,.31,.089,.115)
      s('jingle',66,.106,.287)
      s('bell',90,.155,.29)
      s('bell',93,.097,.385)
      s('snow',59,.157,.675)
      break
    case 'blueBump':
      collision(false,true)
      s('honk',69,.137,.111)
      s('wind',66,.147,.122)
      s('honk',64,.134,.326)
      s('wind',61,.119,.335)
      s('snow',62,.13,.593)
      break
    case 'blueSmash':
      collision(true,true)
      s('honk',76,.132,.112)
      s('honk',81,.112,.239)
      for (const [i,delay] of [.102,.314,.56].entries()) {
        s('wind',69-i*4,.174-.024*i,delay)
        swoop(785-115*i,331,.179,.079-.012*i,delay+.04)
      }
      break
    case 'robotBump':
      collision(false,false)
      s('beep',88,.126,.089)
      s('beep',81,.113,.191)
      s('boing',66,.162,.26)
      for (const delay of [.383,.455,.54]) s('jingle',72,.058,delay)
      s('kick',71,.143,.615)
      break
    case 'robotSmash':
      collision(true,false)
      s('boing',72,.123,.089)
      s('beep',86,.126,.185)
      s('beep',93,.114,.273)
      s('powerDown',60,.133,.361)
      s('snow',68,.133,.74)
      break
    case 'barrierHit':
      s('kick',54,.27)
      s('brake',72,.144,.03)
      s('tick',52,.21,.128)
      s('snow',56,.24,.247)
      s('tick',59,.13,.286)
      s('snow',65,.17,.451)
      break
    case 'boxHit':
      s('kick',60,.26)
      s('snow',47,.32)
      swoop(302,103,.13,.15)
      // A hollow box caves in, followed by three tumbling flaps.
      for (const [i,delay] of [.059,.135,.234].entries()) {
        s('pluck',55+5*i,.145-.03*i,delay)
        s('snow',62+4*i,.24-.04*i,delay)
      }
      break
    case 'snowHit':
      s('snow',45,.35)
      s('kick',54,.225)
      s('wind',48,.19,.04)
      swoop(237,740,.19,.105)
      swoop(740,148,.28,.11,.19)
      s('snow',58,.18,.38)
      break
    case 'driftHit':
      s('wind',52,.23)
      s('snow',44,.34)
      swoop(257,98,.24,.14)
      // The first shake dislodges a clump, the second just a dusting.
      for (const [i,delay] of [.33,.61].entries()) {
        s('snow',60+8*i,.28-.065*i,delay)
        s('jingle',63+5*i,.102-.021*i,delay)
        swoop(364+124*i,659+125*i,.10,.079,delay+.022)
      }
      break
    case 'vanHit':
      s('kick',58,.18)
      s('boing',60,.25)
      s('wind',55,.19,.075)
      swoop(550,1319,.19,.097,.083)
      swoop(1319,370,.229,.093,.27)
      s('snow',57,.25,.53)
      s('kick',66,.187,.53)
      break
    case 'slip':
      s('skid',60,.174)
      s('wind',48,.16)
      s('snow',68,.12,.232)
      s('snow',64,.14,.471)
      // Catch the first foot, then plant the second as traction returns.
      s('pluck',69,.11,.707)
      s('kick',71,.142,.84)
      s('pluck',74,.128,.84)
      break
    case 'bell': roll([86,91],.123,.175); s('jingle',54,.12); break
    case 'chapter':
      s('toll',55,.224)
      s('wind',41,.183,.09)
      swoop(56,219,.82,.127,.258)
      for(const [i,t] of [0,.163,.285,.37,.423].entries())s('tick',52+4*i,.16,t)
      break
    case 'grip':
      s('tick',43,.25)
      s('kick',43,.27)
      s('brake',54,.15,.035)
      swoop(182,46,.37,.19)
      swoop(494,122,.51,.069,.086)
      s('wind',48,.16,.115)
      break
    case 'pulseWarn':
      // An unmistakable short-short-long triplet at the warning, well
      // ahead of the actual jump. Never schedule an impact on this timer.
      for(const [i,t] of [0,.128,.344].entries()){
        s('tick',55,.16,t)
        s('beep',i===2?76:69,.152,t+.008)
      }
      s('wind',46,.21,.17)
      swoop(650,418,.26,.08,.391)
      break
    case 'push':
      s('wind',57,.32)
      s('punch',58,.21)
      swoop(640,107,.32,.115)
      s('bend',50,.118,.145)
      break
    case 'feat': roll([79,86],.082,.085); break
    case 'charge': roll([78,83,90,95],.085,.14); break
    case 'rescueShot':
      swoop(315,1580,.34,.15)
      roll([83,86,90],.068,.17)
      break
    case 'clear':
      s('tick',68,.134)
      s('glass',83,.162)
      s('glass',91,.15,.082)
      s('jingle',65,.118,.095)
      break
    case 'clock':
      // The turning key traces the watch's 410 ms arc to the thief.
      for(const [i,t] of [0,.114,.204,.272,.322].entries())s('tick',58+i*4,.153,t)
      s('glass',79,.165)
      s('wind',57,.165,.053)
      s('inhale',67,.176,.208)
      break
    case 'clockHit':
      s('punch',63,.246)
      s('toll',62,.149)
      s('snow',74,.186)
      s('glass',86,.125,.043)
      s('glass',93,.126,.105)
      break
    case 'flip':
      s('wind',37,.27)
      swoop(176,910,.68,.102)
      swoop(880,110,.75,.084,.257)
      for(const [i,n] of [59,62,67,71,74].entries()){
        s('inhale',n,.128,i*.121)
        s('glass',n+12,.1,.76-i*.066)
      }
      break
    case 'checkpoint':
      s('tick',58,.132)
      s('pluck',62,.156)
      s('glass',67,.141,.07)
      s('glass',71,.137,.157)
      break
    case 'shield':
      s('snow',68,.22)
      s('wind',60,.195)
      s('toll',67,.23)
      swoop(157,652,.27,.12)
      for(const [i,n] of [91,86,83,79].entries())s('glass',n,.099,.085+i*.04)
      break
    case 'theft':
      // The motor passes overhead, then the thief chirps a descending fifth.
      s('wind',47,.21)
      swoop(148,392,.32,.073)
      swoop(392,123,.56,.11,.29)
      swoop(hz(81),hz(86),.10,.091,.16)
      swoop(hz(79),hz(74),.17,.085,.29)
      s('jingle',66,.13,.33)
      break
    case 'storm':
      // Stagger the peaks of the wind samples to make one swelling gust.
      s('wind',36,.25)
      s('wind',45,.21,.24)
      s('wind',52,.17,.48)
      s('wind',40,.17,.57)
      swoop(294,587,.57,.036,.16)
      swoop(587,392,.52,.027,.69)
      break
    case 'boulder':
      for (const delay of [0,eighth*.75]) {
        s('kick',52,.16,delay)
        swoop(hz(62),hz(55),.13,.14,delay)
        s('snow',47,.13,delay+.04)
      }
      break
    case 'duel':
      for (const [i,note] of [50,55,59,62].entries()) {
        const delay = i*eighth*.5
        s('pluck',note,.17,delay)
        s('bell',note+12,.10,delay)
      }
      s('kick',55,.24)
      s('jingle',56,.13,eighth*1.5)
      break
    case 'throw':
      s('snow',69,.25)
      s('pluck',79,.13)
      s('wind',74,.24,.18)
      swoop(390,1047,.145,.096,.22)
      break
    case 'spectacle':
      s('wind',69,.11)
      roll([74,79,86,83,91],.082,.1)
      break
    case 'treasure':
      roll([76,79,83,86,91],.076,.125)
      s('jingle',81,.15,.23)
      break
    case 'bonk':
      s('jingle',67,.17,.22)
      swoop(214,845,.128,.09)
      break
    case 'fluster':
      swoop(830,205,.27,.078)
      break
    case 'mall':
      roll([76,79,83,86],.083,.116)
      s('jingle',76,.14,.18)
      break
    case 'fair':
      s('jingle',68,.18)
      roll([71,74,79],.105,.13)
      break
    case 'sewer':
      swoop(741,85,.39,.115)
      s('wind',53,.22)
      s('kick',52,.21,.38)
      s('pluck',81,.12,.43)
      break
    case 'bossHit':
      s('snow',57,.32)
      s('kick',68,.18)
      swoop(784,196,.135,.13)
      s('jingle',72,.11,.05)
      roll([83,86],.055,.115)
      break
    case 'breakaway':
      s('wind',44,.19,.09)
      swoop(175,1175,.47,.091,.1)
      ;[79,76,71].forEach((n,i) => s('pluck',n,.14,.12+i*eighth*.5))
      break
    case 'rescued':
      // Resolve the thief's falling motif with a rising G-major flourish.
      roll([67,71,74,79,83,86,91],eighth*.5,.135)
      s('bass',43,.19,.08)
      s('bass',50,.14,2*eighth)
      s('jingle',64,.13,3*eighth)
      s('jingle',70,.105,3.5*eighth)
      break
    case 'midnight': {
      // Seconds from crossing the finish line. The escapement catches,
      // speeds up and releases the hammer as both hands reach twelve.
      for(const [i,t] of [.2,.45,.65,.82,.96,1.075,1.16].entries())
        s('tick',i%2?62:54,.118+i*.012,t)
      s('wind',39,.144,.32)
      s('inhale',55,.124,.87)
      s('toll',55,.301,1.25)
      s('toll',43,.177,1.265)
      s('bell',74,.124,1.28)
      // Follow the lights up the scale, then let D major resolve into G
      // as the gift passes from Santa to the runner.
      for(const [i,n] of [67,71,74,76,79,83,86,88,90,93].entries())
        s('glass',n,.137-i*.005,1.5+i*.16)
      for(const n of [62,66,69])s('strings',n,.079,2.26)
      for(const [i,n] of [55,62,67,71].entries()){
        s('strings',n,.138,3.1+i*.054)
        s('brass',n,.088,3.1+i*.054)
      }
      s('bass',43,.201,3.1)
      for(const [t,n] of [[3.1,67],[3.27,71],[3.44,74],[3.61,79],[3.78,83],[4.01,81]])
        s('bell',n,.146,t)
      s('toll',62,.13,3.8)
      s('glass',79,.146,4.27)
      s('bell',91,.095,4.286)
      for(const [i,t] of [1.43,2.22,3.4,4.27].entries()){
        s('firework',[60,56,63,54][i],i===3?.18:.125,t)
        s('jingle',64+i*2,.087,t+.056)
      }
      break
    }
    case 'win':
      roll([67,71,74,79,78,81,83],.132,.21)
      ;[43,50,48,50,55].forEach((n,i) => s('bass',n,.26,i*.2))
      ;[67,71,74,79].forEach(n => s('bell',n,.135,1.14))
      s('jingle',58,.13,1.14)
      break
    case 'lose':
      roll([76,74,71,67],.185,.14)
      s('bass',40,.23,.56)
      break
  }
}

// For listening tests only. Use the same voices and mix in an OfflineAudioContext.
export function scheduleChasePreview(ctx, sections, cues=[]) {
  const start = (source,t) => source.start(t)
  const sound = sampler(ctx,instruments(ctx,true),start)
  const effects = ctx.createGain()
  effects.gain.value = .8
  effects.connect(ctx.destination)
  for(const {name,index,time} of cues)playEffect(ctx,effects,sound,start,true,name,index,time+.003)
  let t = 0
  for (const {round,bars,chapter} of sections) {
    const phase=chapter?racePhase(0,round,chapter):round
    for (let i=0; i<bars*8; i++) {
      chaseBeat(i,phase,(name,note,level,delay=0) =>
        sound(ctx.destination,name,note,level*.8*.68,t+delay))
      t += chaseEighth
    }
  }
  return t
}

export function makeAudio(pursuit = false) {
  let ctx, sound, master, music, effects, timer, phase = 0
  let mode = 'menu', enabled = true, interrupted = false, step = 0, next = 0
  const voices = new Set()
  const audible = () => enabled && !interrupted && ctx?.state === 'running'

  function startVoice(source, time) {
    source.onended = () => voices.delete(source)
    source.start(time)
    voices.add(source)
  }

  function silence() {
    // AudioContext.currentTime freezes during OS interruptions. Cancel even
    // future voices so they cannot all fire when the clock starts again.
    for (const source of voices) {
      source.stop()
      source.disconnect()
    }
    voices.clear()
  }

  function beat(t) {
    const hit = (name, note, volume, delay = 0) => sound(music, name, note, volume, t + delay)
    if (pursuit) return chaseBeat(step, phase, hit)
    const bar = Math.floor(step / 8)
    const pos = step % 8
    const [chord, line] = score[bar]
    const notes = chords[chord]
    const lead = scale[line[pos]]
    const bridge = bar >= 16 && bar < 20
    if (lead) {
      hit('bell', lead, pos % 2 ? .11 : .145)
      if (bar >= 8) hit('pluck', lead - 12, .071, .008)
    }
    if (pos === 0 || pos === 4) {
      hit('bass', notes[pos / 4], .23)
      if (!bridge) hit('kick', 60, .12)
    }
    if (bridge) {
      hit('pluck', notes[2 + [0,1,2,1][pos % 4]], .088, .012)
    } else if (pos === 2 || pos === 6) {
      for (let i = 2; i < 5; i++) hit('pluck', notes[i], .073, (i - 2)*.012)
      hit('snow', 69, .084)
    }
    if (pos % 2 === 0 || (bar >= 8 && !bridge)) {
      hit('jingle', pos % 4 === 2 ? 61 : 58, pos % 2 ? .018 : .042)
    }
    if (bar % 8 === 7 && pos >= 6) hit('snow', 61 + pos, .1)
  }

  function schedule() {
    if (!audible() || mode !== 'run') return
    // Drop elapsed time after a long frame instead of firing every missed beat.
    const now = ctx.currentTime
    if (next < now) next = now + .005
    while (next < now + .18) {
      beat(next)
      next += pursuit ? chaseEighth : eighth * (step % 2 ? .91 : 1.09)
      step = (step + 1) % ((pursuit ? chaseLines[phase] : score).length * 8)
    }
  }

  function sync() {
    if (!ctx) return
    const active = audible()
    const run = active && mode === 'run'
    if (!active) silence()
    master.gain.setTargetAtTime(active ? .8 : 0, ctx.currentTime, .009)
    music.gain.setTargetAtTime(run ? .68 : 0, ctx.currentTime, run ? .012 : .025)
    if (run && !timer) {
      next = ctx.currentTime + .025
      schedule()
      timer = setInterval(schedule, 70)
    } else if (!run && timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio || interrupted) return
    try {
      if (!ctx) {
        ctx = new Audio()
        master = ctx.createGain()
        master.connect(ctx.destination)
        music = ctx.createGain()
        music.gain.value = 0
        music.connect(master)
        effects = ctx.createGain()
        effects.connect(master)
        sound = sampler(ctx, instruments(ctx,pursuit), startVoice)
        ctx.onstatechange = sync
        sync()
      }
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {})
    } catch {
      // Some embedded browsers deny Web Audio even during a gesture.
      clearInterval(timer)
      timer = null
      silence()
      if (ctx) {
        ctx.onstatechange = null
        ctx.close?.()?.catch(() => {})
      }
      ctx = null
    }
  }

  function play(name, index = 0) {
    if (!audible()) return
    playEffect(ctx,effects,sound,startVoice,pursuit,name,index,ctx.currentTime+.003)
  }

  function setMode(value) {
    if (mode === value) return
    if (value !== 'end') silence()
    mode = value
    if (mode === 'menu' || mode === 'end') phase = step = 0
    sync()
  }
  function setRacePhase(progress, round, chapter=0) {
    if (!pursuit) return
    const cue = racePhase(progress,round,chapter)
    if (cue === phase) return
    // Keep the sequencer clock, switching only at the next unscheduled beat.
    phase = cue
    step = 0
  }
  function setEnabled(value) {
    enabled = Boolean(value)
    sync()
  }
  function interrupt(value) {
    interrupted = Boolean(value)
    sync()
  }
  return {unlock, setEnabled, setMode, setRacePhase, play, interrupt}
}
