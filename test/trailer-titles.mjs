// Runs in the capture page only. All positions are in 1080p design units.
export async function artDirection({art,logo}){
  const film=document.createElement('canvas')
  film.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:5000'
  film.width=innerWidth; film.height=innerHeight; document.body.append(film)
  const g=film.getContext('2d')
  g.scale(innerWidth/1920,innerWidth/1920)
  const load=async url=>{const img=new Image();img.src=url;await img.decode();return img}
  const [poster,mark]=await Promise.all([load(art),load(logo),document.fonts.load('900 110px Nunito')])
  const mix=(a,b,t)=>a+(b-a)*t
  const ramp=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
  function smooth(t,a,b){const x=ramp(t,a,b);return x*x*(3-2*x)}
  window.direct=(cam,scene,r)=>{
    const t=window.movieTime
    if(!(t>=0))return
    const cut=n=>Math.round(n*60/156*window.captureFps)/window.captureFps
    if(t>=cut(32)){
      // Give the aurora and both firework bursts a little extra headroom.
      const wide=smooth(t,14.18,15.14)*(1-smooth(t,15.69,16.40))
      cam.fov+=7*wide
      cam.rotation.x-=.036*wide
      return
    }
    const boss=scene.getObjectByName('Gripper')
    if(!boss)throw Error('Missing villain')
    function tight(k,fov,lift=0){
      cam.fov=mix(cam.fov,fov,k)
      cam.position.x=mix(cam.position.x,boss.position.x*.6,k)
      cam.rotation.x=mix(cam.rotation.x,Math.atan2(boss.position.y+lift-cam.position.y,cam.position.z-boss.position.z),k)
    }
    if(t<1.15)tight(1-smooth(t,.21,1.14),18+t*2)
    if(t>=cut(16)&&t<cut(20)){
      // Drop alongside the runner for the first throw.
      const k=smooth(t,6.21,7.67)
      cam.position.set(-1.35+.86*k,2.06+.48*k,4.27+.54*k)
      cam.rotation.set(-.087-.05*k,-.045+.026*k,.043-.061*k)
      cam.fov=52-6*k
    }
    if(t>10.23){
      const k=smooth(t,10.36,11.06)*(1-smooth(t,11.7,12.37))
      tight(k,22,.53*smooth(t,11.05,11.69))
    }
    for(const cue of window.cues||[]){
      const dt=t-cue.time
      if(dt<0||dt>.38||cue.name!=='bossHit')continue
      const recoil=Math.sin(38*dt)*Math.exp(-dt*11)
      cam.rotation.z+=.029*recoil
      cam.fov+=2*recoil
    }
  }
  function glow(x,y,r,color){
    const c=g.createRadialGradient(x,y,0,x,y,r)
    c.addColorStop(0,color)
    c.addColorStop(1,'rgba(63,149,255,0)')
    g.fillStyle=c
    g.fillRect(x-r,y-r,2*r,2*r)
  }
  function star(x,y,r,tilt=0,color='#fff'){
    if(r<=0)return
    g.save()
    g.translate(x,y)
    g.rotate(tilt)
    glow(0,0,r*1.8,'#eeffffcc')
    g.fillStyle=color
    g.beginPath()
    for(let i=0;i<4;i++){
      g.lineTo(r,0)
      g.quadraticCurveTo(r*.12,r*.12,0,r)
      g.rotate(Math.PI/2)
    }
    g.fill()
    g.restore()
  }
  function line(text,x,y,w,font,gold){
    g.save()
    g.translate(x,y)
    g.font='900 '+font+'px Nunito'
    g.textAlign='center'
    g.lineJoin='round'
    g.scale(w/g.measureText(text).width,1)
    const grad=g.createLinearGradient(0,-font*.77,0,font*.05)
    for(const [i,color] of (gold?['#fffbd9','#ffdd43','#ff9805']:['white','#f8ffff','#67dcff']).entries())
      grad.addColorStop(i/2,color)
    for(const [color,d,size] of [['#03123a',.109,.192],['#044592',.047,.18],['#031945',0,.149]]){
      g.strokeStyle=color
      g.lineWidth=font*size
      g.strokeText(text,0,d*font)
    }
    g.fillStyle=gold?'#da5403':'#1584cb'
    g.fillText(text,0,font*.039)
    g.fillStyle=grad
    g.fillText(text,0,0)
    g.restore()
  }
  function superTitle(t,duration,side,first,second){
    if(t<0||t>=duration)return
    const enter=smooth(t,0,.165),exit=smooth(t,duration-.18,duration)
    const strike=ramp(t,.07,.29)
    const k=1-.28*(1-enter)+.075*Math.sin(Math.PI*strike)-.086*exit+.041*t/duration
    g.save()
    g.globalAlpha=enter*(1-exit)
    g.translate(960+side*(570+320*(1-enter)+215*exit-18*t/duration),side>0?435:420)
    g.rotate(-.08)
    g.scale(k,k)
    glow(0,0,437,'#03154cdf')
    g.transform(1,0,-.074,1,0,0)
    line(first,0,-11,440,92,false)
    const pop=smooth(t,.087,.209)
    g.globalAlpha*=pop
    line(second,0,99+45*(1-pop),557,125,true)
    star(-225,-77,28*Math.sin(ramp(t,.15,.56)*Math.PI),t)
    star(267,22,32*Math.sin(ramp(t,.67,1.08)*Math.PI),t+.66)
    g.restore()
  }
  const shade=g.createRadialGradient(960,530,465,960,530,1120)
  shade.addColorStop(0,'rgba(8,9,65,0)')
  shade.addColorStop(1,'rgba(14,3,68,.29)')
  function card(t){
    g.save()
    const bleed=11+10*t
    g.drawImage(poster,-bleed,-bleed*9/16,1920+2*bleed,1080+bleed*9/8)
    const w=734*(.72+.28*smooth(t,-.12,.068)+.052*Math.sin(Math.PI*ramp(t,0,.31))+.011*t)
    const h=w*mark.height/mark.width
    const y=462+6*Math.cos(3*t)
    glow(423,y,526,'#063c83b3')
    g.drawImage(mark,428-w/2,y-h/2,w,h)
    g.globalAlpha=smooth(t,.13,.34)
    line('PLAY IN YOUR BROWSER',428,780-21*g.globalAlpha,591,48,false)
    star(93,741,17,.17,'#ffe647')
    star(763,741,17,.17,'#ffe647')
    star(159,389,45*Math.sin(Math.PI*ramp(t,.27,.87)),t*.9)
    star(719,330,49*Math.sin(Math.PI*ramp(t,.74,1.36)),t)
    star(558,637,34*Math.sin(Math.PI*ramp(t,1.26,1.93)),t*.66)
    // Keep snow at the edges of the logo and away from the runner's eyes.
    for(let i=0;i<94;i++){
      const depth=.12+((i*73)%97)/97
      const x=(i*907+2100-(295+depth*306)*t)%2100-80
      const y=(i*719+t*174*depth)%1150-35
      if(x>50&&x<810&&y>195&&y<810||x>1080&&x<1510&&y<542)continue
      g.globalAlpha=.36+.31*Math.cos(t*4+i)
      g.fillStyle='#fff'
      g.beginPath()
      g.ellipse(x,y,3.8*depth+1,2*depth+1,-.38,0,Math.PI*2)
      g.fill()
    }
    g.restore()
  }
  window.paint=t=>{
    g.clearRect(0,0,1920,1080)
    if(t<18){
      g.fillStyle=shade
      g.fillRect(0,0,1920,1080)
      superTitle(t-3.18,2.72,1,'HE TWISTS','THE CITY.')
      superTitle(t-7.73,2.11,-1,'YOU’VE GOT','SNOWBALLS.')
      for(const cue of window.cues||[]){
        const dt=t-cue.time
        if(cue.name==='bossHit'&&dt>=0&&dt<.22){
          glow(960,387,706,'rgba(152,254,255,'+.32*(1-dt/.22)**2+')')
        }
      }
    }else card(t-18.08)
    // A soft flash out of the gold confetti, in sync with the last chord.
    const flash=smooth(t,17.82,18)*(1-smooth(t,18,18.22))
    if(flash>0){
      g.fillStyle='rgba(219,250,255,'+flash+')'
      g.fillRect(0,0,1920,1080)
    }
  }
}
