import * as T from 'three'
import {optics} from './optics.js'
import {footsteps} from './snow.js'
import {lighting} from './lighting.js'
import {makeRunner, makeSanta} from './actors.js'
import {makeObstacle, animateObstacle} from './obstacles.js'
import {deliveryVan} from './vans.js'
import {deliveryCargo} from './delivery-cargo.js'
import {moveDelivery,robotDisplay} from './delivery-motion.js'
import {snowbank,snowTrack} from './snowbank.js'
import {junction} from './chapters.js'
import {localX,onRoad} from './split.js'
import {recoil} from './reactions.js'
import {ROLL} from './chase.js'
import {buildStreet, radial} from './street.js'
import {powerEffects} from './powers.js'
import {HEIGHT, LANE, GOAL, GRAVITY, kinds, PULL, BAT_BEAT} from './race.js'

const {PI,sin,cos,min,max,random} = Math
const {lerp,smoothstep,clamp} = T.MathUtils
export const GREETING_DURATION=1.65


function medallion(){
  const shape=new T.Shape()
  const corners=Array.from({length:10},(_,i)=>{
    const a=PI*i/5,r=i%2?.227:.417
    return new T.Vector2(sin(a)*r,cos(a)*r)
  })
  corners.forEach((v,i)=>{
    const a=v.clone().lerp(corners[(i+9)%10],.13)
    const b=v.clone().lerp(corners[(i+1)%10],.13)
    if(i===0)shape.moveTo(a.x,a.y)
    else shape.lineTo(a.x,a.y)
    shape.quadraticCurveTo(v.x,v.y,b.x,b.y)
  })
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:.085,bevelSegments:2,steps:1,bevelThickness:.062,bevelSize:.05,curveSegments:2})
  geo.center()
  const mat=new T.MeshBasicMaterial()
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vFacet,vLocal,vEye;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
        #include <project_vertex>
        vFacet=normalize(mat3(viewMatrix*modelMatrix*instanceMatrix)*normal);
        vLocal=position;
        vEye=-mvPosition.xyz;
      `)
    shader.fragmentShader='varying vec3 vFacet,vLocal,vEye;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        // Slightly domed gold faces, bright chamfers and a moving glint.
        vec3 n=normalize(vFacet+vec3(vLocal.xy*.78,0.));
        vec3 v=normalize(vEye);
        float front=smoothstep(.104,.106,abs(vLocal.z));
        float crown=dot(n,normalize(vec3(-.23,.52,.86)));
        float flash=pow(max(0.,dot(n,normalize(v+vec3(-.63,.43,.89)))),32.);
        float gleam=pow(max(0.,dot(n,normalize(v+vec3(.32,.68,.85)))),64.);
        vec3 sides=mix(vec3(.58,.066,.002),vec3(1.45,.64,.029),clamp(n.y+.47,.0,1.));
        vec3 gold=mix(vec3(1.,.254,.002),vec3(1.68,1.02,.068),smoothstep(.41,1.,crown));
        float ribbon=1.-smoothstep(.015,.091,abs(n.x-.32*n.y+.20));
        outgoingLight=mix(sides,gold,front)+vec3(1.32,.82,.31)*(flash*.93+gleam*.95+ribbon*.5);
        outgoingLight+=vec3(.95,.60,.21)*smoothstep(.76,.955,n.y);
        #include <opaque_fragment>
      `)
  }
  return new T.InstancedMesh(geo,mat,48)
}

function powder(){
  const geo=new T.BufferGeometry(), p=[]
  for(let i=0;i<1650;i++)p.push(random()*21-10.5,random()*12,random()*35-27,random())
  const seed=new T.InterleavedBuffer(new Float32Array(p),4)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(seed,3,0))
  geo.setAttribute('seed',new T.InterleavedBufferAttribute(seed,1,3))
  const uniforms={time:{value:0},travel:{value:0},px:{value:1}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float seed;
      uniform float time, travel, px;
      varying float opacity;
      void main(){
        vec3 point=position;
        point.x+=sin(time*1.4+seed*29.)*.35+.46*cos(time*.7+seed*16.);
        point.y=mod(point.y-time*(.49+seed*.8),12.);
        point.z=mod(point.z+27.+travel,35.)-27.;
        vec4 mv=modelViewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mv;
        float z=-mv.z;
        gl_PointSize=clamp(px*(.018+.046*seed)/max(1.4,z),1.,22.);
        opacity=(.35+.64*seed)*smoothstep(.88,4.7,z)*(1.-smoothstep(14.,32.,z));
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float r=2.*length(gl_PointCoord-.5);
        gl_FragColor=vec4(.8,.88,1.,opacity*(1.-smoothstep(.09,.95,r)));
      }`
  })
  const obj=new T.Points(geo,mat)
  obj.frustumCulled=false
  return {obj,advance(time,travel,height){
    uniforms.time.value=time
    uniforms.travel.value=travel
    uniforms.px.value=height
  }}
}

function sparks(scene){
  const spark=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),225)
  spark.frustumCulled=false
  spark.count=0;scene.add(spark)
  const dummy=new T.Object3D(), col=new T.Color()
  const motes=[]
  // Billowing powder and a few bright streaks at the edge of a pickup.
  const spray=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(new Float32Array(225*3),3)
  const data=new T.Float32BufferAttribute(new Float32Array(225*3),3)
  spray.setAttribute('position',position);spray.setAttribute('payload',data)
  const mist=new T.Points(spray,new T.ShaderMaterial({
    uniforms:{screen:{value:700}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 payload;
      varying vec3 info;
      uniform float screen;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        info=payload;
        gl_PointSize=clamp(screen*payload.x/max(1.,-mv.z),1.,175.);
      }`,
    fragmentShader:`
      varying vec3 info;
      void main(){
        vec2 st=abs(gl_PointCoord-.5)*2.;
        float r=length(st);
        float glint=1.-smoothstep(.0,.13,min(st.x,st.y)+.14*max(st.x,st.y));
        float a=pow(max(1.-r,0.),2.3);
        if(info.z>.5)gl_FragColor=vec4(2.2,1.3,.28,(glint*.77+.5*a)*info.y);
        else gl_FragColor=vec4(.71,.91,1.2,a*info.y*.29);
      }`
  }))
  mist.frustumCulled=false
  scene.add(mist)
  const hues=[0xf82150,0x39eacd,0xffdb12,0xff8631,0x5c3bdf,0xfff3a5]
  function burst(x,y,z,type,count){
    const cheer=type==='win', bright=type==='coin'
    for(let i=0;i<count && motes.length<225;i++){
      const a=random()*2*PI,v=cheer?random()*3.5:bright?random()*3.6+1.79:random()*1.66+.6
      const tint=cheer?hues[i%6]:bright?[0xfff6a4,0xffc600,0xfffdcc][i%3]:0xfffdff
      const life=cheer?1.32+random()*.82:(.19+random()*.25)*(bright?1:.73)
      motes.push({life,max:life,x,y,z,tint,bright,vx:v*sin(a),vy:cheer?4*random()+5:1+3*random(),vz:v*cos(a)+1,size:random()*.055+(cheer?.059:.021),cheer})
    }
  }
  function tick(dt,ds,h){
    let n=0,dust=0
    for(let j=motes.length-1;j>=0;j--){
      const m=motes[j]
      m.life-=dt
      if(m.life<=0){motes.splice(j,1);continue}
      m.x+=m.vx*dt;m.y+=m.vy*dt;m.z+=m.vz*dt+ds*(m.bright?.34:.67);m.vy-=dt*12.7
      if(!m.cheer){
        const life=m.life/m.max
        position.setXYZ(dust,m.x,m.y,m.z)
        data.setXYZ(dust++,m.bright?.22+.29*life:.23+.65*(1-life),life,m.bright?1:0)
      }
      dummy.position.set(m.x,m.y,m.z)
      const sz=m.size*min(1,m.life/m.max*2)*(m.cheer?1:m.bright?.68:.51)
      dummy.scale.set(sz,m.cheer?sz*1.85:sz,m.cheer?sz*.33:sz)
      dummy.rotation.set(8*m.life,5*m.z,m.life*6)
      dummy.updateMatrix()
      spark.setMatrixAt(n,dummy.matrix)
      spark.setColorAt(n++,col.set(m.tint).multiplyScalar(m.bright?2.45:1.04))
    }
    mist.material.uniforms.screen.value=h
    spray.setDrawRange(0,dust)
    position.needsUpdate=data.needsUpdate=true
    spark.count=n
    if(n){spark.instanceMatrix.needsUpdate=true;spark.instanceColor.needsUpdate=true}
  }
  return {tick,burst,reset(){motes.length=0;spark.count=0}}
}

// A stationary rim stays visible for the entire grace period. No flashing or
// pulsing, and the centre remains clear enough to see the next obstacle.
function makeShield(){
  const shell=new T.Mesh(new T.SphereGeometry(1,36,26),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:`
      varying vec3 eye,n;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 eye,n;
      uniform float strength;
      void main(){
        float edge=1.-clamp(dot(normalize(eye),normalize(n)),0.,1.);
        vec3 ice=mix(vec3(.02,.52,1.3),vec3(.34,1.35,1.6),smoothstep(.26,.64,edge));
        vec3 color=mix(ice,vec3(1.75,1.17,.23),smoothstep(.71,.81,edge));
        gl_FragColor=vec4(color,strength*(.026+.82*smoothstep(.24,.87,edge)));
      }`
  }))
  shell.name='Impact shield'
  shell.scale.set(.97,1.29,.94)
  return shell
}

export function makeView(canvas,{goal=GOAL,encounter}={}){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.095,126)
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches
  const gl=renderer.getContext()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!ext && /Swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  const low=software || navigator.hardwareConcurrency<5
  const light=lighting(renderer,scene,low,radial)
  const lens=optics(renderer,scene,camera,low)
  const scroll=buildStreet(scene,goal)
  const runner=makeRunner(),santa=makeSanta(), fx=sparks(scene)
  light.prepare(runner.root)
  light.prepare(santa.root)
  const chase=encounter?.({scene,camera,runner,light,radial,fx,reduce})
  const powers=powerEffects(scene,runner,radial,light,reduce)
  let windup=0,aimLow=false
  const bootprints=footsteps(scene,runner,fx,radial)
  const cargo=deliveryCargo(scene,light,reduce,radial)
  const lampPosition=new T.Vector3()
  const stars=medallion(),flakes=powder(),shield=makeShield()
  runner.root.name='Runner'
  stars.frustumCulled=false
  scene.add(runner.root,santa.root,stars,flakes.obj,shield)
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.76,depthWrite:false,
    map:radial([[0,'#203472f7'],[.39,'#344991ad'],[.73,'#4e62a455'],[1,'#5160ab00']])})
  const plane=new T.PlaneGeometry()
  function shadow(w,d){
    const m=new T.Mesh(plane,mat)
    m.rotation.x=-PI/2;m.position.y=.044;m.scale.set(w,d,1)
    scene.add(m)
    return m
  }
  const shade=shadow(1.95,1.55), sShadow=shadow(3,1.83)
  shade.material=mat.clone()
  const pools=new Map()
  function inst(kind){
    const van=kind.startsWith('van')
    const model=makeObstacle(kind,van?deliveryVan:snowbank)
    if(van)model.traverse(m=>{if(m.isMesh)m.material=m.material.clone()})
    scene.add(model)
    light.prepare(model)
    const size={heap:[3.31,2.38],drift:[3.35,2.6],robot:[2.15,2.42],zozo:[3.26,2.21],ww:[3.26,2.21],barrier:[3.1,1.34]}
    return {model,display:kind==='robot'?robotDisplay(model):null,plough:kind==='drift'?snowTrack(model):null,restYaw:model.rotation.y, beam:model.userData.lamp?light.beam(kind==='robot'):null,van,ground:kind==='ice'?null:shadow(...(van?[3.64,6.45]:size[kind]||[2.26,3.54]))}
  }
  for(const kind of Object.keys(kinds)){
    const extra=kind==='drift'||kind==='heap'||kind.startsWith('van')
    if(!extra||encounter)pools.set(kind,{items:[inst(kind)],count:0})
  }
  const dummy=new T.Object3D()
  let h=0, width=0, ratio=1, prevD=0, focus=0, motion=0,roll=0
  let pixelRatio=1, finishPop=0
  // Keep the high-DPI budget when the device can sustain it, then step
  // down on sustained slow frames. Ignore pauses, greeting and initial loads.
  const touch=matchMedia('(pointer:coarse)').matches
  let limit=software?900000:low?1150000:touch?2650000:5300000
  let samples=0,slow=0
  function resize(){
    samples=slow=0
    width=window.innerWidth; h=window.innerHeight
    ratio=width/h
    pixelRatio=min(window.devicePixelRatio||1,touch?2.45:2,Math.sqrt(limit/(width*h)))
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width,h,false)
    lens.size(canvas.width,canvas.height)
    camera.aspect=ratio
    camera.updateProjectionMatrix()
  }
  resize()
  function reset(){
    prevD=windup=focus=roll=finishPop=motion=0
    bootprints.reset()
    fx.reset()
    cargo.begin()
    cargo.end()
    resize()
  }
  function draw(r,dt,mode,endTime=0,intro=1){
    if(mode==='run'&&r.time>1&&dt>0&&canvas.width*canvas.height>1550000){
      if(dt>.022)slow++
      if(++samples>=100){
        if(slow>=32){
          limit=Math.max(1500000,Math.floor(canvas.width*canvas.height*.74))
          resize()
        }
        samples=slow=0
      }
    }
    const gallery=r.showroom
    if(camera.view?.enabled){camera.clearViewOffset();camera.aspect=ratio}
    const ds=r.d-prevD
    prevD=r.d
    const fork=encounter?junction(r):null
    const path=fork?.path
    const branching=path&&fork.district
    const enter=branching?smoothstep(path.delta,0,2.4):0
    const greeting=intro<1
    const reveal=smoothstep(intro,.455,1)
    const close=1-smoothstep(intro,.49,.87)
    // Keep snow and the street clock continuous across the cut into the race.
    const now=r.time+endTime+(intro-1)*GREETING_DURATION
    const finish=mode==='finish'||mode==='won'
    const win=finish?smoothstep(endTime,0,1.28):0
    const towerShot=!!encounter&&finish
    const giftTime=towerShot?endTime-1.85:endTime
    const handoff=finish?smoothstep(giftTime,1.25,1.93):0
    const easeBack=finish?smoothstep(giftTime,1.96,2.88):0
    const crash=mode==='crash'||mode==='lost'
    const t=clamp((1.04-ratio)/.55,0,1)
    // Keep rendered and simulated coordinates identical through the last
    // pickup. Only the victory sequence takes control of the runner. Its
    // motion is a function of elapsed time so a resize never replays it.
    const elapsed=finish?endTime:0
    const dx=1.015-r.x
    const arrival=.41+.092*Math.abs(dx)
    const pivot=.5*(smoothstep(elapsed,0,.37)+smoothstep(elapsed,.48,1.2))
    const turn=lerp(win,pivot,smoothstep(Math.abs(dx),.34,2.4))
    const walkIn=smoothstep(elapsed,0,arrival)
    const inertia=r.velocity*elapsed*Math.exp(-15*elapsed)*(1-walkIn)
    const impact=r.collision
    const sinceHit=impact?now-impact.time:-1
    const reacting=impact&&sinceHit>=0&&(sinceHit<impact.duration||impact.fatal)
    const pushAge=now-r.pushedAt
    const gust=!reacting&&pushAge>=0&&pushAge<.59&&!finish&&!crash
    const contact=gust?recoil('gust',pushAge,r.pushSide,.59,false,reduce||r.calm):
      reacting?recoil(impact.reaction,sinceHit,impact.side,impact.duration,impact.fatal,reduce):null
    const reaction=contact?.kind||(reacting&&!reduce?impact.reaction:null)
    const tumbling=reaction==='roll'
    const spinning=reaction==='van'
    // At zero hearts the simulation stops. Let the last recoil finish
    // on the same lateral curve as a non-fatal impact.
    const laneX=crash&&impact?.reaction==='van'?r.turnPosition(sinceHit):lerp(r.x,1.015,walkIn)+inertia
    const x=branching?lerp(laneX,localX(path,path.delta,laneX),enter):laneX
    // Finish any jump already in progress, including a fast descent.
    const flight=finish&&r.y>0?(r.vy+Math.sqrt(r.vy*r.vy+2*GRAVITY*r.y))/GRAVITY:0
    const vy=finish?(elapsed<flight?r.vy-GRAVITY*elapsed:0):r.vy
    const height=finish?max(0,r.y+elapsed*(r.vy-.5*GRAVITY*elapsed)):crash?r.y*max(0,1-endTime*4):r.y
    const landingAge=flight>0?elapsed-flight:now-r.landedAt
    const land=smoothstep(landingAge,0,.065)*(1-smoothstep(landingAge,.065,.253))
    const brake=max(arrival,flight+.12)
    const stop=finish?smoothstep(elapsed,brake-.27,brake+.05):crash?smoothstep(endTime,0,.22):0
    const steps=(min(brake,elapsed)-.45*min(flight,elapsed))*(7.07+.46*r.speed)
    const stride=r.step+(crash?min(1.95,endTime*8):steps)
    const drift=max(0,r.hit-endTime*2)
    const lean=r.lean*(1-smoothstep(elapsed,0,.18))*(1-stop)
    const arc=tumbling?sin(PI*smoothstep(sinceHit,0,ROLL)):0
    const bounce=spinning?clamp(sinceHit/.53,0,1):0
    const lift=height+(1.04*bounce*(1-bounce)+(contact?.lift||0))*(1-smoothstep(height,.08,.68))
    const z=win*(-.68)+arc*(impact?.kind==='snow'?.44:-.35)+.24*sin(PI*bounce)+(contact?.z||0)
    const spin=spinning?-impact.side*2*PI*smoothstep(sinceHit,.04,.64):0
    const skid=reaction==='ice'?sin(sinceHit*13)*.38*sin(PI*clamp(sinceHit/impact.duration,0,1)):0
    runner.root.position.set(x,tumbling?0:lift,z)
    runner.root.rotation.y=(dx<0?PI:-PI)*turn+spin+skid+(contact?.yaw||0)-.135*lean-(path?.yaw||0)
    if(greeting){
      const spin=smoothstep(intro,.541,.948)
      runner.root.rotation.y=lerp(-PI-.105-.107*sin(intro*PI*2),0,spin)
    }
    runner.root.rotation.z=crash&&!reaction?.36*min(1,endTime*3):0
    runner.root.visible=!gallery||gallery.tab===2
    if(gallery)runner.root.rotation.y=PI+(r.calm?.34:now*.94)
    shield.visible=r.immune>0&&r.lives>0&&!finish
    if(shield.visible){
      shield.position.set(x,lift+1.13-arc*.36,z)
      // Keep the rim subtle through the main pose so it can't wash
      // out a face or swallow the first few frames of a near fall.
      const grace=contact&&reaction!=='guard'?.36+.64*smoothstep(sinceHit,.28,.59):1
      shield.material.uniforms.strength.value=reduce?1:grace*(.08+.92*smoothstep(r.immune,0,.19))
    }
    const aim=r.windup()
    if(aim){windup=aim.age;aimLow=aim.low}
    else windup=r.bat?max(0,windup-dt*1.9):0
    const age=windup||now-r.swingAt
    runner.pose({contactPose:contact,reaction:tumbling?null:reaction,reactionAge:sinceHit,reactionSide:impact?.side,reactionFatal:impact?.fatal,
      rollAge:tumbling?min(ROLL,sinceHit):-1,rollHeight:impact?.height,rollFatal:impact?.fatal,
      rollKind:impact?.kind==='snow'?'snow':'box',rollSide:impact?.side,
      bat:r.bat&&!crash&&!r.battle&&(!reaction||gust),throwAge:r.shot?now-r.throwAt:-1,
      batAge:impact&&!reduce?min(now-r.batAt,max(0,sinceHit-impact.duration)):now-r.batAt,batFade:1-smoothstep(elapsed,0,.26),
      swingAge:age,swingLow:windup?aimLow:r.swingLow,time:now,intro,step:stride,jump:height/HEIGHT,lean,
      speed:r.speed,vy,land,turn:greeting?1:turn,stop,slip:reaction?0:r.slip*(1-stop),
      hurt:reaction?0:crash?1:drift,catchGift:finish?smoothstep(giftTime,1.29,1.9):0,mode:greeting?'intro':finish?'win':crash||gallery?'idle':'run'})
    if(shield.visible&&contact&&!reduce){
      // Follow the centre between the supporting foot and the crown.
      // Pitched shoulders can put the head well outside a static shell.
      const centre=shield.position
      runner.head.getWorldPosition(centre)
      centre.set(lerp(x,centre.x,.5),lerp(lift+.37,centre.y,.61),lerp(z,centre.z,.5))
    }
    powers(r,now,age,fork)
    chase?.(r,now,h*pixelRatio)
    shade.visible=!gallery||gallery.tab!==0
    shade.position.set(x,.052,z+.04)
    shade.scale.set(2.06-lift*.36,1.64-lift*.21,1)
    shade.material.opacity=.79-lift*.17
    bootprints.tick(r,x,ds,mode==='run' && !fork?.indoor && !(branching&&path.delta<20) && !greeting && !tumbling && !spinning && !contact && !r.slip,
      reaction==='ice'&&mode==='run')
    santa.root.position.set(-.79,0,r.d-goal-1.6+.34*win)
    santa.root.visible=sShadow.visible=!gallery&&r.d>goal-68
    if(santa.root.visible){
      santa.pose(now,handoff)
      if(handoff){
        const gift=santa.gift
        const rise=4*handoff*(1-handoff)
        // Lower the ribbon before the parcel crosses the runner's face.
        const reach=towerShot?handoff*handoff:handoff
        gift.position.x=lerp(.803,x+.79,reach)
        gift.position.y=lerp(1.54,.974-.049*cos(now*9),handoff)+rise*(towerShot?.13:.76)
        gift.position.z=lerp(.819,z-santa.root.position.z+.61,handoff)+rise*.29
        gift.rotation.y=lerp(-.30,.095,handoff)
        gift.rotation.z=rise*-.24
        if(handoff<1)fx.burst(gift.position.x-.79,gift.position.y,gift.position.z+santa.root.position.z,'coin',2)
      }
      sShadow.position.set(-.79,.042,santa.root.position.z)
    }
    if(finish && giftTime>finishPop && giftTime<2.1){
      for(const s of [-1,1])fx.burst(s*2.35,.8,-1.44,'win',30)
      finishPop+=.54
    }

    cargo.begin()
    for(const pool of pools.values())pool.count=0
    for(const o of r.hazards){
      const beyond=path&&o.at>fork.gate.at
      if(beyond&&!branching)continue
      const zz=(r.d-o.at)*o.motion
      if(o.broken)continue
      const event=o.deliveryHit
      // A contact may outlive the original collision volume. Keep its slot
      // until the last package has landed, including on the last heart.
      if(event ? now-event.time>1.25 : zz>4.1+(o.rear||0)||zz< -69)continue
      const reaction=event?{age:now-event.time,bat:event.bat,dir:event.dir,reduce}:null
      const struck=!event&&o.contact!==undefined&&o.kind!=='ice'&&o.kind!=='drift'&&!o.rear
      const trip=struck&&o.kind==='barrier'&&!reduce
      const squash=struck?1-smoothstep(now-o.contact,trip?.27:0,trip?.43:.135):1
      if(!squash)continue
      const pool=pools.get(o.kind)
      const {model,ground,beam,restYaw,van,plough,display}=pool.items[pool.count]??=inst(o.kind)
      pool.count++
      model.visible=!reaction||reaction.age<(reduce?.56:.92)
      if(van){
        // Keep the parked vehicle full size. Fade only the vehicle that
        // crosses the sight line between the camera and the runner.
        const alpha=1-.96*smoothstep(zz,-.84,.22)*(1-smoothstep(Math.abs(x-o.lane*LANE),1.25,2.18))
        for(const m of model.children)if(m.isMesh){
          m.material.transparent=alpha<1
          m.material.opacity=alpha
          m.material.depthWrite=alpha===1
        }
      }
      let travel=(r.d-o.at)*(o.motion-1)
      if(reaction&&!display)cargo.show(model,o,reaction,restYaw,t)
      if(reaction)travel=moveDelivery(model,o,reaction,restYaw,t)
      else{
        model.scale.setScalar(squash)
        model.rotation.set(0,restYaw,0,'XYZ')
        model.position.set(o.lane*LANE,0,zz)
        if(trip){
          // Fold the fence away from the boot. Pivot on the front of
          // its rubber feet and let it skip once as it hits the snow.
          const age=now-o.contact
          const fold=smoothstep(age,0,.191)
          const bounce=sin(PI*smoothstep(age,.191,.324))
          model.rotation.x=-1.38*fold+.21*bounce
          model.position.y=.35*sin(-model.rotation.x)*squash+.063*bounce
          model.position.z-=.46*fold
        }
      }
      if(beyond&&!reaction){
        onRoad(path,model.position)
        model.scale.multiplyScalar(enter)
      }
      if(ground){
        ground.visible=model.visible&&(!beyond||enter>.4)
        ground.position.set(model.position.x,model.position.y+.026,model.position.z-(van?1.87:0))
      }
      const deflectAge=reaction?reaction.age+BAT_BEAT:10
      animateObstacle(model,now,travel,deflectAge,reaction)
      if(display)display(reaction)
      if(plough)plough(now-o.contact,o.groove)
      if(beam){
        model.userData.lamp.getWorldPosition(lampPosition)
        beam.visible=zz<3&&!reaction
        beam.position.set(lampPosition.x,model.position.y+.03,lampPosition.z+(o.kind==='robot'?.42:1.55))
        beam.material.opacity=.67*squash
      }
    }
    cargo.end()
    for(const {items,count} of pools.values()){
      for(let j=count;j<items.length;j++){
        items[j].model.visible=false
        if(items[j].ground)items[j].ground.visible=false
        if(items[j].beam)items[j].beam.visible=false
      }
    }
    let count=0
    for(const s of r.stars){
      const zz=r.d-s.at
      if(zz< -63)break
      const beyond=path&&s.at>fork.gate.at
      if(beyond&&!branching)continue
      const pulling=s.pullAt!=null
      if(s.picked||(!pulling&&zz>2.65))continue
      const u=pulling?smoothstep(now-s.pullAt,0,PULL):0
      dummy.position.set(lerp(s.fork?r.x:s.lane*LANE,r.x,u),
        lerp(s.y+.105*sin(now*4+s.at*.3),r.y+1.12,u)+.69*sin(PI*u),lerp(zz,-.13,u))
      if(beyond)onRoad(path,dummy.position)
      dummy.rotation.set(.08,.7*sin(now*3.1+s.at*.29),.14*cos(now*3+s.at*.41))
      // A missed high star must clear the face during a skid or a spin.
      const overhead=reacting&&Math.abs(s.lane*LANE-x)<1.17&&s.y>1.46
      const fade=overhead?smoothstep(zz,-.74,.22):smoothstep(zz,1,2.65)
      dummy.scale.setScalar((pulling?1-.53*u:1-fade)*(beyond?enter:s.fork?.72:1))
      // Three parallel trails mark an equal-value gate. They collapse
      // to one collectible per cross-section, including with a magnet.
      if(s.fork&&!pulling){
        for(let lane=-1;lane<=1;lane++){
          dummy.position.x=lane*LANE
          dummy.updateMatrix()
          stars.setMatrixAt(count++,dummy.matrix)
        }
      }else{
        dummy.updateMatrix()
        stars.setMatrixAt(count++,dummy.matrix)
      }
    }
    stars.count=count; stars.instanceMatrix.needsUpdate=true
    fx.tick(dt,ds,h*pixelRatio)
    flakes.obj.visible=!fork?.indoor
    if(flakes.obj.visible)flakes.advance(now,r.d,h*pixelRatio)
    focus+=(x-focus)*(1-Math.exp(-(7.3+4*t)*dt))
    motion+=(height-motion)*(1-Math.exp(-dt*5))
    roll+=(lean-roll)*(1-Math.exp(-dt*11))
    const shake=reduce?0:drift*.064
    const pace=(r.speed-9.55)/(encounter?7.55:5.25)
    const settle=reduce?1:smoothstep(now,0,.81)
    const sway=reduce?0:.014*sin(stride-.47)*(1-stop)
    const spring=reduce?0:.012*cos(2*stride-.94)*(1-stop)-.065*land
    camera.fov=lerp(51.8+13.6*t+pace*2.7+.79*motion,44+15*t,win)
    camera.position.set(
      lerp(focus*(.29+.065*t)+x*.305*t+sway,-.09*t,win)+shake*cos(now*59),
      lerp(3.76+.57*t+.195*motion+spring-.39*(1-settle),2.19,win)+shake*sin(now*47),
      lerp(6.27+.98*t+.112*motion+(.43-.2*t)*(1-settle),max(4.23+2.19*t+2.11*(1-t)*easeBack, 3.54/ratio-.56),win))
    camera.rotation.order='XYZ'
    camera.rotation.set(-lerp((12.34-1.94*t-2.3*(1-settle)+.46*motion)*PI/180,.104-.012*easeBack,win),0,reduce?0:-roll*.019*(1-win))
    let revealTower=0
    if(towerShot){
      // A single continuous crane shot. Complete the run unaltered,
      // frame the clock as it strikes, then follow the light to the gift.
      const calm=reduce||r.calm
      revealTower=smoothstep(endTime,0,calm?1.17:.96)*(1-smoothstep(endTime,calm?1.53:1.88,3.16))
      const pull=calm?0:smoothstep(endTime,1.49,2.5)
      camera.fov=lerp(camera.fov,calm?61+13*t:50+14*t+9*pull,revealTower)
      camera.position.lerp(lampPosition.set(0,calm?3.8:5.45-2.36*pull,calm?8:4.9+2.7*pull),revealTower)
      camera.rotation.x=lerp(camera.rotation.x,calm?.112:.142-.04*pull,revealTower)
    }
    if(greeting){
      // Push in for the wink, then pull back as the runner turns away.
      // Landscape leaves room for the mitten. Portrait keeps both ears in frame.
      const press=smoothstep(intro,0,.45)
      const tight=1-reveal
      const halfHeight=max(.923-.075*press,.707/ratio)
      const fromZ=halfHeight/Math.tan(15.5*PI/180)+.16
      camera.fov=lerp(31,camera.fov,reveal)
      camera.position.x=lerp(-.18+.31*press,camera.position.x,reveal)+.43*sin(reveal*PI)
      camera.position.y=lerp(1.69-.033*press-.18*t,camera.position.y,reveal)
      camera.position.z=lerp(fromZ,camera.position.z,reveal)
      camera.rotation.y=Math.atan2(camera.position.x-.041*tight,camera.position.z)
      camera.rotation.x=lerp(-Math.atan2(.125+.065*t,fromZ),camera.rotation.x,reveal)
      camera.rotation.z=.013*sin(5.1*intro)*tight
    }
    if(branching&&path.yaw){
      // Turn the normal chase rig with the street, only after crossing
      // the split. Keep the same lens, height, pitch and follow distance.
      const yaw=path.yaw*(r.calm||reduce?.61:.86)
      const across=camera.position.x-x,depth=camera.position.z
      camera.position.x=x+cos(yaw)*across-sin(yaw)*depth
      camera.position.z=sin(yaw)*across+cos(yaw)*depth
      camera.rotation.set(camera.rotation.x,-yaw,camera.rotation.z,'YXZ')
    }
    if(gallery){
      const {clientWidth:w,clientHeight:area} = document.getElementById('exhibit')
      const a=w/area,wide=gallery.tab===0
      camera.fov=wide?49:37
      const range=wide?Math.max(1,1.29/a):Math.max(1,.74/a)
      const yaw=r.calm?0:sin(now*.32)
      if(wide){
        camera.position.set(yaw*2.15,4.35+6.45*range,19.8*range-6.6)
        camera.lookAt(0,4.35,-6.6)
      }else{
        camera.position.set(0,1.52,range*(gallery.tab===1?3.56:5.25))
        camera.lookAt(0,1.21,0)
      }
      camera.setViewOffset(w,area,0,0,width,h)
    }
    camera.updateProjectionMatrix()
    scroll(r.d,now,h*pixelRatio,camera.fov,r,fork,towerShot?endTime:-1)
    light.update(r.d,now,runner)
    const portrait=gallery?0:reduce?0:max(close,win*.49*(1-easeBack)*(1-revealTower))
    lens.draw(gallery||reduce?0:(.67+.33*pace)*(1-stop)*reveal,camera.position.z+(finish?2.45:1.25),portrait)
  }
  return {reset,draw,resize,camera,burst:fx.burst,get info(){return renderer.info}}
}
